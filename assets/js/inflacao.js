// Página "Inflação por bairro": índice local contra o IPCA, por ponto, por zona e por faixa de renda.
import { aoAparecer } from './aparecer.js?v=20261229c';
import { segmentoElastico } from './segmento.js?v=20261205h';
import { $, gsap, ScrollTrigger, calmo, reais, pct, curto, contar, carregar, guarda, ligarCep, iniciar, bonito, distritoDoPonto, lugarSalvo, periodoDaSerie, ipcaDoPeriodo } from './base.js?v=20261229c';
import { caixasDoCep } from './cep-caixas.js?v=20261229c';

const [dados, geo] = await carregar('dados', 'geo');
iniciar(dados);

const N = dados.datas.length, ipca = dados.ipca, ipcaVar = ipca.at(-1) - 100;
const PERIODO = periodoDaSerie(dados).texto, IPCA = ipcaDoPeriodo(dados);   // "desde 19/11" ou "12 meses"; o IPCA já saiu?
const series = dados.pontos.map(p => p.serie), vars = dados.pontos.map(p => p.var);
const estado = { ponto: 0, vista: 'ponto', distrito: null };   // distrito: o distrito do mapa escolhido (nome em maiúsculas, como no geo)
const salvo = lugarSalvo(geo);
estado.ponto = salvo.ponto >= 0 ? salvo.ponto : vars.indexOf(Math.max(...vars));
$('cep').value = guarda.ler('cep', '');

// sinal pelo valor arredondado: −0,04 aparece como 0,0, não como −0,0
const sinal = (v, casas = 1) => { const r = Number(v.toFixed(casas)); return (r > 0 ? '+' : r < 0 ? '−' : '') + pct(Math.abs(r), casas); };
const mesCurto = d => new Date(d + 'T12:00').toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
const mesLongo = d => new Date(d + 'T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
// preços reais (25/12/2026): um ponto por dia de coleta, não por mês. Aí o eixo mostra cada mês uma vez, no primeiro
// dia dele, e a linha-guia mostra o dia ("19 de novembro de 2026"). Com um ponto por mês fica como antes.
const DIARIO = new Set(dados.datas.map(d => d.slice(0, 7))).size < dados.datas.length;
const quando = d => (DIARIO ? new Date(d + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }) : mesLongo(d));
const media = idx => Array.from({ length: N }, (_, t) => idx.reduce((s, i) => s + series[i][t], 0) / idx.length);
const grupos = campo => [...new Set(geo.pontos.map(p => p[campo]))].map(nome => ({ nome, serie: media(geo.pontos.map((p, i) => (p[campo] === nome ? i : -1)).filter(i => i >= 0)) }));
const ZONAS = grupos('zona'), PERFIS = grupos('perfil');
const CORES = ['#F26A0F', '#E3A21A', '#16161A', '#9C6B3E', '#8A8A92'];
const COR_IPCA = '#7C818B';

$('periodo').textContent = `${mesLongo(dados.datas[0])} a ${mesLongo(dados.datas.at(-1))}`;

// ---------- seletor de ponto
$('ponto').innerHTML = [...new Set(geo.pontos.map(p => p.zona))].map(z =>
  `<optgroup label="Zona ${z.toLowerCase()}">${geo.pontos.map((p, i) => (p.zona === z ? `<option value="${i}">${p.bairro}</option>` : '')).join('')}</optgroup>`).join('');
$('ponto').addEventListener('change', e => escolher(+e.target.value));
ligarCep(geo, $('cepForm'), $('cep'), $('cepMsg'), (i, cep, distrito) => escolher(i, true, distrito));
caixasDoCep({ form: $('cepForm'), campo: $('cep'), msg: $('cepMsg') });

// ---------- gráfico (desenhado no tamanho real da caixa, para o texto não encolher no celular)
const svg = $('graf'), caixa = $('grafCaixa'), dica = $('grafDica');
let linhas = [], geom = null, primeira = true, visto = false;

