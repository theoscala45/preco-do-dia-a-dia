// Gera assets/ceps.json e data/distritos_ceps.csv. assets/ceps.json: a tabela que liga cada CEP da capital ao distrito oficial onde ele fica (pedido do Theo em
// 14/12/2026: quem é do Itaim tem que ver Itaim Bibi, não Santo Amaro).
//
// Uso: node tools/preparar_ceps.mjs   (ou OSM=resposta.json node tools/preparar_ceps.mjs, com a resposta da Overpass já baixada)
//
// De onde vem:
// - CEPs com posição: OpenStreetMap (ruas, prédios e endereços com CEP dentro da cidade), pela API Overpass, uma consulta só.
// - Contorno exato dos 96 distritos: GeoSampa (camada distrito_municipal), a mesma fonte do mapa do site.
// Cada CEP vai para o distrito onde cai a maioria dos pontos com aquele CEP. No site, um CEP que não está na tabela usa
// o CEP vizinho de número mais perto (CEPs vizinhos ficam na mesma região; acertou 90% num teste deixando cada CEP de fora).
// Quando o arquivo de endereços do Censo 2022 do IBGE (CNEFE) voltar a responder, dá para trocar a fonte e cobrir quase todos.
//
// Formato de assets/ceps.json: "distritos" na mesma ordem de geo.json; "c" são os CEPs em ordem, cada um guardado como a
// diferença para o anterior; "d" é o índice do distrito de cada CEP.
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const geo = JSON.parse(fs.readFileSync(path.join(RAIZ, 'assets/geo.json'), 'utf8'));
const AGENTE = 'preco-aberto-tabela-de-ceps/1.0';

// tenta até 4 vezes, esperando cada vez mais (a Overpass às vezes responde 502 ou 429 quando está cheia)
async function baixar(url, opcoes = {}) {
  for (let vez = 1; ; vez++) {
    const r = await fetch(url, { ...opcoes, headers: { 'User-Agent': AGENTE, ...(opcoes.headers || {}) } });
    if (r.ok) return r.json();
    if (vez === 4 || ![429, 502, 503, 504].includes(r.status)) throw new Error(`${url}: HTTP ${r.status}`);
    console.log(`  HTTP ${r.status}, tentando de novo em ${30 * vez} s...`);
    await new Promise(ok => setTimeout(ok, 30000 * vez));
  }
}

console.log('Baixando os contornos dos distritos (GeoSampa)...');
const exatos = (await baixar('https://wfs.geosampa.prefeitura.sp.gov.br/geoserver/ows?service=WFS&version=2.0.0&request=GetFeature'
  + '&typeNames=geoportal:distrito_municipal&outputFormat=application/json&srsName=EPSG:4326')).features;

console.log('Baixando os CEPs do OpenStreetMap (Overpass)...');
const consulta = '[out:json][timeout:180];area["wikidata"="Q174"]->.sp;(way["highway"]["postal_code"](area.sp);'
  + 'way["highway"]["addr:postcode"](area.sp);node["addr:postcode"](area.sp);way["building"]["addr:postcode"](area.sp););out center tags;';
// OSM=arquivo.json usa uma resposta da Overpass já baixada (a mesma consulta), sem baixar de novo
const osm = (process.env.OSM ? JSON.parse(fs.readFileSync(process.env.OSM, 'utf8')) : await baixar('https://overpass-api.de/api/interpreter', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(consulta),
})).elements;

