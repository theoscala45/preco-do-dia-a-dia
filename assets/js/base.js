// O que todas as páginas usam: dados, CEP e lista guardados no navegador e as animações. A rolagem é a do navegador (a
// rolagem suave do computador, Lenis, saiu em 26/12/2026: a página seguia a roda do mouse com atraso; escolha do Theo)
// e as animações comuns (GSAP): cabeçalho, títulos que sobem por linha e blocos que surgem ao rolar.
import { ligarCards, ETIQUETAS } from './cards.js?v=20261230a';
import { desfocarFrases, desfocarJunto } from './desfoque.js?v=20261230a';
import { esticarBordas } from './mola.js?v=20261124wa';
import { proximidade } from './proximidade.js?v=20261125a';

// o anel laranja de foco só aparece para quem navega com o teclado (Tab). Clique do mouse, toque e foco dado por código
// (depois de digitar o CEP, por exemplo) não deixam mais um contorno solto em botões e painéis.
{
  const raiz = document.documentElement;
  addEventListener('keydown', e => { if (e.key === 'Tab') raiz.dataset.teclado = ''; }, true);
  addEventListener('pointerdown', () => { delete raiz.dataset.teclado; }, true);
}
import { aoAparecer } from './aparecer.js?v=20261230a';
import { registrar } from './contagem.js?v=20261230a';
import './teclado.js?v=20261230a';
import './abrir.js?v=20261230a';   // o produto abre a partir do card tocado   // celular: a página sobe quando o teclado cobre o campo
export { registrar };
// botões com data-evento="foto" (por exemplo) registram um evento quando clicados (ver contagem.js).
// Não usar data-conta: esse é dos números que sobem contando.
addEventListener('click', e => { const b = e.target.closest('[data-evento]'); if (b) registrar(b.dataset.evento); }, true);
const { gsap, ScrollTrigger, SplitText } = window;
export { gsap, ScrollTrigger };

export const $ = id => document.getElementById(id);

// Página seguinte já baixada (28/12/2026, pedido do Theo: site que parece mais rápido): quando o mouse para em cima de um link
// para outra página do site (ou o dedo encosta nele), o navegador já baixa essa página; ao clicar, ela abre na hora. Os
// programas e os dados já vieram com a página atual. Cada página é baixada uma vez só.
{
  const baixadas = new Set();
  const preBaixar = a => {
    if (!a || a.target || a.hasAttribute('download')) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
    if (!/(\.html|\/)$/.test(u.pathname) || baixadas.has(u.pathname + u.search)) return;
    baixadas.add(u.pathname + u.search);
    fetch(u.pathname + u.search, { priority: 'low' }).catch(() => {});
  };
  let pairando = 0;
  addEventListener('pointerover', e => { clearTimeout(pairando); const a = e.target.closest?.('a[href]'); if (a) pairando = setTimeout(() => preBaixar(a), 80); }, { passive: true });
  addEventListener('touchstart', e => preBaixar(e.target.closest?.('a[href]')), { passive: true });
}
export const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const reais = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const partes = v => { const [i, c] = v.toFixed(2).split('.'); return [Number(i).toLocaleString('pt-BR'), ',' + c]; };
export const pct = (v, casas = 1) => v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
export const curto = bairro => bairro.split(' (')[0];
export const semAcento = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// ---------- busca de produtos (Início, Lista, Produtos e Produto)
// Procura palavra por palavra, em qualquer ordem, no nome, na marca e no tamanho. Aceita começo de palavra (refri), hífen como
// espaço (coca cola), espaço a mais, "5 kg" igual a "5kg" e a "5 quilos", número por extenso (três corações), nomes populares
// (OUTROS_NOMES: bolacha, miojo, peixe...) e um erro pequeno de digitação em palavra de 5 letras ou mais (arros, refrigerente).
// Devolve os índices dos produtos, os mais certeiros primeiro, ou null se a busca é curta demais (1 letra: não filtra nada).
// Ordem de preferência: os que têm todas as palavras; sem erro de digitação antes de com erro; o grupo (limpeza, carnes) só entra
// se nada casar pelo nome. Se nenhum produto tem todas as palavras, vale o que tem a maior parte delas (pelo menos metade) e a
// lista volta marcada com .parcial = true, para a página avisar que são parecidos (leite de caixinha, milho em lata).
// "com gás" não traz o que é "sem gás" (e o contrário).
const PEQUENAS = new Set(['de', 'da', 'do', 'das', 'dos', 'em', 'com', 'e', 'a', 'o', 'para', 'sem', 'na', 'no']);
const OUTROS_NOMES = [
  [/\b(pasta|creme) (de )?dentes?\b|\bpasta dental\b/g, 'creme dental'], [/\bbolachas? (de )?agua e sal\b/g, 'cream cracker'], [/\bbolachas?\b/g, 'biscoito'],
  [/\b(massas?|miojo|lamen)\b/g, 'macarrao'], [/\b(xampu|shampu)\b/g, 'shampoo'], [/\b(mussarela|muzarela|mozarela|mozzarella)\b/g, 'mucarela'],
  [/\bcarioquinha\b/g, 'carioca'], [/\b(candida|qboa)\b/g, 'agua sanitaria'], [/\bpapel (de )?cozinha\b/g, 'papel toalha'],
  [/\bfarofa\b/g, 'farinha de mandioca'], [/\b(catchup|catshup|ketchap)\b/g, 'ketchup'], [/\btoddy\b/g, 'achocolatado'], [/\bdanone\b/g, 'iogurte'],
  [/\b(bombril|palha de aco)\b/g, 'esponja'], [/\b(baygon|raid)\b/g, 'inseticida'], [/\bbifes?\b/g, 'contrafile'], [/\bpeixes?\b/g, 'tilapia'],
  [/\bfiles? de frango\b/g, 'peito de frango'], [/\b(duzias?|caixinhas?|caixas?|latas?|pacotes?|garrafas?)\b/g, ''],
  [/\btres\b/g, '3'], [/\b(dois|duas)\b/g, '2'], [/\bcinco\b/g, '5'], [/\bdoze\b/g, '12'], [/\bvinte\b/g, '20'],
];
const UNIDADES = [[/^(litros?|lts?|l)$/, 'l'], [/^(quilos?|kilos?|kgs?)$/, 'kg'], [/^(gramas?|gr|g)$/, 'g'], [/^(ml|mls|mililitros?)$/, 'ml'],
  [/^(unidades?|unid|und|un)$/, 'un'], [/^rolos?$/, 'rolos'], [/^(metros?|m)$/, 'm']];