function linhasDaVista() {
  const i = estado.ponto;
  if (estado.vista === 'zona') return ZONAS.map((z, k) => ({ nome: 'Zona ' + z.nome.toLowerCase(), serie: z.serie, cor: CORES[k], larg: 2.6 }));
  if (estado.vista === 'perfil') return PERFIS.map((z, k) => ({ nome: z.nome, serie: z.serie, cor: [CORES[0], CORES[1], CORES[4]][k] || CORES[k], larg: 2.6 }));
  return [{ nome: nomeAqui(), serie: series[i], cor: CORES[0], larg: 3.4 }];
}

function desenharGrafico(animar = true) {
  const W = caixa.clientWidth, largo = W >= 720, H = Math.round(Math.min(500, Math.max(300, W * 0.48)));
  const L = 40, R = largo ? 150 : 14, T = 16, B = 38;
  linhas = [...linhasDaVista(), ...(IPCA.saiu ? [{ nome: 'IPCA', serie: ipca, cor: COR_IPCA, larg: 2.4, traco: '2 7' }] : [])];
  const tudo = linhas.flatMap(l => l.serie);
  const y0 = Math.floor(Math.min(...tudo) - 0.2), y1 = Math.ceil(Math.max(...tudo) + 0.2);
  const X = t => L + (W - L - R) * t / Math.max(1, N - 1), Y = v => H - B - (H - B - T) * (v - y0) / (y1 - y0);
  const caminho = s => s.map((v, t) => `${t ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
  geom = { W, H, L, R, T, B, X, Y, largo };
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H);

  let g = `<defs><clipPath id="corte"><rect id="corteR" x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>`;
  const passo = y1 - y0 > 8 ? 2 : 1;
  for (let v = y0; v <= y1; v += passo) g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="${v === 100 ? 'base' : 'grade'}"/><text x="${L - 10}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  const cada = W < 560 ? 3 : W < 900 ? 2 : 1;
  const rotulo = (d, t, ancora) => `<text x="${X(t)}" y="${H - B + 22}" text-anchor="${ancora}">${mesCurto(d)}${t === 0 || d.slice(5, 7) === '01' ? ' ' + d.slice(2, 4) : ''}</text>`;
  if (DIARIO) dados.datas.forEach((d, t) => { if (t === 0 || d.slice(0, 7) !== dados.datas[t - 1].slice(0, 7)) g += rotulo(d, t, t === 0 ? 'start' : 'middle'); });
  else dados.datas.forEach((d, t) => { if (t % cada === 0 || t === N - 1) g += rotulo(d, t, t === 0 ? 'start' : t === N - 1 ? 'end' : 'middle'); });
  g += `<g clip-path="url(#corte)">`;
  g += linhas.map(l => `<path d="${caminho(l.serie)}" fill="none" stroke="${l.cor}" stroke-width="${l.larg}" stroke-linecap="round" stroke-linejoin="round"${l.traco ? ` stroke-dasharray="${l.traco}"` : ''}/>`).join('');
  g += `</g><g class="pontas">`;
  // rótulos na ponta das linhas, afastados para não bater um no outro
  const pontas = linhas.map((l, k) => ({ k, y: Y(l.serie.at(-1)) })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < pontas.length; k++) if (pontas[k].y - pontas[k - 1].y < 17) pontas[k].y = pontas[k - 1].y + 17;
  for (const p of pontas) {
    const l = linhas[p.k];
    g += `<circle cx="${X(N - 1)}" cy="${Y(l.serie.at(-1))}" r="4.5" fill="${l.cor}" stroke="#FFFFFF" stroke-width="2"/>`;
    if (largo) g += `<text class="rot" x="${X(N - 1) + 12}" y="${p.y + 4.5}" fill="${l.cor}">${l.nome}</text>`;
  }
  g += `</g><g id="guia" visibility="hidden"><line y1="${T}" y2="${H - B}" class="guia"/>${linhas.map(l => `<circle r="4.5" fill="${l.cor}" stroke="#FFFFFF" stroke-width="2"/>`).join('')}<text class="guia-mes" y="${T - 4}"></text></g>`;
  svg.innerHTML = g;

  $('legenda').classList.remove('no-mes');
  $('legenda').innerHTML = linhas.map(l => `<li><i style="background:${l.cor}"></i>${l.nome}<b>${sinal(l.serie.at(-1) - 100)}%</b></li>`).join('');
  $('grafNota').textContent = `Começa em 100 em ${mesLongo(dados.datas[0])}.`
    + (estado.vista === 'zona' ? ' Cada zona é a média dos seus 5 bairros.' : estado.vista === 'perfil' ? ' Renda do distrito pelo Censo 2022 (IBGE).' : '')
    + (IPCA.saiu ? (IPCA.ate ? ` O IPCA vai até ${IPCA.ate}.` : '') : ` O IPCA de ${IPCA.falta} ainda não saiu; a linha dele aparece quando o IBGE publicar.`);

  if (animar && !calmo && visto) {
    const r = matchMedia('(max-width: 860px)').matches ? 0.65 : 1;   // no celular o desenho é mais curto (pedido em 08/12/2026)
    gsap.fromTo('#corteR', { attr: { width: 0 } }, { attr: { width: W }, duration: (primeira ? 1.8 : 1.1) * r, ease: 'power2.inOut' });
    gsap.fromTo('#graf .pontas', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, delay: (primeira ? 1.6 : 0.95) * r });
    primeira = false;
  } else if (!visto && !calmo) gsap.set(['#corteR'], { attr: { width: 0 } }), gsap.set('#graf .pontas', { autoAlpha: 0 });
}
// a primeira vez, o gráfico se desenha quando entra na tela
// o gráfico se desenha toda vez que entra na tela e volta a ficar vazio quando sai
const desenhaNaEntrada = () => { visto = true; primeira = true; desenharGrafico(); };
const esvaziaNaSaida = () => { visto = false; desenharGrafico(); };
aoAparecer(caixa, desenhaNaEntrada, esvaziaNaSaida, { margem: '0px 0px -22% 0px' });

// passar o ponteiro: valores do mês.
// Computador (gráfico largo): uma caixa flutuante ao lado da linha-guia. Celular e gráfico estreito (pedido em
// 08/12/2026): nada cobre o gráfico. Tocar ou arrastar o dedo mostra a linha-guia com o mês no alto, e a legenda de baixo
// passa a mostrar quanto cada linha subiu até aquele mês. Tocar fora do gráfico volta ao último mês.
function mostrarMes(e) {
  if (!geom) return;
  const r = svg.getBoundingClientRect(), { X, Y, L, R, W, T, largo } = geom;
  const t = Math.round(Math.min(1, Math.max(0, (e.clientX - r.left - L) / (W - L - R))) * (N - 1));
  const guia = svg.querySelector('#guia');
  guia.setAttribute('visibility', 'visible');
  guia.querySelector('line').setAttribute('x1', X(t)); guia.querySelector('line').setAttribute('x2', X(t));
  guia.querySelectorAll('circle').forEach((c, k) => { c.setAttribute('cx', X(t)); c.setAttribute('cy', Y(linhas[k].serie[t])); });
  const mes = guia.querySelector('.guia-mes');
  if (largo) {
    mes.textContent = '';
    dica.innerHTML = `<b>${quando(dados.datas[t])}</b>` + [...linhas].sort((a, b) => b.serie[t] - a.serie[t]).map(l => `<span><i style="background:${l.cor}"></i>${l.nome}<em>${pct(l.serie[t], 2)}</em></span>`).join('');
    dica.classList.add('on');
    const dx = X(t) > W * 0.6 ? -dica.offsetWidth - 16 : 16;
    dica.style.transform = `translate(${X(t) + dx}px,${Math.max(8, Math.min(geom.H - dica.offsetHeight - 40, e.clientY - r.top - 30))}px)`;
    return;
  }
  dica.classList.remove('on');
  mes.textContent = quando(dados.datas[t]);
  mes.setAttribute('x', X(t));
  mes.setAttribute('text-anchor', X(t) < L + 70 ? 'start' : X(t) > W - R - 70 ? 'end' : 'middle');
  const bs = $('legenda').querySelectorAll('b');
  linhas.forEach((l, k) => { if (bs[k]) bs[k].textContent = sinal(l.serie[t] - 100) + '%'; });
  $('legenda').classList.add('no-mes');
}
function esconderMes() {
  dica.classList.remove('on');
  svg.querySelector('#guia')?.setAttribute('visibility', 'hidden');
  const bs = $('legenda').querySelectorAll('b');
  linhas.forEach((l, k) => { if (bs[k]) bs[k].textContent = sinal(l.serie.at(-1) - 100) + '%'; });
  $('legenda').classList.remove('no-mes');
}
caixa.addEventListener('pointerdown', mostrarMes);
caixa.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons || e.pressure) mostrarMes(e); });
caixa.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') esconderMes(); });
document.addEventListener('pointerdown', e => { if (!caixa.contains(e.target)) esconderMes(); });

const abasGraf = document.querySelector('.graf-grande .abas');
abasGraf.addEventListener('segmento', e => {
  estado.vista = e.detail.botao.dataset.vista;
  desenharGrafico();
});
segmentoElastico(abasGraf);
let espera = 0, larguraAntes = caixa.clientWidth;
addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(() => { if (caixa.clientWidth !== larguraAntes) { larguraAntes = caixa.clientWidth; desenharGrafico(false); } }, 150); });

// ---------- os 25 pontos em ordem
const maior = Math.max(...vars, IPCA.saiu ? ipcaVar : 0) * 1.04;
$('rankNota').textContent = `Variação da cesta ${PERIODO}.` + (IPCA.saiu ? ' A linha marca o IPCA.' : '');
const ordem = vars.map((_, i) => i).sort((a, b) => vars[b] - vars[a]);
$('rankInfl').innerHTML = ordem.map((i, pos) => {
  const p = geo.pontos[i];
  return `<li><button type="button" data-i="${i}"><span class="pos">${String(pos + 1).padStart(2, '0')}</span><span class="quem">${curto(p.bairro)}<small>${p.zona} · ${p.perfil}</small></span><span class="trilho-barra"><i style="--v:${(vars[i] / maior).toFixed(3)}"></i>${IPCA.saiu ? `<u style="left:${(ipcaVar / maior * 100).toFixed(1)}%"></u>` : ''}</span><span class="val">${sinal(vars[i])}%</span></button></li>`;
}).join('');
$('rankInfl').addEventListener('click', e => { const b = e.target.closest('button'); if (b) escolher(+b.dataset.i); });
if (calmo) gsap.set('#rankInfl i', { scaleX: (k, el) => +el.style.getPropertyValue('--v') });
else {
  // as barras do ranking crescem toda vez que o ranking entra na tela
  gsap.set('#rankInfl i', { scaleX: 0 });
  const cresce = () => gsap.to('#rankInfl i', { scaleX: (k, el) => +el.style.getPropertyValue('--v'), duration: 0.9, ease: 'power3.out', stagger: 0.025, overwrite: true });
  const zera = () => gsap.set('#rankInfl i', { scaleX: 0, overwrite: true });
  aoAparecer($('rankInfl'), cresce, zera, { margem: '0px 0px -15% 0px' });
}

// ---------- mapa: distritos coloridos pela alta no período (12 meses, ou desde o primeiro dia)
const mn = Math.min(...vars), mx = Math.max(...vars);
$('escMin').textContent = sinal(mn) + '%'; $('escMax').textContent = sinal(mx) + '%';
// O mapa (e a biblioteca MapLibre) só é baixado quando a pessoa chega perto dele, uma tela antes de ele aparecer
// (pedido em 08/12/2026: site mais leve e rápido). Assim o resto da página não espera por ele.
let mapa = null, mapaPronto = false;
async function abrirMapa() {
try {
  const { novoMapa, LARANJA, ruasSoDePerto } = await import('./mapa.js?v=20261229c');
  const cid = geo.cidade;
  mapa = novoMapa($('mapaInfl'), { bounds: [[cid.oeste, cid.sul], [cid.leste, cid.norte]], fitBoundsOptions: { padding: 18 }, clickTolerance: 8 });
  // no celular este mapa anda com o dedo: arrastar move o mapa e dois dedos aproximam (pedido em 08/12/2026).
  // Girar continua desligado. A página rola tocando fora do mapa.
  if (matchMedia('(max-width: 860px)').matches) {
    mapa.dragPan.enable(); mapa.touchZoomRotate.enable(); mapa.touchZoomRotate.disableRotation();
    const fx = (cid.leste - cid.oeste) * 0.35, fy = (cid.norte - cid.sul) * 0.15;   // a cidade nunca sai de vista: dá para arrastar só um pouco além dela
    mapa.setMaxBounds([[cid.oeste - fx, cid.sul - fy], [cid.leste + fx, cid.norte + fy]]);
  }
  mapa.on('load', () => {
    ruasSoDePerto(mapa);
    // a cor dos distritos fica por cima das ruas e por baixo dos nomes
    const antes = mapa.getStyle().layers.find(l => l.id === 'highway_name_other')?.id || mapa.getStyle().layers.find(l => l.type === 'symbol')?.id;
    geo.distritos.features.forEach(f => { f.properties.v = (vars[f.properties.ponto] - mn) / (mx - mn || 1); });
    mapa.addSource('distritos', { type: 'geojson', data: geo.distritos });
    mapa.addLayer({ id: 'distritos', type: 'fill', source: 'distritos', paint: { 'fill-color': ['interpolate', ['linear'], ['get', 'v'], 0, '#F1ECE6', 0.5, '#F7B27A', 1, LARANJA], 'fill-opacity': 0.9 } }, antes);
    // a divisa de cada distrito (pedido em 15/12/2026): vizinhos com os preços do mesmo ponto de coleta têm a mesma
    // cor, e sem a linha viravam uma mancha só. Cada um dos 96 aparece sozinho, com o seu nome na dica.
    mapa.addLayer({ id: 'divisas', type: 'line', source: 'distritos', paint: { 'line-color': '#FFFFFF', 'line-opacity': 0.85, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.5, 13, 1.4] } }, antes);
    mapa.addLayer({ id: 'escolhido', type: 'line', source: 'distritos', filter: filtroEscolhido(), paint: { 'line-color': '#16161A', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.2, 13, 2] } });   // fino de longe, um pouco mais grosso de perto
    // Destaque ao passar o mouse (computador; ideia 1 escolhida pelo o autor em 08/12/2026): o distrito sob o cursor ganha
    // uma borda branca com um fio escuro por dentro e fica um pouco mais escuro. No celular não existe "passar o mouse".
    const NENHUM = ['==', ['get', 'nome'], ''];
    mapa.addLayer({ id: 'sob-mouse', type: 'fill', source: 'distritos', filter: NENHUM, paint: { 'fill-color': '#16161A', 'fill-opacity': 0.12 } });
    mapa.addLayer({ id: 'sob-mouse-borda', type: 'line', source: 'distritos', filter: NENHUM, paint: { 'line-color': '#FFFFFF', 'line-width': 3.5 } });
    mapa.addLayer({ id: 'sob-mouse-fio', type: 'line', source: 'distritos', filter: NENHUM, paint: { 'line-color': '#16161A', 'line-width': 1.2 } });
    let emCima = null;
    const destacar = nome => {
      if (nome === emCima) return;
      emCima = nome;
      const f = nome == null ? NENHUM : ['==', ['get', 'nome'], nome];
      ['sob-mouse', 'sob-mouse-borda', 'sob-mouse-fio'].forEach(l => mapa.setFilter(l, f));
    };
    // passar o mouse num distrito mostra o nome dele, o bairro de onde vem o preço e a alta
    const nomeDica = $('mapaDica');
    const mostrarDica = e => {
      const f = e.features[0].properties, pt = geo.pontos[f.ponto], w = mapa.getContainer().clientWidth;
      nomeDica.innerHTML = `<b>${bonito(f.nome)}</b>${sinal(vars[f.ponto])}% ${PERIODO}<small>Preços de ${curto(pt.bairro)}</small>`;
      nomeDica.classList.add('on');
      const dx = e.point.x + 14 + nomeDica.offsetWidth > w - 8 ? -nomeDica.offsetWidth - 14 : 14;   // perto da borda direita, a dica vai para a esquerda
      nomeDica.style.transform = `translate(${Math.max(8, e.point.x + dx)}px,calc(${Math.max(nomeDica.offsetHeight + 8, e.point.y - 12)}px - 100%))`;
    };
    // tocar (ou clicar) num distrito escolhe o bairro; no celular a dica fica uns segundos, porque lá não existe "passar o mouse"
    // Escolher pelo toque sem falhar (pedido em 08/12/2026): o toque vale mesmo com o dedo tremendo um pouco
    // (até 14 px) e mesmo caindo na borda entre dois distritos (procura num quadradinho em volta do dedo). O toque é
    // reconhecido aqui mesmo, sem esperar o "clique" que o navegador às vezes não manda depois que o mapa passou a se arrastar.
    const escolherEm = (x, y) => {
      let fs = mapa.queryRenderedFeatures([x, y], { layers: ['distritos'] });
      if (!fs.length) fs = mapa.queryRenderedFeatures([[x - 10, y - 10], [x + 10, y + 10]], { layers: ['distritos'] });
      if (!fs.length) return false;
      escolher(fs[0].properties.ponto, true, fs[0].properties.nome);
      if (matchMedia('(hover: none)').matches) {
        // no celular a dica não flutua mais sobre o mapa: o lugar escolhido aparece logo abaixo dele (ver escolher)
        nomeDica.classList.remove('on');
      }
      return true;
    };
    let dedo = null, ultimoToque = 0;
    mapa.on('touchstart', e => { dedo = e.points.length === 1 ? { x: e.point.x, y: e.point.y, t: performance.now() } : null; });
    mapa.on('touchmove', e => { if (dedo && (e.points.length > 1 || Math.hypot(e.point.x - dedo.x, e.point.y - dedo.y) > 14)) dedo = null; });
    mapa.on('touchend', () => {
      if (dedo && performance.now() - dedo.t < 650 && escolherEm(dedo.x, dedo.y)) ultimoToque = performance.now();
      dedo = null;
    });
    mapa.on('click', e => { if (performance.now() - ultimoToque > 800) escolherEm(e.point.x, e.point.y); });
    // só com mouse de verdade: depois de um toque o iPhone manda um "mousemove" falso, que abriria a dica por cima do mapa
    const comMouse = matchMedia('(hover: hover) and (pointer: fine)');
    mapa.on('mousemove', 'distritos', e => { if (!comMouse.matches) return; mapa.getCanvas().style.cursor = 'pointer'; mostrarDica(e); destacar(e.features[0].properties.nome); });
    mapa.on('mouseleave', 'distritos', () => { mapa.getCanvas().style.cursor = ''; nomeDica.classList.remove('on'); destacar(null); });
    mapaPronto = true;
  });
} catch (erro) {
  console.warn('Mapa indisponível neste navegador.', erro);
  document.querySelector('.infl-dupla .mapa-cartao').hidden = true;
}
}
{
  const vigia = aoAparecer($('mapaInfl'), () => { vigia?.disconnect(); abrirMapa(); }, () => {}, { margem: '0px 0px 100% 0px' });
  if (!vigia) abrirMapa();
}

// ---------- escolher um ponto atualiza tudo
// Escolher um lugar (pedido em 08/12/2026: dá para escolher um distrito só, no computador e no celular).
// Cada distrito usa os preços de um dos 25 bairros da coleta. Tocar ou clicar num distrito marca só ele no mapa; escolher
// pela lista, pelo CEP ou pelo ranking marca o distrito do próprio bairro (Jardim Íris fica em Pirituba, Planalto
// Paulista em Moema).
const distritoDe = i => distritoDoPonto(geo, i);
// o nome do lugar escolhido: o do bairro da coleta, ou o do distrito tocado quando ele é outro
function nomeAqui() { return estado.distrito && estado.distrito !== distritoDe(estado.ponto) ? bonito(estado.distrito) : curto(geo.pontos[estado.ponto].bairro); }
function filtroEscolhido() { return estado.distrito ? ['==', ['get', 'nome'], estado.distrito] : ['==', ['get', 'ponto'], estado.ponto]; }
function escolher(i, guardar = true, distrito = null) {
  estado.ponto = i;
  estado.distrito = distrito || distritoDe(i);
  if (guardar) { guarda.gravar('ponto', i); guarda.gravar('distrito', estado.distrito); }
  const p = geo.pontos[i], dif = vars[i] - ipcaVar, outro = estado.distrito && estado.distrito !== distritoDe(i);
  $('ponto').value = i;
  $('nRotulo').textContent = `Cesta em ${nomeAqui()}, ${PERIODO}`;
  contar($('nLocal'), vars[i], v => sinal(v));
  if (IPCA.saiu) {
    contar($('nIpca'), ipcaVar, v => sinal(v));
    contar($('nDif'), dif, v => sinal(v));
  }
  $('nCesta').textContent = `Hoje a cesta custa ${reais(dados.pontos[i].cesta)} aqui.` + (outro ? ` Preços de ${curto(p.bairro)}.` : '');
  if (IPCA.saiu) $('nDifNota').textContent = (Math.abs(dif) < 0.05 ? 'A cesta acompanhou o índice oficial.' : dif > 0 ? 'A cesta subiu mais que o índice oficial.' : 'A cesta subiu menos que o índice oficial.') + (IPCA.ate ? ` IPCA até ${IPCA.ate}.` : '');
  document.querySelectorAll('#rankInfl button').forEach(b => b.classList.toggle('ativo', +b.dataset.i === i));
  const toque = $('mapaToque');
  toque.innerHTML = `<b>${nomeAqui()}</b>${sinal(vars[i])}% ${PERIODO}<small>Preços de ${curto(p.bairro)}</small>`;
  toque.classList.remove('novo'); void toque.offsetWidth; toque.classList.add('novo');
  if (mapaPronto) mapa.setFilter('escolhido', filtroEscolhido());
  else mapa?.once('load', () => mapa.setFilter('escolhido', filtroEscolhido()));
  desenharGrafico();
}
if (!IPCA.saiu) {
  // o IPCA do período ainda não saiu: o cartão mostra o mais recente (novembro) como referência, com o período que ele mede;
  // a diferença espera o do período, porque comparar meses diferentes daria uma conta errada
  const inicio = new Date(dados.datas[0] + 'T12:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  if (IPCA.ultimo) {
    $('nIpca').closest('.cartao').querySelector('dt').textContent = `IPCA de ${IPCA.ultimo.mes}`;
    $('nIpca').textContent = sinal(IPCA.ultimo.pct, 2);
    $('nIpcaNota').textContent = `O mais recente do IBGE, de ${IPCA.ultimo.nome}. Ele mede o mês inteiro, quase todo antes do início da coleta (${inicio}), por isso não entra na comparação. O de ${IPCA.falta} sai no começo de ${IPCA.saiEm}.`;
  } else {
    $('nIpca').textContent = '—'; $('nIpca').nextElementSibling.hidden = true;
    $('nIpcaNota').textContent = `O IPCA de ${IPCA.falta} ainda não saiu. O IBGE publica cada mês no começo do mês seguinte.`;
  }
  $('nDif').textContent = '—'; $('nDif').nextElementSibling.hidden = true;
  $('nDifNota').textContent = `Aparece quando sair o IPCA de ${IPCA.falta}, o mês que bate com o período da cesta.`;
} else if (IPCA.ate) $('nIpcaNota').textContent = `Inflação oficial do país, até ${IPCA.ate}.`;
escolher(estado.ponto, false, salvo.ponto >= 0 ? salvo.distrito : null);