// distritos na ordem de geo.json, com o contorno exato e a caixa em volta (para testar rápido)
const distritos = geo.distritos.features.map(f => {
  const e = exatos.find(x => x.properties.nm_distrito_municipal === f.properties.nome);
  if (!e) throw new Error('Distrito sem contorno no GeoSampa: ' + f.properties.nome);
  const polys = e.geometry.type === 'Polygon' ? [e.geometry.coordinates] : e.geometry.coordinates;
  const xs = polys.flatMap(p => p[0].map(c => c[0])), ys = polys.flatMap(p => p[0].map(c => c[1]));
  return { nome: f.properties.nome, polys, caixa: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
});
const dentro = (x, y, anel) => {
  let c = false;
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
    const [xi, yi] = anel[i], [xj, yj] = anel[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const qualDistrito = (x, y) => distritos.findIndex(d => x >= d.caixa[0] && x <= d.caixa[2] && y >= d.caixa[1] && y <= d.caixa[3]
  && d.polys.some(p => dentro(x, y, p[0]) && !p.slice(1).some(buraco => dentro(x, y, buraco))));

// cada CEP: contagem de pontos por distrito, e a posição média dos pontos (para escolher o CEP de cada distrito)
const votos = new Map(), soma = new Map(), centro = distritos.map(() => [0, 0, 0]);
let fora = 0;
for (const e of osm) {
  const t = e.tags || {}, cep = (t.postal_code || t['addr:postcode'] || '').replace(/\D/g, '');
  if (cep.length !== 8) continue;
  const c5 = +cep.slice(0, 5);
  if (!((c5 >= 1000 && c5 <= 5999) || (c5 >= 8000 && c5 <= 8499))) continue;   // só CEPs da capital
  const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
  if (lat == null) continue;
  const d = qualDistrito(lon, lat);
  if (d < 0) { fora++; continue; }
  const m = votos.get(cep) || new Map();
  m.set(d, (m.get(d) || 0) + 1);
  votos.set(cep, m);
  const sm = soma.get(cep) || [0, 0, 0]; sm[0] += lat; sm[1] += lon; sm[2]++; soma.set(cep, sm);
  centro[d][0] += lat; centro[d][1] += lon; centro[d][2]++;
}
const ceps = [...votos.keys()].sort();
const indice = ceps.map(c => [...votos.get(c)].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0]);
const c = ceps.map((x, k) => (k ? +x - +ceps[k - 1] : +x));

const saida = {
  fonte: 'CEPs: OpenStreetMap (ODbL). Distritos: GeoSampa, Prefeitura de São Paulo. Gerado por tools/preparar_ceps.mjs em '
    + new Date().toISOString().slice(0, 10) + '.',
  distritos: distritos.map(d => d.nome), c, d: indice,
};
fs.writeFileSync(path.join(RAIZ, 'assets/ceps.json'), JSON.stringify(saida));

// data/distritos_ceps.csv: um CEP de cada distrito, para o mapa das lojas (coletor/mapa_lojas.py) perguntar ao site de
// cada rede qual loja atende o distrito. Distrito com ponto de coleta usa o CEP do ponto (o mesmo que a coleta da noite
// usa). Nos outros, o CEP de rua com o centro mais perto do centro dos endereços do distrito; "cep_reserva" é o segundo,
// para quando o site não aceitar o primeiro. Só CEPs de rua (final até 899; de 900 em diante são caixas postais e
// grandes clientes) e com pelo menos 2 endereços no mapa.
const pontosCsv = fs.readFileSync(path.join(RAIZ, 'data/ceps.csv'), 'utf8').trim().split('\n').slice(1).map(l => l.split(','));
const semAc = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
const pontoNo = d => {
  // o distrito do ponto é o que a tabela dá para o CEP dele, como no site (o ponto da Av. Paulista fica na divisa)
  const dentroDele = geo.pontos.filter(p => distritoDoCep(p.cep.replace('-', '')) === d);
  // dois pontos no mesmo distrito (o do Brás cai na Sé): fica o que tem o nome do distrito
  const p = dentroDele.find(p => semAc(p.bairro).includes(distritos[d].nome)) || dentroDele[0];
  return p && pontosCsv.find(c => c[0] === p.id);
};
const distritoDoCep = c => {
  let k = 0, melhor = Infinity;
  ceps.forEach((x, i) => { const dist = Math.abs(+x - +c); if (dist < melhor) { melhor = dist; k = i; } });
  return indice[k];
};
const fmt = c => c.slice(0, 5) + '-' + c.slice(5);
const tabela = ['distrito,cep,cep_reserva,lat,lon,ponto'];
distritos.forEach((dd, d) => {
  const [la, lo, n] = centro[d], cLat = la / n, cLon = lo / n;
  // só CEPs com começo (3 primeiros números) comum no distrito: o mapa às vezes tem um CEP errado de outra região
  const doDistrito = ceps.filter((c, k) => indice[k] === d), comeco = new Map();
  doDistrito.forEach(c => comeco.set(c.slice(0, 3), (comeco.get(c.slice(0, 3)) || 0) + 1));
  const comum = c => comeco.get(c.slice(0, 3)) >= 0.1 * doDistrito.length;
  const candidatos = doDistrito.filter(c => comum(c) && +c.slice(5) < 900 && soma.get(c)[2] >= 2)
    .map(c => { const [a, b, q] = soma.get(c); return { c, lat: a / q, lon: b / q, dist: ((a / q - cLat) * 111) ** 2 + ((b / q - cLon) * 102) ** 2 }; })
    .sort((x, y) => x.dist - y.dist);
  const pt = pontoNo(d), um = candidatos[0];
  if (!pt && !um) throw new Error('Distrito sem CEP: ' + dd.nome);
  const cep = pt ? pt[3] : fmt(um.c), reserva = candidatos.find(x => fmt(x.c) !== cep);
  const pos = pt ? geo.pontos.find(p => p.id === pt[0]) : um;
  tabela.push([dd.nome, cep, reserva ? fmt(reserva.c) : '', pos.lat.toFixed(6), pos.lon.toFixed(6), pt ? pt[0] : ''].join(','));
});
fs.writeFileSync(path.join(RAIZ, 'data/distritos_ceps.csv'), tabela.join('\n') + '\n');
console.log(`data/distritos_ceps.csv: ${distritos.length} distritos, ${tabela.filter(l => /,C\d\d$/.test(l)).length} com ponto de coleta.`);
console.log(`${ceps.length} CEPs em ${new Set(indice).size} distritos (${fora} pontos fora da cidade ignorados).`);