const limpar = t => semAcento(t).replace(/(\d),(\d)/g, '$1.$2').replace(/[^a-z0-9.]+/g, ' ')
  .replace(/(\d+(?:\.\d+)?)\s*([a-z]+)\b/g, (tudo, n, u) => { const f = UNIDADES.find(([r]) => r.test(u)); return f ? n + f[1] : tudo; })   // "5 quilos" = "5kg"; "tipo 1 Tio João" fica separado
  .replace(/\s+/g, ' ').trim();
function distancia(a, b, max) {   // letras trocadas, a mais, a menos ou invertidas; para quando passa de max
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let ant2 = null, ant = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let menor = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(ant[j] + 1, cur[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (ant2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, ant2[j - 2] + 1);
      cur.push(v); menor = Math.min(menor, v);
    }
    if (menor > max) return max + 1;
    ant2 = ant; ant = cur;
  }
  return ant[b.length];
}
const indices = new WeakMap();
function indice(p) {
  let x = indices.get(p);
  if (!x) {
    const texto = limpar(`${p.nome} ${p.marca} ${p.tam}`);
    x = { texto, palavras: texto.split(' '), junto: texto.replace(/ /g, ''), grupo: limpar(p.cat || '').split(' ') };
    indices.set(p, x);
  }
  return x;
}
// quanto custa casar a palavra t com o produto: 0 = casa certo, 1 = com um erro pequeno, 2 = erro no começo da palavra, null = não casa.
// Erro de digitação só em palavra de 5 letras ou mais (em 4 letras, só letras invertidas) e com a primeira letra certa (senão "suco" virava "saco" e "vinho", "Ninho").
function casar(t, palavras, junto) {
  if (palavras.some(w => w.startsWith(t)) || (t.length >= 4 && junto.includes(t))) return 0;
  if (/\d/.test(t) || t.length < 4) return null;
  const letras = w => [...w].sort().join('');
  if (t.length === 4) return palavras.some(w => w.length === 4 && w[0] === t[0] && letras(w) === letras(t) && distancia(t, w, 1) <= 1) ? 1 : null;   // 4 letras: só duas letras invertidas (veaj = veja)
  const max = t.length >= 8 ? 2 : 1, perto = palavras.filter(w => w[0] === t[0]);
  if (perto.some(w => distancia(t, w, max) <= max)) return 1;
  if (t.length >= 6 && perto.some(w => w.length > t.length && distancia(t, w.slice(0, t.length), max) <= max)) return 2;
  return null;
}
export function buscar(produtos, consulta) {
  let q = limpar(consulta);
  for (const [de, para] of OUTROS_NOMES) q = q.replace(de, para);
  q = q.replace(/\s+/g, ' ').trim();
  if (q.replace(/[^a-z0-9]/g, '').length < 2) return null;
  const comSem = [...q.matchAll(/\b(com|sem) ([a-z]+)/g)], opostos = comSem.map(([, cs, w]) => (cs === 'com' ? 'sem ' : 'com ') + w);
  const obrigatorias = new Set(comSem.map(m => m[2]));   // em "água com gás", o gás não pode faltar
  let termos = q.split(' ').filter(t => /[a-z0-9]/.test(t));
  if (termos.some(t => !PEQUENAS.has(t))) termos = termos.filter(t => !PEQUENAS.has(t));
  if (!termos.length) return null;
  const rodar = comGrupo => {
    const achados = [];
    produtos.forEach((p, i) => {
      const x = indice(p);
      if (opostos.some(o => x.texto.includes(o))) return;
      const palavras = comGrupo ? x.palavras.concat(x.grupo) : x.palavras;
      let erros = 0, faltam = 0, peso = 0, primeira = false;
      for (const [k, t] of termos.entries()) {
        const c = casar(t, palavras, x.junto);
        if (c == null) { if (obrigatorias.has(t)) return; faltam++; } else { erros += c; if (!obrigatorias.has(t)) peso += t.length; if (k === 0) primeira = true; }
      }
      if (!peso && obrigatorias.size < termos.length) return;   // "manteiga sem sal" não traz o sal refinado
      if (faltam < termos.length) achados.push({ i, faltam, erros, peso, primeira: primeira ? 0 : 1, comeca: casar(termos[0], palavras.slice(0, 1), palavras[0]) == null ? 1 : 0 });
    });
    return achados;
  };
  let achados = rodar(false);
  if (!achados.some(a => !a.faltam)) { const g = rodar(true); if (g.some(a => !a.faltam)) achados = g; }
  if (!achados.length) return [];
  const falta = Math.min(...achados.map(a => a.faltam));
  if (termos.length - falta < Math.ceil(termos.length / 2)) return [];
  achados = achados.filter(a => a.faltam === falta);
  if (falta) { const maior = Math.max(...achados.map(a => a.peso)); achados = achados.filter(a => a.peso >= maior * 0.75); }   // "café em pó": vale o café, não o pó; "arroz feijão": os dois
  const menor = Math.min(...achados.map(a => a.erros));
  const r = achados.filter(a => a.erros === menor).sort((a, b) => a.primeira - b.primeira || a.comeca - b.comeca || a.i - b.i).map(a => a.i);
  r.parcial = falta > 0;
  return r;
}

// Período e IPCA com os preços reais (25/12/2026, escolha do Theo: "mostrar o período real"). Com menos de um ano de
// coleta, a alta é "desde 19/11" (o primeiro dia da série), não "12 meses". O IPCA do período soma os meses depois do mês
// do primeiro dia; o IBGE publica cada mês no começo do mês seguinte. Enquanto nenhum desses meses saiu, o site não
// desenha a linha do IPCA nem compara a cesta com ele.
export function periodoDaSerie(dados) {
  const d0 = new Date(dados.datas[0] + 'T12:00'), d1 = new Date(dados.datas.at(-1) + 'T12:00');
  const umAno = (d1 - d0) / 864e5 >= 360;
  return { umAno, texto: umAno ? '12 meses' : 'desde ' + d0.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) };
}
export function ipcaDoPeriodo(dados) {
  const ini = dados.datas[0].slice(0, 7), fim = dados.datas.at(-1).slice(0, 7), ate = dados.ipca_ate || '';
  const [a, m] = ini.split('-').map(Number);
  const primeiro = m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`;   // o primeiro mês que conta
  const nome = mes => new Date(mes + '-15T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const saiu = primeiro <= fim && ate >= primeiro;
  // ultimo: o mês mais recente publicado e a variação dele, que aparece como referência enquanto o IPCA do período não sai
  // (escolha do Theo em 29/12/2026: "novembro como referência")
  const u = dados.ipca_ultimo, ultimo = u ? { nome: nome(u.mes), mes: nome(u.mes).split(' de ')[0], pct: u.pct } : null;
  const [pa, pm] = primeiro.split('-').map(Number), depois = pm === 12 ? `${pa + 1}-01` : `${pa}-${String(pm + 1).padStart(2, '0')}`;
  return { saiu, falta: nome(primeiro), saiEm: nome(depois).split(' de ')[0], ate: saiu && ate < fim ? nome(ate) : '', ultimo };   // saiEm: o mês em que o IBGE publica o que falta
}
// ?previa no endereço: a página carrega assets/dados-previa.json (preços reais, ainda fora do site oficial)
export const PREVIA = new URLSearchParams(location.search).has('previa');
// Atacarejos (atacado e varejo): vendem em volume, com menos marcas e menos atendimento, e quase sempre saem mais baratos.
// O site compara cada tipo à parte, para quem prefere supermercado também ter o seu mais barato (decisão do autor, 09/12/2026).
export const ATACAREJOS = ['atacadao', 'giga', 'tenda'];   // Giga Atacado desde 24/12/2026 (escolha do Theo)
export const tipoDe = rede => (ATACAREJOS.includes(rede.id) ? 'atacarejo' : 'supermercado');
export const GRUPOS = [['supermercado', 'Supermercados'], ['atacarejo', 'Atacarejos']];
// Lojas que aparecem no mapa: as das redes que o site lê. As que saíram da coleta (dados.redes_fora, 23/12/2026: Atacadão,
// Barbosa e Hirota) ficam de fora. rotas.lojas não muda de ordem, porque as rotas apontam para a posição de cada loja.
export const lojasNoMapa = (rotas, dados) => rotas.lojas.filter(l => !(dados.redes_fora || []).includes(l.rede));
// Se os arquivos não chegam (sem internet, servidor fora ou mais de 25 s esperando), a tela de espera vira um aviso com um botão
// para tentar de novo, em vez de sumir e deixar a página vazia (pedido em 08/12/2026). A página para aí.
// Junto com geo.json vem a tabela de CEPs (assets/ceps.json, feita por tools/preparar_ceps.mjs), guardada em geo.ceps.
const baixarJson = n => fetch(`assets/${n === 'dados' && PREVIA ? 'dados-previa' : n}.json`, { signal: AbortSignal.timeout?.(25000) })
  .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
export const carregar = (...nomes) => Promise.all([...nomes.map(baixarJson), nomes.includes('geo') ? baixarJson('ceps') : null])
  .then(r => { const ceps = r.pop(); if (ceps) prepararCeps(r[nomes.indexOf('geo')], ceps); return r; })
  .catch(erro => { naoCarregou(erro); return new Promise(() => {}); });
function naoCarregou(erro) {
  console.warn('Os preços não carregaram.', erro);
  const tela = document.querySelector('.espera-tela');
  if (!tela || tela.querySelector('.espera-de-novo')) return;
  document.documentElement.classList.add('falhou');
  tela.removeAttribute('aria-hidden'); tela.setAttribute('role', 'alert');
  tela.querySelector('.espera-texto').innerHTML = '<b>Não conseguimos carregar os preços.</b>Confira a internet e tente de novo.';
  const botao = document.createElement('button');
  botao.type = 'button'; botao.className = 'botao espera-de-novo'; botao.textContent = 'Tentar de novo';
  botao.addEventListener('click', () => location.reload());
  tela.append(botao);
  botao.focus({ preventScroll: true });
}

// CEP, ponto de coleta e lista ficam só no navegador da pessoa
export const guarda = {
  ler(chave, padrao) { try { const v = localStorage.getItem('pdd:' + chave); return v == null ? padrao : JSON.parse(v); } catch { return padrao; } },
  gravar(chave, valor) { try { localStorage.setItem('pdd:' + chave, JSON.stringify(valor)); } catch { /* navegação privada: segue sem guardar */ } },
};

// ---------- CEP -> distrito (pedido em 14/12/2026: quem é do Itaim vê Itaim Bibi, não Santo Amaro)
// A tabela liga 7.800 CEPs ao distrito oficial onde eles ficam (OpenStreetMap + contornos do GeoSampa). Um CEP fora da
// tabela usa o CEP vizinho de número mais perto: CEPs vizinhos ficam na mesma região. Tudo é feito no aparelho da pessoa.
// Os preços de cada distrito vêm do ponto de coleta mais perto dele (geo.distritos: propriedade "ponto").
function prepararCeps(geo, t) {
  let n = 0;
  geo.ceps = { lista: Int32Array.from(t.c, x => (n += x)), d: t.d, nomes: t.distritos };
}
const daCapital = cep => { const c5 = +cep.slice(0, 5); return (c5 >= 1000 && c5 <= 5999) || (c5 >= 8000 && c5 <= 8499); };
// { ponto, distrito } de um CEP de 8 números, ou null se ele fica fora da capital
export function lugarDoCep(geo, cep) {
  if (!daCapital(cep)) return null;
  const t = geo.ceps, n = +cep;
  let k = 0;
  if (t?.lista.length) {
    let lo = 0, hi = t.lista.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (t.lista[m] < n) lo = m + 1; else hi = m; }
    k = lo > 0 && Math.abs(t.lista[lo - 1] - n) <= Math.abs(t.lista[lo] - n) ? lo - 1 : lo;
  }
  const nome = t?.nomes[t.d[k]], f = geo.distritos.features.find(x => x.properties.nome === nome);
  if (!f) return { ponto: 0, distrito: null };
  return { ponto: f.properties.ponto, distrito: nome };
}
export const pontoDoCep = (geo, cep) => lugarDoCep(geo, cep)?.ponto ?? -1;
// o distrito onde fica um dos 25 pontos de coleta ("Jardim Íris (Pirituba)" fica em Pirituba)
const semAcMaiusc = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
export function distritoDoPonto(geo, i) {
  const b = geo.pontos[i]?.bairro; if (!b) return null;
  const nomes = new Set(geo.distritos.features.map(f => f.properties.nome));
  return [b.split(' (')[0], (b.match(/\(([^)]+)\)/) || [])[1]].filter(Boolean).map(semAcMaiusc).find(n => nomes.has(n)) || null;
}
// os nomes dos distritos vêm do GeoSampa em maiúsculas e sem acento: "SAO MIGUEL" -> "São Miguel"
const ACENTOS = { AGUA: 'Água', ANGELA: 'Ângela', BELEM: 'Belém', BONIFACIO: 'Bonifácio', BRAS: 'Brás', BRASILANDIA: 'Brasilândia', BUTANTA: 'Butantã',
  CANGAIBA: 'Cangaíba', CAPAO: 'Capão', CARRAO: 'Carrão', CECILIA: 'Cecília', CONSOLACAO: 'Consolação', CURUCA: 'Curuçá', GRAJAU: 'Grajaú',
  JACANA: 'Jaçanã', JACUI: 'Jacuí', JAGUARE: 'Jaguaré', JARAGUA: 'Jaraguá', JOSE: 'José', LIDER: 'Líder', LIMAO: 'Limão', LUIS: 'Luís',
  REPUBLICA: 'República', SACOMA: 'Sacomã', SAO: 'São', SAUDE: 'Saúde', SE: 'Sé', SONIA: 'Sônia', TATUAPE: 'Tatuapé', TREMEMBE: 'Tremembé', O: 'Ó' };
export const bonito = nome => nome.split(' ').map((w, k) => ACENTOS[w] ?? (k && ['DE', 'DO', 'DA', 'DOS', 'DAS'].includes(w) ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase())).join(' ');
// O lugar da pessoa: o ponto de coleta (de onde vêm os preços) e o distrito dela. Quem já tinha dado o CEP antes desta
// mudança tem só o ponto guardado: o distrito sai do CEP guardado.
export function lugarSalvo(geo) {
  const ponto = guarda.ler('ponto', -1);
  if (!(ponto >= 0 && ponto < geo.pontos.length)) return { ponto: -1, distrito: null };
  let distrito = guarda.ler('distrito', null);
  if (!distrito) {
    const cep = guarda.ler('cep', '').replace(/\D/g, ''), l = cep.length === 8 ? lugarDoCep(geo, cep) : null;
    if (l?.distrito) { guarda.gravar('ponto', l.ponto); guarda.gravar('distrito', l.distrito); return l; }
  }
  // o ponto sai sempre do distrito, para os dois nunca se desencontrarem
  const f = distrito && geo.distritos.features.find(x => x.properties.nome === distrito);
  if (f) return { ponto: f.properties.ponto, distrito };
  return { ponto, distrito: distritoDoPonto(geo, ponto) };
}
// como dizer o lugar: { nome: o distrito da pessoa, coleta: o bairro da coleta, outro: true quando os dois são lugares diferentes }
export function nomeDoLugar(geo, ponto, distrito) {
  const coleta = curto(geo.pontos[ponto].bairro), d = distrito || distritoDoPonto(geo, ponto);
  const outro = !!d && d !== distritoDoPonto(geo, ponto);
  return { nome: outro ? bonito(d) : coleta, coleta, outro };
}
// As rotas de carro saindo de um distrito (pedido em 15/12/2026: o mapa sai do Itaim Bibi, não do ponto de coleta).
// Um arquivo pequeno por distrito em assets/rotas-distritos/ (tools/buscar_lojas_e_rotas.py distritos), baixado só quando
// a pessoa é daquele distrito. Devolve { distrito, lat, lon, redes } ou null (sem distrito ou sem arquivo: usa o ponto).
// rotas: o rotas.json já baixado. Uma rede nova (o Barbosa, 18/12/2026) acrescenta lojas no fim da lista; se o navegador
// ainda guarda o rotas.json antigo, a rota até uma loja que ele não tem sai do distrito, e a linha mostra "Sem loja no mapa".
const rotasBaixadas = new Map();
export function rotasDoDistrito(distrito, rotas) {
  if (!distrito) return Promise.resolve(null);
  if (!rotasBaixadas.has(distrito)) {
    rotasBaixadas.set(distrito, fetch(`assets/rotas-distritos/${distrito.toLowerCase().replaceAll(' ', '-')}.json`, { signal: AbortSignal.timeout?.(15000) })
      .then(r => (r.ok ? r.json() : null)).catch(() => null));
  }
  return rotasBaixadas.get(distrito).then(d => {
    if (d && rotas) for (const [rede, r] of Object.entries(d.redes)) if (!rotas.lojas[r.loja]) delete d.redes[rede];
    return d;
  });
}
// campo de CEP: máscara e validação. aoEscolher(ponto, cep, distrito) só é chamado com CEP válido da capital
// Resposta na hora (28/12/2026, pedido do Theo): um botão cuja ação demora mostra, assim que é apertado, uma rodinha e o que
// está fazendo ("Buscando", "Preparando"). Quando a ação termina, volta ao texto de antes, ou mostra "✓ feito" por um instante.
// Fica pelo menos 0,35 s (menos que isso pisca) e a largura do botão não muda. Devolve a função que encerra.
export function ocupado(botao, texto) {
  if (!botao || botao.dataset.ocupado) return () => {};
  const antes = botao.innerHTML, t0 = performance.now();
  botao.dataset.ocupado = '1';
  botao.style.minWidth = botao.offsetWidth + 'px';
  botao.setAttribute('aria-busy', 'true');
  botao.classList.add('ocupado');
  botao.innerHTML = `<span class="bt-ocupado" aria-hidden="true"></span>${texto}`;
  return (feito = '') => setTimeout(() => {
    const volta = () => { botao.innerHTML = antes; botao.classList.remove('ocupado', 'feito'); botao.removeAttribute('aria-busy'); botao.style.minWidth = ''; delete botao.dataset.ocupado; };
    if (!feito) return volta();
    botao.classList.replace('ocupado', 'feito');
    botao.innerHTML = `<span class="bt-feito" aria-hidden="true">✓</span>${feito}`;
    setTimeout(volta, 1500);
  }, Math.max(0, 350 - (performance.now() - t0)));
}

export function ligarCep(geo, form, campo, msg, aoEscolher) {
  campo.addEventListener('input', () => {
    const d = campo.value.replace(/\D/g, '').slice(0, 8);
    campo.value = d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d;
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    // com as 8 caixinhas (cep-caixas.js), data-caixas guarda o que está nelas, com espaço no lugar de caixa vazia no meio
    const bruto = campo.dataset.caixas ?? campo.value, buraco = /\d\s+\d|^\s/.test(bruto.trimEnd());
    const d = bruto.replace(/\D/g, '');
    msg.className = 'cep-msg erro';
    // seja liberal no que aceita: CEP de São Paulo colado ou preenchido sem o zero do começo (5422-000) também vale,
    // se com o zero ele cair na capital. Nas caixinhas não: lá a caixinha vazia está à vista e o que falta é um número (2000-000_)
    const comZero = d.length === 7 && campo.dataset.caixas == null && pontoDoCep(geo, '0' + d) >= 0;
    const cep8 = comZero ? '0' + d : d;
    if (!d.length) { msg.textContent = 'Digite o seu CEP. São 8 números.'; return; }
    if (buraco) { msg.textContent = 'Ficou uma caixinha vazia no CEP. Preencha os 8 números.'; return; }
    if (cep8.length < 8) { const f = 8 - cep8.length; msg.textContent = f === 1 ? 'Falta 1 número no CEP. Complete e tente de novo.' : `Faltam ${f} números no CEP. Complete e tente de novo.`; return; }
    const lugar = lugarDoCep(geo, cep8);
    if (!lugar) { msg.textContent = 'Esse CEP fica fora da cidade de São Paulo.'; return; }
    const i = lugar.ponto;
    msg.className = 'cep-msg'; msg.textContent = '';
    if (comZero) campo.value = cep8.slice(0, 5) + '-' + cep8.slice(5);
    guarda.gravar('cep', campo.value); guarda.gravar('ponto', i); guarda.gravar('distrito', lugar.distrito);
    // o botão diz "Buscando" na hora; volta quando o bairro aparece (aoEscolher pode devolver uma promessa)
    const solta = ocupado(form.querySelector('button[type="submit"]'), 'Buscando');
    Promise.resolve(aoEscolher(i, campo.value, lugar.distrito)).finally(() => solta());
  });
}

// o número rola do valor atual até o novo
const rolando = new WeakMap();
export function rolar(elInt, elCent, alvo) {
  const o = rolando.get(elInt) || { v: 0 };
  rolando.set(elInt, o);
  const pinta = () => { const [i, c] = partes(o.v); elInt.textContent = i; if (elCent) elCent.textContent = c; };
  if (calmo) { gsap.killTweensOf(o); o.v = alvo; pinta(); return; }
  gsap.to(o, { v: alvo, duration: 0.9, ease: 'power4.out', overwrite: true, onUpdate: pinta, onComplete: pinta });
}

// volta um preço que rola para o zero (para ele rolar de novo do zero quando reaparecer na tela)
export function zerarRolagem(elInt, elCent) {
  const o = rolando.get(elInt);
  if (o) { gsap.killTweensOf(o); o.v = 0; }
  elInt.textContent = '0'; if (elCent) elCent.textContent = ',00';
}

// um número qualquer que conta até o alvo. formato(v) devolve o texto
const contando = new WeakMap();
export function contar(el, alvo, formato = v => Math.round(v).toLocaleString('pt-BR')) {
  const o = contando.get(el) || { v: 0 };
  contando.set(el, o);
  const pinta = () => { el.textContent = formato(o.v); };
  if (calmo) { gsap.killTweensOf(o); o.v = alvo; pinta(); return; }
  gsap.to(o, { v: alvo, duration: 1.1, ease: 'power3.out', overwrite: true, onUpdate: pinta, onComplete: pinta });
}

// volta um número que conta para o zero (para ele contar de novo quando reaparecer na tela)
export function zerarContagem(el) {
  const o = contando.get(el);
  if (o) { gsap.killTweensOf(o); o.v = 0; }
  el.textContent = '0';
}

// rola a página até um ponto (número de pixels ou seletor)
export function irPara(alvo, opcoes) {
  if (typeof alvo === 'number') scrollTo({ top: alvo, behavior: opcoes?.immediate ? 'instant' : 'smooth' });   // rolagem suave do próprio navegador
  else document.querySelector(alvo)?.scrollIntoView();
}

// um título que sobe linha por linha, de trás de uma máscara
export function subirTitulo(el, { atraso = 0, duracao = 1.05, passo = 0.09, inicio = 'top 88%' } = {}) {
  return SplitText.create(el, {
    type: 'lines', mask: 'lines', autoSplit: true,
    onSplit(self) {
      gsap.set(el, { visibility: 'visible' });
      return gsap.from(self.lines, {
        yPercent: 130, duration: duracao, ease: 'power4.out', stagger: passo, delay: atraso,
        // toca toda vez que o título entra na tela (de baixo ou de cima) e volta ao início ao sair
        scrollTrigger: { trigger: el, start: inicio, end: 'bottom top', toggleActions: 'play reset play reset' },
      });
    },
  });
}

// Esqueleto (30/12/2026): a tela de espera traz uma cópia do começo da página pronta, em cinza (tools/fazer_esqueletos.py).
// Ela acompanha a rolagem enquanto os preços chegam. Quando eles chegam, a cópia sai do documento enquanto o código liga a
// página de verdade (assim nenhuma busca por classe acha a cópia no lugar da página) e volta em seguida, no fim do <body>,
// só para esmaecer por cima da página que entra. Se os preços chegarem antes de o esqueleto aparecer, ele não volta.
const telaEspera = document.querySelector('.espera-tela');
const rolarEspera = () => { telaEspera.scrollTop = scrollY; };
if (telaEspera) { addEventListener('scroll', rolarEspera, { passive: true }); rolarEspera(); }
function soltarEsqueleto() {
  const copias = [...(telaEspera?.querySelectorAll('.esq-pagina') || [])];
  if (!copias.length) return;
  const esq = copias.find(c => c.getClientRects().length);   // a da tela atual (computador ou celular)
  const opacidade = esq ? +getComputedStyle(esq).opacity : 0;
  copias.forEach(c => c.remove());
  setTimeout(() => removeEventListener('scroll', rolarEspera), 450);
  if (opacidade < 0.05) return;
  document.body.append(telaEspera);
  getComputedStyle(telaEspera).opacity;   // o esmaecer (html.pronto, no CSS) parte da tela inteira
  esq.classList.add('solta');
  esq.style.opacity = opacidade;
  queueMicrotask(() => { telaEspera.prepend(esq); rolarEspera(); });
  setTimeout(() => esq.remove(), 450);
}

export function iniciar(dados) {
  soltarEsqueleto();
  gsap.registerPlugin(ScrollTrigger, SplitText);
  // Celular: o ScrollTrigger remede a página quando ela termina de carregar e quando as fontes chegam. Se isso acontece
  // enquanto a pessoa já está rolando (a primeira rolagem), o iPhone perde o embalo e a página para. Lá ele só mede no começo.
  const celular = matchMedia('(max-width: 860px)').matches;
  if (celular) ScrollTrigger.config({ autoRefreshEvents: 'visibilitychange,DOMContentLoaded', ignoreMobileResize: true });
  gsap.defaults({ ease: 'power3.out', duration: 0.8 });

  // faixa de aviso: aparece sempre que os dados forem de exemplo, ou na prévia dos preços reais
  if (PREVIA) {
    const dia = dados?.datas?.at(-1) ? new Date(dados.datas.at(-1) + 'T12:00').toLocaleDateString('pt-BR') : '';
    $('aviso').textContent = matchMedia('(max-width: 860px)').matches
      ? `Prévia com preços reais de ${dia}. Não é a versão oficial.`
      : `Prévia com os preços reais coletados em ${dia}. Ainda não é a versão oficial do site, e a inflação só aparece depois de alguns meses de coleta.`;
    // os links entre as páginas continuam na prévia
    document.querySelectorAll('a[href$=".html"]').forEach(a => { a.href = a.getAttribute('href') + '?previa'; });
  }
  if (dados?.exemplo || PREVIA) {
    $('aviso').hidden = false;
    document.documentElement.style.setProperty('--aviso-h', $('aviso').offsetHeight + 'px');
  }
  // A cesta do logo dá um pulinho ao clicar em "Preço Aberto" (a página troca logo depois)
  const marca = document.querySelector('.topo .marca');
  if (marca && !calmo) {
    const pular = () => { marca.classList.remove('pula'); void marca.offsetWidth; marca.classList.add('pula'); };
    marca.addEventListener('animationend', () => marca.classList.remove('pula'));
    // a abertura do logo (ao abrir o site, uma vez por visita) é só CSS: o script do <head> põe a classe logo-intro no <html>
    marca.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault(); pular();
      setTimeout(() => { location.href = marca.href; }, 520);
    });
  }

  // marca a página atual no menu (a página de um produto conta como "Produtos")
  const aqui0 = location.pathname.split('/').pop() || 'index.html';
  const aqui = aqui0 === 'produto.html' ? 'produtos.html' : aqui0;
  document.querySelectorAll('.topo nav a').forEach(a => { if (a.getAttribute('href').split('?')[0] === aqui) a.setAttribute('aria-current', 'page'); });

  // linha laranja sob o link da página atual: ao trocar de página ela estica e junta (mola.js) do link anterior para o novo
  const menuTopo = document.querySelector('.topo nav');
  if (menuTopo && !matchMedia('(max-width: 860px)').matches) {
    const linha = document.createElement('span');
    linha.className = 'nav-linha'; linha.setAttribute('aria-hidden', 'true');
    menuTopo.append(linha);
    const atual = menuTopo.querySelector('a[aria-current]');
    const medir = a => ({ x: a.offsetLeft + 14, y: a.offsetTop + a.offsetHeight - 7, w: a.offsetWidth - 28 });
    const lerAntes = () => { try { return JSON.parse(sessionStorage.getItem('pdd:menu')); } catch { return null; } };
    const gravar = v => { try { sessionStorage.setItem('pdd:menu', JSON.stringify(v)); } catch { /* sem armazenamento: segue sem a memória */ } };
    document.fonts.ready.then(() => {
      const antes = lerAntes();
      if (atual) {
        const f = medir(atual);
        gsap.set(linha, { x: f.x, y: f.y, width: f.w, autoAlpha: 1 });
        if (!calmo) {
          if (antes && (Math.abs(antes.x - f.x) > 1 || Math.abs(antes.w - f.w) > 1)) {
            // o mesmo esticar-e-juntar do seletor elástico: a linha estica até cobrir o link antigo e o novo, e junta no novo
            esticarBordas(({ l, r }) => gsap.set(linha, { x: l, width: Math.max(0, r - l) }), { l: antes.x, r: antes.x + antes.w }, { l: f.x, r: f.x + f.w });
          }
          else if (!antes) gsap.from(linha, { scaleX: 0, duration: 0.6, ease: 'power3.out' });
        }
        gravar(f);
        addEventListener('resize', () => { const g = medir(atual); gsap.set(linha, { x: g.x, y: g.y, width: g.w }); gravar(g); });
      } else {
        // página que não está no menu: a linha encolhe e some
        if (antes && !calmo) {
          gsap.set(linha, { x: antes.x, y: antes.y, width: antes.w, autoAlpha: 1 });
          gsap.to(linha, { width: 0, x: antes.x + antes.w / 2, autoAlpha: 0, duration: 0.45, ease: 'power2.in' });
        }
        gravar(null);
      }
    });
  }

  // cabeçalho ganha fundo depois que a página rola
  // (um ouvinte de rolagem simples, que também roda ao abrir a página: assim o fundo aparece mesmo quando a página abre já no meio, por exemplo num link com #)
  const topoEl = document.querySelector('.topo');
  const marcarRolou = () => topoEl?.classList.toggle('rolou', scrollY > 30);
  addEventListener('scroll', marcarRolou, { passive: true });
  marcarRolou();
  addEventListener('load', marcarRolou);

  // menu do celular
  const botao = $('menuBotao'), menu = document.querySelector('.topo nav');
  let abre = null;
  if (botao && menu) {
    // o texto do botão (Menu / Fechar) rola: o antigo sobe e some, o novo chega por baixo
    botao.textContent = botao.textContent.trim();
    const texto = document.createElement('span');
    texto.className = 'menu-rotulo'; texto.textContent = botao.textContent; botao.textContent = ''; botao.append(texto);
    const rotulo = novo => {
      if (calmo) { texto.textContent = novo; return; }
      gsap.killTweensOf(texto);
      gsap.timeline()
        .to(texto, { y: -10, autoAlpha: 0, duration: 0.14, ease: 'power2.in' })
        .add(() => { texto.textContent = novo; })
        .fromTo(texto, { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.3, ease: 'power3.out' });
    };
    // o marca-texto laranja do menu do celular é um só: ele desliza de um link para outro (ao encostar o dedo) em vez de piscar em cada link
    const marca = document.createElement('span');
    marca.className = 'menu-marca'; marca.setAttribute('aria-hidden', 'true');
    menu.prepend(marca);
    const links = [...menu.querySelectorAll('a')];
    const medirLink = a => {
      const r = document.createRange(); r.selectNodeContents(a);
      const h = Math.round(parseFloat(getComputedStyle(a).fontSize) * 0.5);
      return { x: a.offsetLeft - 6, y: a.offsetTop + a.offsetHeight - 7 - h, width: r.getBoundingClientRect().width + 18, height: h };
    };
    const irPara = a => {
      const f = medirLink(a);
      if (calmo) gsap.set(marca, { ...f, scaleX: 1, autoAlpha: 1 });
      else gsap.to(marca, { ...f, scaleX: 1, autoAlpha: 1, duration: 0.5, ease: 'power4.out', overwrite: 'auto' });
    };
    const mostrarMarca = () => {
      const atual = menu.querySelector('a[aria-current]');
      if (!atual) { gsap.set(marca, { autoAlpha: 0 }); return; }
      gsap.set(marca, { ...medirLink(atual), autoAlpha: 1, scaleX: calmo ? 1 : 0, transformOrigin: '0% 50%' });
      if (!calmo) gsap.to(marca, { scaleX: 1, duration: 0.6, ease: 'power3.out', delay: 0.4, overwrite: 'auto' });
    };
    links.forEach(a => {
      a.addEventListener('pointerdown', () => irPara(a));
      a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') irPara(a); });
      a.addEventListener('focus', () => irPara(a));
    });
    // tocar noutra página: o marca-texto chega até ela e só então a página troca (um instante, para a pessoa ver)
    menu.addEventListener('click', e => {
      const a = e.target.closest('a');
      if (!a || calmo || a.hasAttribute('aria-current') || e.metaKey || e.ctrlKey || e.shiftKey || a.target) return;
      e.preventDefault(); e.stopPropagation(); irPara(a);
      setTimeout(() => { location.href = a.href; }, 280);
    }, true);
    addEventListener('pageshow', e => { if (e.persisted && botao.getAttribute('aria-expanded') === 'true') fechar(); });
    const fechar = () => { botao.setAttribute('aria-expanded', 'false'); rotulo('Menu'); document.documentElement.classList.remove('menu-aberto'); abre?.timeScale(1.7).reverse(); };
    botao.addEventListener('click', () => {
      if (botao.getAttribute('aria-expanded') === 'true') return fechar();
      botao.setAttribute('aria-expanded', 'true'); rotulo('Fechar');
      document.documentElement.classList.add('menu-aberto');
      mostrarMarca();
      // quando a entrada termina, o estilo de movimento sai dos links: assim o efeito de toque e de hover (CSS) pode mexer neles
      abre = abre || gsap.timeline({ paused: true, onComplete: () => { gsap.set(links, { clearProps: 'transform,translate,rotate,scale' }); gsap.set(menu, { clearProps: 'clipPath' }); } })
        // a folha do menu desce do alto da tela, como uma cortina, e os links sobem um depois do outro
        .fromTo(menu, { autoAlpha: 0, clipPath: 'inset(0 0 100% 0)' }, { autoAlpha: 1, clipPath: 'inset(0 0 0% 0)', duration: 0.55, ease: 'power4.out' })
        .fromTo(links, { y: 26, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, stagger: 0.06, ease: 'power3.out' }, 0.12);
      if (calmo) abre.progress(1); else abre.timeScale(1).play(0);
    });
    menu.addEventListener('click', e => { if (e.target.closest('a')) fechar(); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && botao.getAttribute('aria-expanded') === 'true') fechar(); });
    matchMedia('(min-width: 861px)').addEventListener('change', e => { if (e.matches) { fechar(); abre?.kill(); abre = null; gsap.set([menu, ...menu.children], { clearProps: 'all' }); } });
  }

  // tudo que é movimento só existe para quem não pediu "reduzir movimento"
  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    const toque = matchMedia('(pointer: coarse)').matches;
    // Celular (até 860 px): a rolagem tem de ser lisa (pedido, 25/11/2026). Lá quase nada entra animado ao rolar: títulos,
    // blocos, cartões, linhas e números já estão no lugar. Fica a entrada da abertura (título e frase), que toca uma vez no topo,
    // e as etiquetas de números (pedido em 08/12/2026), que entram uma vez quando aparecem.
    const leve = matchMedia('(max-width: 860px)').matches;
    desfocarJunto(gsap, calmo);    // o título da página inicial entra inteiro, com todas as palavras juntas (data-junto)
    document.querySelectorAll('[data-junto] .junto').forEach(el => proximidade(el));   // e muda de peso perto do mouse
    const doCard = document.documentElement.classList.contains('do-card');   // veio de um card (abrir.js): o topo já chegou crescendo
    if (!leve && !doCard) desfocarFrases(gsap, calmo);   // os títulos grandes (data-titulo) entram palavra por palavra, saindo do desfoque
    // os subtítulos (data-subtitulo) sobem linha por linha, de trás de uma máscara, logo depois do título (no celular, só o da abertura)
    document.querySelectorAll('[data-subtitulo]').forEach(el => {
      if (leve && !el.closest('.abre, .pg-topo') || doCard && el.closest('.pg-topo')) return;
      subirTitulo(el, { atraso: el.getBoundingClientRect().top < innerHeight * 0.95 ? 0.3 : 0, duracao: 0.6, passo: 0.05, inicio: 'top 95%' });
    });
    // o aviso do topo (data-depois) chega logo depois do subtítulo, em vez de aparecer antes de tudo (pedido, 08/12/2026)
    gsap.utils.toArray('[data-depois]').forEach(el => gsap.fromTo(el, { autoAlpha: 0, y: 12 },
      { autoAlpha: 1, y: 0, duration: 0.7, delay: 0.8, ease: 'power3.out', clearProps: 'transform' }));
    // Revelações ao rolar: o elemento sobe quando aparece na tela e volta a ficar escondido quando sai dela, então toca toda vez.
    // O observador (aparecer.js) também vê o que começa escondido (hidden) e aparece depois, como o resultado da lista.
    // mais rápidas desde 10/12/2026 (pedido): blocos 0,9 → 0,55 s, linhas 0,6 → 0,4 s, menos espera entre um e outro
    const sobe = lote => gsap.to(lote, { autoAlpha: 1, y: 0, duration: 0.55, stagger: 0.05, overwrite: true });
    const some = lote => gsap.set(lote, { autoAlpha: 0, y: 18, overwrite: true });
    const entraFila = lote => gsap.to(lote, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.03, overwrite: true });
    const saiFila = lote => gsap.set(lote, { autoAlpha: 0, y: 12, overwrite: true });
    if (leve) ligarCards({ alvos: ETIQUETAS, umaVez: true });   // no celular, só as etiquetas de números entram, uma vez
    if (!leve) {
      ligarCards();   // os cards têm entrada própria (em arco, com mola); o resto sobe em lote
      const blocos = gsap.utils.toArray('[data-surge]');
      gsap.set(blocos, { autoAlpha: 0, y: 18 });
      aoAparecer(blocos, sobe, some);
      // números que contam ao aparecer (e voltam a zero ao sair)
      document.querySelectorAll('[data-conta]').forEach(el => {
        el.textContent = '0';
        aoAparecer(el, () => contar(el, +el.dataset.conta), () => zerarContagem(el));
      });
      // filhos que entram um depois do outro (linhas de lista e de tabela)
      document.querySelectorAll('[data-fila]').forEach(pai => {
        const filhos = [...pai.children];
        gsap.set(filhos, { autoAlpha: 0, y: 12 });
        aoAparecer(filhos, entraFila, saiFila, { margem: '0px 0px -6% 0px' });
      });
    }

    // barra fina no topo: quanto da página já foi lida
    const barra = document.createElement('div');
    barra.className = 'progresso';
    document.body.append(barra);
    if (!leve) gsap.fromTo(barra, { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });
    // elementos que andam um pouco mais devagar ou mais depressa que a página
    if (!toque) document.querySelectorAll('[data-desliza]').forEach(el => {
      const v = +el.dataset.desliza;
      gsap.fromTo(el, { y: v }, { y: -v, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    // linhas divisórias que se desenham com o scroll
    document.querySelectorAll('[data-risco]').forEach(el => {
      if (leve) { gsap.set(el, { '--risco': 1 }); return; }
      gsap.fromTo(el, { '--risco': 0 }, { '--risco': 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 95%', end: 'top 55%', scrub: 0.5 } });
    });

    return () => { barra.remove(); };
  });

  document.documentElement.classList.add('pronto');
  document.fonts.ready.then(() => { if (!celular || scrollY < 2) ScrollTrigger.refresh(); });   // no celular, só se a pessoa ainda não rolou
  // partes que abrem e fecham mudam a altura da página
  // a caixa abre deslizando (0,28 s): as posições da página são medidas de novo quando ela termina de abrir
  document.querySelectorAll('details').forEach(d => d.addEventListener('toggle', () => { ScrollTrigger.refresh(); setTimeout(() => ScrollTrigger.refresh(), 320); }));
}
