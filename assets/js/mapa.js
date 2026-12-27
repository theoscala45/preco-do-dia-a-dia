// Mapa real de São Paulo (MapLibre + OpenStreetMap). A cidade inteira aparece primeiro; com um CEP a câmera
// desce até o ponto de coleta e desenha o caminho de carro até a loja mais próxima de cada rede (ver DESIGN.md, "Mapa").
// A sequência das rotas é uma linha do tempo do GSAP.
import { aguardar } from './espera.js?v=20261127l';
// A biblioteca do mapa (MapLibre, uns 270 KB pela rede e 1 MB para o navegador ler) não vem mais no começo da página:
// ela é baixada aqui, quando algum mapa vai ser usado (pedido em 08/12/2026: site mais leve e rápido).
// O CSS dela entra antes do CSS do site, como antes, para o site continuar mandando nas regras.
if (!window.maplibregl) await new Promise((ok, erro) => {
  if (!document.querySelector('link[href$="maplibre-gl.css"]')) {
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = 'assets/vendor/maplibre-gl.css';
    document.head.insertBefore(css, document.querySelector('link[rel="stylesheet"]'));
  }
  const js = document.createElement('script');
  js.src = 'assets/vendor/maplibre-gl.js'; js.onload = ok; js.onerror = erro;
  document.head.append(js);
});
const { gsap } = window;
// AZUL: a rota e a etiqueta do atacarejo mais barato (a do supermercado fica laranja), pedido em 09/12/2026
export const LARANJA = '#F26A0F', AZUL = '#2448E0', CLARO = '#7A7A82', NADA = 'rgba(0,0,0,0)';
export const ESTILO = 'assets/mapa-estilo.json';
const DEMO = 5;   // sem CEP, a cena das redes mostra Pinheiros
// câmera da cidade inteira em cada cena do scroll: [giro, inclinação]
const CAMERA = [[-8, 38], [14, 46], [0, 0], [-18, 30]];
const OPACO = ['interpolate', ['linear'], ['zoom'], 10.4, 1, 11.6, 0];

// polyline do OSRM (precisão 5) -> [[lon, lat], ...]
export function abrir(txt) {
  const pts = []; let i = 0, lat = 0, lon = 0;
  const prox = () => { let r = 0, s = 0, b; do { b = txt.charCodeAt(i++) - 63; r |= (b & 31) << s; s += 5; } while (b >= 32); return r & 1 ? ~(r >> 1) : r >> 1; };
  while (i < txt.length) { lat += prox(); lon += prox(); pts.push([lon / 1e5, lat / 1e5]); }
  return pts;
}
// A rota da rua começa e termina num ponto da rua que nem sempre é o mais perto, e às vezes passa um pouco e volta.
// ligar() acha, nos primeiros e nos últimos 400 m, o lugar da rua mais perto do ponto de saída e do ponto da loja (e pula
// o vaivém de rua que vai e volta perto do ponto), corta a rota ali e emenda um trecho reto até cada ponto: a linha encosta nos dois, sem ganchinho (pedido em 08/12/2026).
function ligar(linha, de, loja) {
  if (linha.length < 2) return linha;
  const KX = 102000, KY = 111000;   // metros por grau, aproximado para São Paulo
  const corte = (pts, alvo) => {   // [índice do trecho, ponto da rua onde emendar]
    let melhor = [0, pts[0]], dist = Infinity, andou = 0;
    for (let k = 1; k < pts.length && andou < 400; k++) {
      const [ax, ay] = pts[k - 1], [bx, by] = pts[k];
      const dx = (bx - ax) * KX, dy = (by - ay) * KY, tam = dx * dx + dy * dy;
      const t = tam ? Math.max(0, Math.min(1, (((alvo[0] - ax) * KX) * dx + ((alvo[1] - ay) * KY) * dy) / tam)) : 0;
      const q = [ax + (bx - ax) * t, ay + (by - ay) * t], d = Math.hypot((q[0] - alvo[0]) * KX, (q[1] - alvo[1]) * KY);
      const custo = d - 0.6 * (andou + t * Math.sqrt(tam));   // rota que vai e volta perto do ponto: corta o vaivém
      if (d <= 90 && custo < dist) { dist = custo; melhor = [k, q]; }
      andou += Math.sqrt(tam);
    }
    return melhor;
  };
  let [k, q] = corte(linha, de);
  let l = [de, q, ...linha.slice(k)];
  if (loja) {
    const fim = [loja.lon, loja.lat], r = l.slice().reverse();
    [k, q] = corte(r, fim);
    l = [fim, q, ...r.slice(k)].reverse();
  }
  return l;
}
export const caixaDe = linhas => {
  const c = [[180, 90], [-180, -90]];
  for (const l of linhas) for (const [x, y] of l) { c[0][0] = Math.min(c[0][0], x); c[0][1] = Math.min(c[0][1], y); c[1][0] = Math.max(c[1][0], x); c[1][1] = Math.max(c[1][1], y); }
  return c;
};
export const marcar = (classe, html) => { const e = document.createElement('div'); e.className = classe; e.innerHTML = html; return e; };
// opções comuns a todos os mapas do site. No toque, o mapa só se move com dois dedos, para não prender o scroll.
export function novoMapa(el, extra = {}) {
  const ml = window.maplibregl;
  if (!ml) throw new Error('MapLibre não carregou');
  // enquanto o mapa não termina o primeiro desenho, o selo de espera (só aparece se demorar mais de meio segundo)
  const { espera = {}, ...opcoes } = extra;
  extra = opcoes;
  const toque = matchMedia('(pointer: coarse)').matches, pequeno = matchMedia('(max-width: 860px)').matches;
  const mapa = new ml.Map({
    container: el, style: ESTILO, attributionControl: false, cooperativeGestures: toque, scrollZoom: false,
    dragRotate: false, pitchWithRotate: false, touchPitch: false, minZoom: 8, maxZoom: 17, maxPitch: 60,
    locale: { 'CooperativeGesturesHandler.MobileHelpText': 'Use dois dedos para mover o mapa', 'NavigationControl.ZoomIn': 'Aproximar', 'NavigationControl.ZoomOut': 'Afastar' },
    // no celular: menos pixels por ponto e sem esmaecer os nomes (o mapa pesa menos e a rolagem fica leve)
    ...(pequeno ? { pixelRatio: Math.min(devicePixelRatio || 1, 1.5), fadeDuration: 0, cooperativeGestures: false } : {}),
    ...extra,
  });
  // no celular todo mapa começa só para olhar: o dedo rola a página por cima dele. Só o mapa do resultado do CEP liga os gestos (ver gestos)
  if (pequeno) ['dragPan', 'touchZoomRotate', 'doubleClickZoom', 'keyboard', 'boxZoom', 'scrollZoom'].forEach(h => mapa[h]?.disable());
  if (espera !== false) { const fim = aguardar(el, { texto: 'Carregando o mapa', ...espera }); mapa.once('idle', fim); mapa.once('error', fim); }
  // créditos do mapa (OpenFreeMap, OpenStreetMap): só o ⓘ aparece; o texto abre ao clicar nele.
  // O MapLibre abre o texto sozinho quando os créditos chegam; aqui ele nasce fechado.
  const creditos = new ml.AttributionControl({ compact: true });
  const compacto = creditos._updateCompact;
  if (compacto) creditos._updateCompact = () => {
    const c = creditos._container, antes = c?.classList.contains('maplibregl-compact');
    compacto();
    if (c && !antes && c.classList.contains('maplibregl-compact')) c.classList.remove('maplibregl-compact-show');
  };
  mapa.addControl(creditos, 'bottom-right');
  if (!toque) mapa.addControl(new ml.NavigationControl({ showCompass: false }), 'bottom-right');
  mapa.touchZoomRotate.disableRotation();
  // a rodinha sozinha rola a página (o mapa fica atrás do texto); com Ctrl ou ⌘ apertado, ou com a pinça do touchpad, ela aproxima só o mapa.
  // No início o mapa ocupa a tela toda, então a pinça vale em qualquer ponto da cena (também sobre o texto).
  const regiao = el.closest('.cena') || mapa.getContainer();
  const aproximar = e => {
    if (!(e.target instanceof Node) || !regiao.contains(e.target)) return;   // fora do mapa, a página se comporta como sempre
    const quer = e.ctrlKey || e.metaKey;
    if (quer && !mapa.scrollZoom.isEnabled()) mapa.scrollZoom.enable();
    else if (!quer && mapa.scrollZoom.isEnabled()) mapa.scrollZoom.disable();
    if (!e.ctrlKey) return;
    e.preventDefault();   // sem isto o navegador amplia a página inteira com a pinça
    if (!mapa.getContainer().contains(e.target)) {   // pinça sobre o texto: entrega o gesto ao mapa
      e.stopPropagation();
      mapa.getCanvas().dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX: e.deltaX, deltaY: e.deltaY, deltaMode: e.deltaMode, ctrlKey: true, clientX: e.clientX, clientY: e.clientY }));
    }
  };
  addEventListener('wheel', aproximar, { capture: true, passive: false });
  // Safari não manda a pinça como rolagem com Ctrl, e sim como "gesto": aproxima o mapa direto
  if ('GestureEvent' in window) {
    const caixa = mapa.getContainer();
    let z0 = 0;
    regiao.addEventListener('gesturestart', e => { e.preventDefault(); z0 = mapa.getZoom(); });
    regiao.addEventListener('gesturechange', e => {
      e.preventDefault();
      const r = caixa.getBoundingClientRect();
      mapa.zoomTo(z0 + Math.log2(e.scale), { duration: 0, around: mapa.unproject([e.clientX - r.left, e.clientY - r.top]) });
    });
    regiao.addEventListener('gestureend', e => e.preventDefault());
  }
  return mapa;
}
// ruas e trilhos só aparecem de perto (a partir do zoom 10,4, inteiros em 11,6), quando os distritos coloridos já não cobrem a cidade
export function ruasSoDePerto(mapa) {
  mapa.getStyle().layers.filter(l => l.type === 'line' && l['source-layer'] === 'transportation').forEach(l => {
    const base = mapa.getPaintProperty(l.id, 'line-opacity') ?? 1;
    mapa.setPaintProperty(l.id, 'line-opacity', ['interpolate', ['linear'], ['zoom'], 10.4, 0, 11.6, base]);
  });
}
// uma rota que se desenha: fonte + três camadas (brilho, linha, ponto de luz)
export function camadasDeRota(mapa, id) {
  mapa.addSource(id, { type: 'geojson', lineMetrics: true, data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[0, 0], [0, 0.001]] } } });
  const fio = { 'line-cap': 'round', 'line-join': 'round' };
  mapa.addLayer({ id: id + '-brilho', type: 'line', source: id, layout: fio, paint: { 'line-width': 16, 'line-blur': 12, 'line-opacity': 0, 'line-gradient': NADA } });
  mapa.addLayer({ id, type: 'line', source: id, layout: fio, paint: { 'line-width': 2.6, 'line-opacity': 0.92, 'line-gradient': NADA } });
  mapa.addLayer({ id: id + '-pulso', type: 'line', source: id, layout: fio, paint: { 'line-width': 3, 'line-gradient': NADA } });
}
export const tracar = (mapa, id, linha) => mapa.getSource(id).setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: linha || [[0, 0], [0, 0.001]] } });
// parada em 2 (depois do fim) quando é a rota inteira: com 0.9999 o último pedacinho da textura do degradê ficava vazio
// e a linha parecia não chegar no ponto da loja (08/12/2026)
export const degrade = (mapa, id, cor, ate) => mapa.setPaintProperty(id, 'line-gradient', ate <= 0 ? NADA : ['step', ['line-progress'], cor, ate >= 1 ? 2 : ate, NADA]);
export function acender(mapa, id, cor = LARANJA) {
  degrade(mapa, id, cor, 1);
  mapa.setPaintProperty(id, 'line-opacity', 1); mapa.setPaintProperty(id, 'line-width', 5);
  mapa.setPaintProperty(id + '-brilho', 'line-gradient', ['step', ['line-progress'], cor, 2, NADA]);
  mapa.setPaintProperty(id + '-brilho', 'line-opacity', 0.55);
  mapa.moveLayer(id + '-brilho'); mapa.moveLayer(id); mapa.moveLayer(id + '-pulso');
}
export function apagar(mapa, id) {
  degrade(mapa, id, CLARO, 0);
  mapa.setPaintProperty(id, 'line-opacity', 0.92); mapa.setPaintProperty(id, 'line-width', 2.6);
  mapa.setPaintProperty(id + '-brilho', 'line-opacity', 0); mapa.setPaintProperty(id + '-brilho', 'line-gradient', NADA);
  mapa.setPaintProperty(id + '-pulso', 'line-gradient', NADA);
}
// ponto de luz que corre pela rota, sem parar (na versão leve, ?leve, passa duas vezes e para: a cada quadro o mapa inteiro é
// desenhado de novo)
export function correrLuz(mapa, id, vezes = -1) {
  const h = { v: -0.1 };
  return gsap.to(h, { v: 1.15, duration: 2.8, ease: 'none', repeat: vezes, repeatDelay: 0.35, onUpdate() {
    mapa.setPaintProperty(id + '-pulso', 'line-gradient', h.v < 0.1 || h.v > 0.985 ? NADA
      : ['interpolate', ['linear'], ['line-progress'], h.v - 0.09, NADA, h.v - 0.004, '#FFF3E6', h.v, '#FFFFFF', Math.min(0.9999, h.v + 0.012), NADA]);
  } });
}

export function criarMapa(el, geo, rotas, valores, { calmo = false, foto = null } = {}) {
  const ml = window.maplibregl;
  const celular = () => el.clientWidth < 860;
  const cid = geo.cidade, cidade = [[cid.oeste, cid.sul], [cid.leste, cid.norte]];
  const redes = valores.redes;                       // [{id, nome}]
  const est = { prep: false, cena: 0, sel: -1, hover: -1, hoverNome: null, selNome: null, lugarMudou: false, dentro: false, foco: -1, fase: 'geral', ativo: true, pronto: false, destaque: -1 };
  let aoMudar = () => {}, aoPassar = () => {}, aoPronto = () => {};
  let tl = null, luz = null;

  // espaço da tela que o texto ocupa: o mapa enquadra o que sobra
  let venc = [0];   // as mais baratas de cada grupo na busca atual (ver entrar); declarada aqui porque margem() já usa
  function margem() {
    const w = el.clientWidth, h = el.clientHeight;
    if (celular() && est.dentro && est.cena === 0) return { top: venc.length > 1 ? 64 : 20, bottom: Math.round(h * 0.62), left: 24, right: 24 };   // com duas etiquetas, a de cima não pode sair da faixa   // a faixa de mapa acima da lista
    if (celular()) return { top: 96, bottom: Math.round(h * (est.cena === 0 ? 0.68 : 0.56)), left: 36, right: 78 };
    return { top: 120, bottom: 80, left: Math.round(w * (est.cena === 0 ? 0.47 : 0.43)), right: venc.length > 1 && est.fase === 'veredito' ? 160 : 70 };   // com duas etiquetas laranja, mais folga para a da direita caber
  }

  // Celular: o mapa ao vivo pesava demais com a rolagem e, no iPhone, segurava o dedo. Lá a abertura mostra uma foto fixa do mapa
  // (assets/mapa/celular-cidade.jpg, pelo CSS, com a cidade no meio) e o mapa ao vivo aparece só no resultado do CEP.
  // A foto não é mais trocada por uma tirada na hora: a troca fazia a cidade pular de lugar ao abrir o site (26/11/2026).
  // Os capítulos, no celular, não têm mapa (pedido em 25/11/2026: a rolagem tem de ser lisa).
  const FOTO = celular() && !calmo;
  let fotoPronta = false, cenaFoto = 0, caixaFotos = null;
  if (FOTO) {
    caixaFotos = el.parentElement.querySelector('.mapa-fotos');
    if (!caixaFotos) { caixaFotos = document.createElement('div'); caixaFotos.className = 'mapa-fotos'; caixaFotos.setAttribute('aria-hidden', 'true'); el.after(caixaFotos); }
  }
  const mapa = novoMapa(el, { bounds: cidade, fitBoundsOptions: { padding: margem() }, bearing: CAMERA[0][0], pitch: CAMERA[0][1], espera: FOTO ? false : { classe: 'a-direita' } });
  if (FOTO) el.classList.add('so-foto');
  // celular: o mapa ao vivo nasce igual à foto da cidade (ver naTela em main.js), para poder ficar embaixo dela sem se notar
  const cidadeNaFoto = () => foto((cid.oeste + cid.leste) / 2, (cid.sul + cid.norte) / 2);
  if (FOTO && foto) comoAFoto(cidadeNaFoto());

  // dados de cada ponto: rota e loja por rede, na ordem das redes do site
  const montarD = (r, p) => {
    const linhas = redes.map(rd => (r.redes[rd.id] ? ligar(abrir(r.redes[rd.id].linha), [p.lon, p.lat], rotas.lojas[r.redes[rd.id].loja]) : null));
    return {
      linhas, base: linhas.slice(),
      // outro caminho até a loja, por outras ruas, para quando ela e a outra rede (a chave) são as duas mais baratas
      desvios: redes.map(rd => r.redes[rd.id]?.desvios || {}),
      lojas: redes.map(rd => (r.redes[rd.id] ? rotas.lojas[r.redes[rd.id].loja] : null)),
      km: redes.map(rd => r.redes[rd.id]?.km ?? Infinity),
    };
  };
  const porPonto = geo.pontos.map(p => montarD((rotas.pontos || []).find(q => q.id === p.id) || { redes: {} }, p));
  // O lugar da pessoa (pedido em 15/12/2026: quem é do Itaim Bibi vê o Itaim Bibi, não o Planalto Paulista): o
  // distrito dela, com as rotas saindo dele (assets/rotas-distritos/, de tools/buscar_lojas_e_rotas.py distritos). Os preços
  // continuam os do ponto de coleta (lugar.ponto). Sem lugar, tudo sai do ponto de coleta, como antes.
  let lugar = null;
  const doLugar = i => lugar && lugar.ponto === i;
  const origemDe = i => (doLugar(i) ? lugar : geo.pontos[i]);
  const dadosDe = i => (doLugar(i) ? lugar.D : porPonto[i]);
  const nomeDe = i => (doLugar(i) ? lugar.nome : geo.pontos[i].bairro.split(' (')[0]);

  // marcas em HTML: a origem e uma por loja
  const origem = new ml.Marker({ element: marcar('marca-origem', '<i></i><b></b>'), anchor: 'center' });
  const marcas = redes.map(rd => new ml.Marker({ element: marcar('marca-loja', `<span><b>${rd.nome}</b><i></i></span>`), anchor: 'bottom', offset: [0, -6] }));

  // Etiquetas das lojas (pedidos em 06 e 07/12/2026). O lugar de cada etiqueta é decidido uma vez, quando elas
  // aparecem, e não muda mais: quando uma some, as outras ficam onde estão. Só aparecem as que cabem sem cobrir outra
  // (quantas couberem): a mais barata sempre, depois as mais baratas. O ponto da loja não sai do
  // lugar (o CSS desloca a caixa com --dx/--dy e devolve o ponto).
  const caixa = (l, t, w, h, folga = 3) => ({ l: l - folga, t: t - folga, r: l + w + folga, b: t + h + folga });
  const bate = (a, o) => a.l < o.r && a.r > o.l && a.t < o.b && a.b > o.t;
  const sobra = (c, o) => Math.max(0, Math.min(c.r, o.r) - Math.max(c.l, o.l)) * Math.max(0, Math.min(c.b, o.b) - Math.max(c.t, o.t));
  const pontoDe = e => { const r = e.getBoundingClientRect(); return caixa(r.left + r.width / 2 - 6, r.bottom + 3, 12, 12, 0); };   // ver .marca-loja > span::after
  function daOrigem() {
    const oe = origem.getElement(), o = [];
    if (oe.isConnected) oe.querySelectorAll('i,b').forEach(x => { const r = x.getBoundingClientRect(); o.push({ ...caixa(r.left, r.top, r.width, r.height), peso: 40 }); });   // cobrir o bairro custa bem mais que cobrir um pedaço de rota
    return o;
  }
  // onde uma etiqueta pode ficar: no celular, com o resultado do CEP, só a faixa de mapa acima do card (embaixo dele ninguém vê)
  function areaEtiquetas() {
    const q = el.getBoundingClientRect();
    if (!celular() || !est.dentro) return q;
    return { left: q.left, right: q.right, top: q.top, bottom: q.bottom - margem().bottom - 20 };
  }
  // a rota das lojas dadas, na tela, em pedacinhos: a etiqueta não deve cobrir o caminho (pedido, 10/12/2026)
  function daRotas(ks) {
    const q = el.getBoundingClientRect(), o = [];
    ks.forEach(k => {
      const l = dadosDe(est.foco)?.linhas[k];
      if (!l) return;
      let ant = null;
      l.forEach(c => {
        const p = mapa.project(c);
        if (ant) { const n = Math.ceil(Math.hypot(p.x - ant.x, p.y - ant.y) / 10); for (let j = 1; j < n; j++) o.push(caixa(q.left + ant.x + (p.x - ant.x) * j / n - 4, q.top + ant.y + (p.y - ant.y) * j / n - 4, 8, 8, 0)); }
        o.push(caixa(q.left + p.x - 4, q.top + p.y - 4, 8, 8, 0)); ant = p;
      });
    });
    return o;
  }
  // Um lugar livre para a etiqueta, sempre encostada no ponto da loja (até 16 px dele; sem fio, o autor achou o traço sem
  // sentido em 11/12/2026). Testa todas as posições em volta do ponto, de 6 em 6 px (antes eram 13 lugares fixos, e muita
  // etiqueta ficava de fora ou cobria o caminho; pedido em 11/12/2026). Entre as livres, a preferida é em cima do
  // ponto, centrada. Sem lugar livre: null, ou (forcar) a que cobre menos.
  function lugarPara(e, ocupado, forcar = false) {
    const r = e.getBoundingClientRect(), w = r.width, h = r.height, q = areaEtiquetas();
    const dentro = c => c.l >= q.left + 2 && c.r <= q.right - 2 && c.t >= q.top + 2 && c.b <= q.bottom - 2;
    const pt = pontoDe(e), px = (pt.l + pt.r) / 2, py = (pt.t + pt.b) / 2;
    let melhor = null;
    for (let dy = -7; dy <= h + 25; dy += 6) for (let dx = -(w / 2 + 16); dx <= w / 2 + 16; dx += 6) {
      const c = caixa(r.left + dx, r.top + dy, w, h);
      if (!dentro(c)) continue;
      const bx = Math.max(c.l, Math.min(px, c.r)), by = Math.max(c.t, Math.min(py, c.b));
      if (Math.hypot(bx - px, by - py) > 16) continue;
      const custo = ocupado.reduce((t, o) => t + sobra(c, o) * (o.peso || 1), 0);
      const nota = custo + Math.abs(dx) * 0.01 + Math.abs(dy + 7) * 0.03;   // quase nada: só desempata a favor de "em cima"
      if (!melhor || nota < melhor.nota) melhor = { dx, dy, c, custo, nota };
    }
    if (melhor && !melhor.custo) return melhor;
    return forcar ? melhor || { dx: 0, dy: 0, c: caixa(r.left, r.top, w, h) } : null;
  }

  const caixaDaEtiqueta = e => e.querySelector(':scope > span');   // a etiqueta (o brilho da chegada também entra no marcador)
  const por = (e, l) => { const s = caixaDaEtiqueta(e); s.style.setProperty('--dx', l.dx + 'px'); s.style.setProperty('--dy', l.dy + 'px'); };
  // lojas: da mais barata à mais cara. Devolve as que vão aparecer.
  function escolherEtiquetas(lojas) {
    const pontoDaLoja = new Map(lojas.map(k => [k, pontoDe(marcas[k].getElement())]));
    // as duas mais baratas primeiro; depois, as lojas mais isoladas antes das que estão num grupo de pontos (assim cabem mais
    // etiquetas: num grupo apertado, uma etiqueta acaba cobrindo os pontos vizinhos). Pedido do autor em 11/12/2026: mais mercados.
    const vizinhos = k => { const a = pontoDaLoja.get(k); return lojas.filter(j => j !== k && Math.hypot(pontoDaLoja.get(j).l - a.l, pontoDaLoja.get(j).t - a.t) < 70).length; };
    const outras = lojas.filter(k => !ganha(k)).map((k, n) => [k, vizinhos(k), n]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]);
    const rotulos = daOrigem(), pontos = [], mostrar = [], fila = [...lojas.filter(ganha), ...outras];
    fila.forEach((k, n) => {
      const e = marcas[k].getElement(), pt = pontoDaLoja.get(k);
      if (!ganha(k) && rotulos.some(o => bate(pt, o))) return;   // o ponto dela ficaria embaixo de outra etiqueta
      // primeiro tenta um lugar que também deixe livres os pontos das lojas que ainda vão receber etiqueta
      const depois = fila.slice(n + 1).map(j => pontoDaLoja.get(j));
      const l = lugarPara(e, rotulos.concat(pontos, depois, pt)) || lugarPara(e, rotulos.concat(pontos, pt), ganha(k));
      if (!l) return;
      por(e, l); rotulos.push(l.c); pontos.push(pt); mostrar.push(k);
    });
    return mostrar;
  }
  // depois do veredito: as etiquetas laranja são maiores e a câmera mudou; só elas procuram lugar de novo, uma vez
  function ajustarVencedora() {
    if (est.fase !== 'veredito') return;
    const ocupado = daOrigem().concat(daRotas(venc).map(o => ({ ...o, peso: 6 })));   // cobrir o caminho das duas pesa mais que cobrir o mapa
    venc.forEach(k => {
      const e = marcas[k].getElement();
      if (!e.isConnected) return;
      const s = caixaDaEtiqueta(e); s.style.removeProperty('--dx'); s.style.removeProperty('--dy');
      const l = lugarPara(e, ocupado.concat(pontoDe(e)), true);
      por(e, l); ocupado.push(l.c, pontoDe(e));
    });
  }
  const desarrumar = () => marcas.forEach(m => { const e = m.getElement(), s = caixaDaEtiqueta(e); s.style.removeProperty('--dx'); s.style.removeProperty('--dy'); });
  // melhor: a mais barata dos supermercados (a do total grande da página); venc: a mais barata de cada grupo (supermercado e atacarejo)
  let ordem = redes.map((_, k) => k), melhor = 0;
  const ganha = k => venc.includes(k);
  const corDe = k => (valores.tipo?.(k) === 'atacarejo' ? AZUL : LARANJA);   // atacarejo em azul, supermercado em laranja

  function corDistritos() {
    if (est.cena === 3) return ['interpolate', ['linear'], ['get', 'v'], 0, '#F1ECE6', 0.5, '#F7B27A', 1, LARANJA];
    // um distrito por vez (pedido em 15/12/2026): o escolhido e o que está sob o ponteiro, cada um com o seu nome
    const sel = est.selNome ? ['==', ['get', 'nome'], est.selNome] : ['==', ['get', 'ponto'], est.sel];
    return ['case', sel, '#F7A464', ['==', ['get', 'nome'], est.hoverNome ?? ''], '#D6D6D0', '#E6E6E1'];
  }

  mapa.on('load', () => {
    const antes = mapa.getStyle().layers.find(l => l.type === 'symbol')?.id;
    ruasSoDePerto(mapa);   // as ruas brancas não ficam por cima da cor dos distritos
    mapa.setLight({ anchor: 'viewport', color: '#ffffff', intensity: 0.5, position: [1.3, 215, 28] });
    geo.distritos.features.forEach(f => { f.properties.v = valores.var[f.properties.ponto]; });
    mapa.addSource('distritos', { type: 'geojson', data: geo.distritos });
    mapa.addLayer({ id: 'distritos', type: 'fill-extrusion', source: 'distritos', paint: {
      'fill-extrusion-color': corDistritos(), 'fill-extrusion-height': 1500, 'fill-extrusion-base': 0, 'fill-extrusion-opacity': OPACO,
      'fill-extrusion-color-transition': { duration: 350 }, 'fill-extrusion-opacity-transition': { duration: 900 },
    } }, antes);
    mapa.addSource('lojas', { type: 'geojson', data: { type: 'FeatureCollection', features: (valores.lojas || rotas.lojas).map(l => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [l.lon, l.lat] } })) } });
    mapa.addLayer({ id: 'lojas', type: 'circle', source: 'lojas', minzoom: 11.6, paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 11.6, 1.5, 15, 3.5], 'circle-color': '#9A9AA2', 'circle-opacity': ['interpolate', ['linear'], ['zoom'], 11.6, 0, 12.6, 0.8],
    } });
    redes.forEach((_, k) => camadasDeRota(mapa, 'rota' + k));
    mapa.addSource('pontos', { type: 'geojson', data: { type: 'FeatureCollection', features: geo.pontos.map((p, i) => ({ type: 'Feature', id: i, properties: { i }, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } })) } });
    mapa.addLayer({ id: 'pontos-halo', type: 'circle', source: 'pontos', maxzoom: 12, paint: { 'circle-radius': 9, 'circle-color': LARANJA, 'circle-opacity': 0, 'circle-opacity-transition': { duration: 500 }, 'circle-blur': 0.6 } });
    // o raio de cada ponto vem do estado dele (feature-state "r"): 0 = escondido; os pontos nascem um a um (ver mostrarPontos)
    mapa.addLayer({ id: 'pontos', type: 'circle', source: 'pontos', maxzoom: 12, paint: {
      'circle-radius': ['coalesce', ['feature-state', 'r'], 0], 'circle-color': LARANJA, 'circle-stroke-color': '#FFFFFF',
      'circle-stroke-width': ['case', ['>', ['coalesce', ['feature-state', 'r'], 0], 0.05], 1.5, 0],
      'circle-radius-transition': { duration: 0 }, 'circle-opacity-transition': { duration: 0 },
      'circle-opacity': ['coalesce', ['feature-state', 'o'], 0], 'circle-stroke-opacity': ['coalesce', ['feature-state', 'o'], 0],
    } });
    est.pronto = true;
    // com "reduzir movimento" no celular não há fotos (FOTO falso): a foto da cidade que já vem no HTML ficava por cima do
    // mapa ao vivo para sempre, e o resultado do CEP parecia a cidade inteira vista de longe. Com o mapa pronto, ela sai.
    if (!FOTO) el.parentElement.querySelector('.mapa-fotos')?.classList.add('fora');
    if (FOTO && est.sel >= 0) entrarDaFoto();   // um CEP chegou antes do mapa: agora ele voa até o bairro
    else {
      if (FOTO && est.prep) el.classList.remove('so-foto');   // a pessoa está no campo do CEP: desenha embaixo da foto
      aplicar(true);
    }
    aoPronto();
    if (FOTO) fotografar();
  });

  // ---------- fotos do mapa (celular)
  const ociosa = () => new Promise(r => { let feito = false; const fim = () => { if (!feito) { feito = true; r(); } }; mapa.once('idle', fim); setTimeout(fim, 7000); });
  function mostrarFoto(c) {
    cenaFoto = c;
    if (!caixaFotos) return;
    caixaFotos.querySelectorAll('.mapa-foto').forEach(f => f.classList.toggle('on', f.dataset.cena === '0'));
  }
  // depois do primeiro desenho, o mapa ao vivo sai da página (fica só a foto) até alguém pôr um CEP
  async function fotografar() {
    await ociosa();
    if (est.sel < 0 && !est.prep) { el.classList.add('so-foto', 'guardado'); mostrarFoto(cenaFoto); }
  }
  // no resultado do CEP o mapa ao vivo aparece; fora dele, as fotos
  // Fora do resultado o mapa ao vivo sai da página de vez (display:none): no iPhone, a área dele segurava a rolagem
  // mesmo invisível e sem receber toque, porque ele escuta o dedo para arrastar.
  function aoVivo(v) {
    if (!caixaFotos) return;
    el.classList.toggle('so-foto', !v);
    el.classList.toggle('guardado', !v);
    caixaFotos.classList.toggle('fora', v);
    if (v) mapa.resize();
  }

  // Celular (pedido em 11/12/2026: "tente deixar a animação pelo menos igual ao computador"). O mapa ao vivo fica
  // embaixo da foto da cidade, com a câmera igual à da foto: o mesmo ponto no mesmo lugar da tela e no mesmo tamanho (mede
  // quantos pixels tem 0,01 grau ali e acerta o zoom). Ao apertar "Ver meu bairro", a foto some (os dois mostram a mesma coisa)
  // e o próprio mapa voa até o bairro, como no computador.
  function comoAFoto(v) {
    const c = [v.lon, v.lat], c2 = [v.lon + 0.01, v.lat];
    let z = 9;
    for (let k = 0; k < 4; k++) {
      mapa.jumpTo({ center: c, zoom: z, bearing: CAMERA[0][0], pitch: CAMERA[0][1] });
      const a = mapa.project(c);
      mapa.panBy([a.x - v.x, a.y - v.y], { duration: 0 });
      const b = mapa.project(c), d = mapa.project(c2);
      z += Math.log2(v.esc / Math.hypot(d.x - b.x, d.y - b.y));
    }
  }
  // O trabalho pesado de entrar no bairro (rotas, etiquetas, as ruas do enquadramento final) é feito embaixo da foto, com a
  // fila de animações do bairro parada; a câmera volta para a da foto, a foto some e o voo começa já com tudo pronto.
  let entrando = 0;
  async function entrarDaFoto() {
    const vez = ++entrando, segue = () => vez === entrando && est.sel >= 0 && est.dentro;
    const ocioso = (max = 1200) => new Promise(r => { if (mapa.areTilesLoaded() && !mapa.isMoving()) return r(); mapa.once('idle', r); setTimeout(r, max); });
    const frio = el.classList.contains('guardado');
    el.classList.remove('so-foto', 'guardado');
    if (frio) mapa.resize();
    aplicar(true);
    tl?.pause();
    mapa.stop(); reenquadrar?.({ dur: 0 });
    await ocioso();
    if (!segue()) return;
    comoAFoto(cidadeNaFoto());
    await ocioso(600);
    if (!segue()) return;
    caixaFotos.classList.add('rapida');
    aoVivo(true);
    reenquadrar?.({ dur: 2600, easing: t => (1 - Math.cos(Math.PI * t)) / 2 });   // o mesmo tempo do voo do computador; acelera e freia devagar
    tl?.play();
    setTimeout(() => caixaFotos.classList.remove('rapida'), 320);
  }

  const parar = () => { tl?.kill(); luz?.kill(); tl = luz = null; };

  // primeiro enquadramento do bairro: as rotas de tamanho normal e a mais barata. Loja muito longe sai da tela.
  // a disputa mostra todas as lojas com rota (pedido em 10/12/2026: mais mercados no começo, depois sobram as duas)
  function linhasDoBairro(i, tem) {
    const D = dadosDe(i), P = origemDe(i);
    return D.linhas.filter((l, k) => l && tem(k)).concat([[[P.lon, P.lat]]]);
  }

  // Celular, no veredito (pedido em 11/12/2026: a etiqueta do Carrefour cobria metade do caminho dele e um pouco do
  // azul): entre os giros que mostram o caminho grande e alguns zooms um pouco mais abertos, escolhe o enquadramento em que
  // as etiquetas das duas mais baratas cabem encostadas no ponto da loja sem cobrir os caminhos nem o nome do bairro.
  // A conta é feita no papel (o mapa ainda não se mexeu): onde cada ponto e cada pedaço de caminho cairia na tela.
  function comEspaco(todas, melhor, { pad, W, H, h, po, pts, nome, etiquetas }) {
    const ml = window.maplibregl, D = dadosDe(est.foco), cima = 4, baixo = h - margem().bottom - 22, esq = 4, dir = el.clientWidth - 4;
    const lojas = etiquetas.map(k => { const s = caixaDaEtiqueta(marcas[k].getElement()); return { p: ml.MercatorCoordinate.fromLngLat([D.lojas[k].lon, D.lojas[k].lat]), w: (s.offsetWidth || 140) + 8, h: (s.offsetHeight || 30) + 8 }; });
    const linhas = etiquetas.map(k => D.linhas[k]).filter(Boolean).map(l => l.map(c => ml.MercatorCoordinate.fromLngLat(c)));
    const cands = todas.slice().sort((a, b) => b.nota - a.nota).slice(0, 12);
    let fim = null;
    for (const c of cands) for (const dz of [0, 0.3, 0.6, 0.9]) {
      const e = 512 * 2 ** (c.z - dz);
      const tela = q => [pad.left + W / 2 + (q.x * c.co + q.y * c.si - c.cx) * e, pad.top + H / 2 + (-q.x * c.si + q.y * c.co - c.cy) * e];
      // pedaços do caminho a cada ~6 px
      const amostras = [];
      linhas.forEach(l => { let ant = null; l.forEach(q => { const p = tela(q); if (ant) { const n = Math.ceil(Math.hypot(p[0] - ant[0], p[1] - ant[1]) / 6); for (let j = 0; j < n; j++) amostras.push([ant[0] + (p[0] - ant[0]) * j / n, ant[1] + (p[1] - ant[1]) * j / n]); } ant = p; }); });
      const [ox, oy] = tela(po), bairro = { l: ox - 12, t: oy - 15, r: ox + nome, b: oy + 15 };
      const postas = [bairro];
      let custo = 0;
      for (const L of lojas) {
        const [px, py] = tela(L.p), perto = amostras.filter(([x, y]) => Math.abs(x - px) < L.w + 24 && Math.abs(y - py) < L.h + 24);
        let menor = Infinity, caixaMenor = null;
        for (let t = py - L.h - 16; t <= py + 16; t += 6) for (let l = px - L.w - 16; l <= px + 16; l += 6) {
          const b = { l, t, r: l + L.w, b: t + L.h };
          if (b.l < esq || b.r > dir || b.t < cima || b.b > baixo) continue;
          const nx = Math.max(b.l, Math.min(px, b.r)), ny = Math.max(b.t, Math.min(py, b.b)), d = Math.hypot(nx - px, ny - py);
          if (d > 16 || d < 6) continue;   // encostada no ponto, sem cobrir o ponto
          let k = perto.reduce((n, [x, y]) => n + (x > b.l && x < b.r && y > b.t && y < b.b ? 1 : 0), 0) * 60;
          postas.forEach((o, n) => { k += sobra(b, o) * (n ? 3 : 8); });
          if (k < menor) { menor = k; caixaMenor = b; }
          if (!k) break;
        }
        custo += caixaMenor ? menor : 1e6;
        if (caixaMenor) postas.push(caixaMenor);
      }
      const nota = custo + dz * 220 + (melhor.nota - c.nota) * 600;   // abrir o zoom ou girar menos o caminho também custa
      if (!fim || nota < fim.nota) fim = { ...c, z: c.z - dz, nota };
    }
    return fim;
  }

  // Celular, na disputa (pedido em 11/12/2026: mais mercados na disputa): entre os giros e alguns zooms um pouco mais
  // abertos, escolhe o enquadramento em que mais lojas ganham etiqueta (cada etiqueta encostada no ponto dela, sem cobrir
  // outra etiqueta, outro ponto nem o nome do bairro). O tamanho de cada etiqueta é estimado pelo nome da rede.
  function maisEtiquetas(todas, melhor, { pad, W, H, h, po, nome, disputa }) {
    const ml = window.maplibregl, D = dadosDe(est.foco), cima = 4, baixo = h - margem().bottom - 22, esq = 4, dir = el.clientWidth - 4;
    const lojas = disputa.map(k => ({ p: ml.MercatorCoordinate.fromLngLat([D.lojas[k].lon, D.lojas[k].lat]), w: Math.max(redes[k].nome.length * 6.3, 64) + 20, h: 34 }));
    let fim = null;
    for (const c of todas) for (const dz of [0, 0.25, 0.5]) {
      const e = 512 * 2 ** (c.z - dz);
      const tela = q => [pad.left + W / 2 + (q.x * c.co + q.y * c.si - c.cx) * e, pad.top + H / 2 + (-q.x * c.si + q.y * c.co - c.cy) * e];
      const [ox, oy] = tela(po), postas = [{ l: ox - 12, t: oy - 15, r: ox + nome, b: oy + 15 }];
      const ps = lojas.map(L => tela(L.p)), pontos = ps.map(([x, y]) => ({ l: x - 7, t: y - 7, r: x + 7, b: y + 7 }));
      let n = 0;
      lojas.forEach((L, j) => {
        const [px, py] = ps[j];
        if (postas.some(o => bate(pontos[j], o))) return;
        for (let t = py - L.h - 16; t <= py + 16; t += 6) for (let l = px - L.w - 16; l <= px + 16; l += 6) {
          const b = { l, t, r: l + L.w, b: t + L.h };
          if (b.l < esq || b.r > dir || b.t < cima || b.b > baixo) continue;
          const nx = Math.max(b.l, Math.min(px, b.r)), ny = Math.max(b.t, Math.min(py, b.b)), d = Math.hypot(nx - px, ny - py);
          if (d > 16 || d < 6 || postas.some(o => bate(b, o)) || pontos.some((o, m) => m !== j && bate(b, o))) continue;
          postas.push(b); n++; return;
        }
      });
      const nota = n * 100 - dz * 40 - (melhor.nota - c.nota) * 120;   // uma etiqueta a mais vale mais que girar ou abrir um pouco
      if (!fim || nota > fim.nota) fim = { ...c, z: c.z - dz, nota };
    }
    return fim;
  }

  // Celular: enquadra os pontos na faixa de mapa acima do card, sem espelhar em volta do bairro. Com girar, procura o giro
  // do mapa em que o caminho fica maior na tela (a faixa é mais larga que alta: um caminho norte-sul fica deitado).
  // O nome do bairro (à direita do ponto laranja) também tem de caber.
  function enquadrarCelular(linhas, { girar = false, dur = 900, maxZoom = 15.2, easing, etiquetas = null, disputa = null } = {}) {
    const ml = window.maplibregl, w = el.clientWidth, h = el.clientHeight, m = margem();
    const pad = { top: Math.max(m.top, 52), bottom: m.bottom + 40, left: 34, right: 34 };   // embaixo, longe do degradê sobre o card
    const W = w - pad.left - pad.right, H = h - pad.top - pad.bottom;
    const P = origemDe(est.foco), po = ml.MercatorCoordinate.fromLngLat([P.lon, P.lat]);
    const nome = (origem.getElement().querySelector('b')?.offsetWidth || 110) + 16;   // do ponto até o fim do nome
    const pts = linhas.flat().map(c => ml.MercatorCoordinate.fromLngLat(c));
    let melhor = null;
    const todas = [];
    for (let a = girar ? -90 : 0; a <= (girar ? 90 : 0); a += 5) {
      const r = a * Math.PI / 180, co = Math.cos(r), si = Math.sin(r);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      pts.forEach(p => { const x = p.x * co + p.y * si, y = -p.x * si + p.y * co; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
      const xo = po.x * co + po.y * si;
      // escala (pixels por unidade do mapa): tudo cabe na largura e na altura, e o nome do bairro cabe à direita do ponto
      let e = Math.min(W / Math.max(1e-9, x1 - x0), H / Math.max(1e-9, y1 - y0), (W - nome) / Math.max(1e-9, xo - x0));
      e = Math.min(e, 512 * 2 ** maxZoom);
      const fimX = Math.max(x1, xo + nome / e);
      const z = Math.log2(e / 512), nota = z - Math.abs(a) / 90 * 0.3;   // só gira quando o caminho fica bem maior
      const cand = { nota, z, a, cx: (x0 + fimX) / 2, cy: (y0 + y1) / 2, co, si };
      todas.push(cand);
      if (!melhor || nota > melhor.nota) melhor = cand;
    }
    if (etiquetas?.length) melhor = comEspaco(todas, melhor, { pad, W, H, h, po, pts, nome, etiquetas }) || melhor;
    if (disputa?.length) melhor = maisEtiquetas(todas, melhor, { pad, W, H, h, po, nome, disputa }) || melhor;
    const { z, a, cx, cy, co, si } = melhor;
    const centro = new ml.MercatorCoordinate(cx * co - cy * si, cx * si + cy * co).toLngLat();
    mapa.easeTo({ center: centro, zoom: z, bearing: a, pitch: 0, offset: [(pad.left - pad.right) / 2, (pad.top - pad.bottom) / 2], duration: dur, essential: true, ...(easing && { easing }) });
  }

  // entra no bairro: câmera, depois uma rota por vez, da mais cara à mais barata, e o veredito
  let mostrar = [];   // lojas com etiqueta nesta busca
  let reenquadrar = null;   // celular: a câmera do bairro (entrarDaFoto usa de novo)
  function entrar(i) {
    const P = origemDe(i), D = dadosDe(i);
    const tem = k => D.linhas[k] && valores.preco(i, k) != null;   // rede sem preço neste ponto fica fora do mapa
    parar();
    fecharRotulo();
    ordem = valores.ordem(i).slice().reverse();          // do mais caro ao mais barato
    // Quando as duas mais baratas iriam pelas mesmas ruas, uma delas vai por outras (pedido em 11/12/2026; os desvios
    // vêm de tools/buscar_lojas_e_rotas.py desvios)
    D.linhas = D.base.slice();
    const vs = (valores.vencedoras?.(i) ?? []).filter(k => D.linhas[k]);
    vs.forEach(k => vs.forEach(j => { const d = j !== k && D.desvios[k][redes[j].id]; if (d) D.linhas[k] = ligar(abrir(d.linha), [P.lon, P.lat], D.lojas[k]); }));
    venc = (valores.vencedoras?.(i) ?? []).filter(k => tem(k));
    if (!venc.length) venc = [ordem.filter(tem).at(-1) ?? ordem.at(-1)];
    melhor = venc[0];
    est.destaque = -1;
    mapa.setPaintProperty('distritos', 'fill-extrusion-opacity', 0);
    redes.forEach((_, k) => {
      tracar(mapa, 'rota' + k, tem(k) ? D.linhas[k] : null);
      apagar(mapa, 'rota' + k);
      const m = marcas[k], e = m.getElement();
      e.classList.remove('on', 'melhor', 'resto', 'ativo', 'disputa', 'eliminada', 'chegou', 'azul');
      e.classList.toggle('por-cima', ganha(k));   // as mais baratas nunca ficam escondidas atrás de outra etiqueta
      if (tem(k)) { m.setLngLat([D.lojas[k].lon, D.lojas[k].lat]).addTo(mapa); e.querySelector('i').textContent = valores.preco(i, k); } else m.remove();
    });
    origem.setLngLat([P.lon, P.lat]).addTo(mapa);
    origem.getElement().querySelector('b').textContent = nomeDe(i);
    origem.getElement().classList.remove('on');
    const naDisputa = ordem.filter(tem).reverse().sort((a, b) => ganha(b) - ganha(a));   // as duas mais baratas primeiro, depois da mais barata à mais cara
    reenquadrar = ({ dur = calmo ? 0 : 900, easing } = {}) => enquadrarCelular(linhasDoBairro(i, tem), { dur, maxZoom: 14.4, easing, girar: true, disputa: naDisputa });
    if (celular()) reenquadrar();
    else mapa.fitBounds(caixaDe(linhasDoBairro(i, tem)), { padding: margem(), pitch: 44, bearing: -14, maxZoom: 14.4, duration: calmo ? 0 : 2600, essential: true });
    est.fase = 'rotas';
    // selo de espera só se, quando a câmera chega, as ruas do bairro ainda não chegaram (internet lenta)
    // (conta pelo tempo do voo: o "moveend" também dispara quando o mapa muda de tamanho, antes de a câmera chegar)
    if (!calmo) setTimeout(() => {
      if (est.foco !== i || mapa.areTilesLoaded()) return;
      const fim = aguardar(el, { texto: 'Carregando o mapa do bairro', classe: 'a-direita no-bairro', atraso: 250 });
      mapa.once('idle', fim); setTimeout(fim, 15000);
    }, (celular() ? 900 : 2600) + 80);
    aoMudar({ fase: 'rotas', foco: i, melhor });

    // As rotas se desenham juntas, cada loja mostra o preço da cesta, e as lojas saem (descem e somem) da mais cara à
    // mais barata, cada vez mais rápido. Sobra a mais barata. (Ideia B do autor, 06/12/2026; sem o risco desde 07/12.)
    const p = redes.map(() => ({ v: 0 }));
    desarrumar();
    const comRota = ordem.filter(tem), baratas = comRota.slice().reverse();   // baratas: da mais barata à mais cara
    // aparecem só algumas etiquetas (ver escolherEtiquetas); as outras lojas ficam só com a rota cinza, que apaga antes
    const revelar = () => {
      baratas.forEach(k => marcas[k].getElement().classList.add('disputa'));
      mostrar = escolherEtiquetas(baratas);
      void el.offsetWidth;   // a etiqueta já nasce no lugar escolhido, sem deslizar até ele
      mostrar.forEach(k => marcas[k].getElement().classList.add('on'));
    };
    if (calmo) {
      comRota.forEach(k => degrade(mapa, 'rota' + k, CLARO, 1));
      origem.getElement().classList.add('on');
      requestAnimationFrame(() => { revelar(); veredito(); });
      return;
    }
    tl = gsap.timeline();
    tl.add(() => origem.getElement().classList.add('on'), 1.1);
    comRota.forEach((k, r) => {
      tl.to(p[k], { v: 1, duration: 1.1, ease: 'power2.out', onUpdate: () => degrade(mapa, 'rota' + k, CLARO, p[k].v) }, 1.4 + r * 0.04);
    });
    const revela = Math.max(1.4 + comRota.length * 0.04 + 1.1, celular() ? 1 : 2.7);   // depois de a câmera chegar
    tl.add(() => {
      revelar();
      // as que apareceram saem da mais cara à mais barata, cada vez mais rápido; as rotas das outras apagam antes
      const sai = mostrar.filter(k => !ganha(k)).reverse(), t0 = tl.time();
      let quando = t0 + 1.1;
      tl.add(() => comRota.filter(k => !mostrar.includes(k)).forEach(k => mapa.setPaintProperty('rota' + k, 'line-opacity', 0.3)), t0 + 0.7);
      sai.forEach((k, j) => {
        tl.add(() => { marcas[k].getElement().classList.add('eliminada'); mapa.setPaintProperty('rota' + k, 'line-opacity', 0.3); }, quando);
        quando += sai.length > 1 ? 0.55 - 0.2 * j / (sai.length - 1) : 0.55;
      });
      tl.add(veredito, quando + 0.2);
    }, revela);
  }
  function veredito() {
    const i = est.foco, D = dadosDe(i);
    est.fase = 'veredito';
    redes.forEach((_, k) => {
      const e = marcas[k].getElement();
      e.classList.add('on'); e.classList.toggle('melhor', ganha(k)); e.classList.toggle('resto', !ganha(k)); e.classList.toggle('azul', ganha(k) && corDe(k) === AZUL);
      if (!ganha(k)) { e.classList.add('eliminada'); mapa.setPaintProperty('rota' + k, 'line-opacity', 0.3); }   // só volta ao passar o ponteiro na lista
    });
    const id = 'rota' + melhor, linhas = venc.map(k => D.linhas[k]).filter(Boolean), linha = linhas.length;
    venc.forEach(k => acender(mapa, 'rota' + k, corDe(k)));
    const enquadrar = dur => linha && (celular() ? enquadrarCelular(linhas.concat([[[origemDe(i).lon, origemDe(i).lat]]]), { girar: true, dur, etiquetas: venc })
      : mapa.fitBounds(caixaDe(linhas), { padding: margem(), pitch: 50, bearing: 10, maxZoom: 15.2, duration: dur, essential: true }));
    const luzSempre = () => { if (!calmo && !celular()) { luz = correrLuz(mapa, id, document.documentElement.classList.contains('leve') ? 1 : -1); luz.paused(!est.ativo); } };
    if (calmo || !linha) {
      mapa.once('moveend', () => setTimeout(ajustarVencedora, 350));   // a etiqueta laranja cresce
      enquadrar(calmo ? 0 : celular() ? 900 : 2600);
      luzSempre();
    } else caminho(id, enquadrar, luzSempre);
    aoMudar({ fase: 'veredito', foco: i, melhor });
  }
  // O caminho laranja (ideia 4 do autor, 07/12/2026): a laranja vai pintando por cima da rota cinza da loja mais barata,
  // a mesma que apareceu no começo, enquanto a câmera enquadra. Depois o mapa gira devagar, como uma câmera passeando.
  function pintar(id, p, cor = LARANJA) {
    mapa.setPaintProperty(id, 'line-gradient', p >= 1 ? ['step', ['line-progress'], cor, 2, NADA]
      : ['step', ['line-progress'], cor, Math.max(0.0001, p), CLARO]);   // à frente da ponta, a rota cinza continua
    mapa.setPaintProperty(id + '-brilho', 'line-gradient', p <= 0 ? NADA : ['step', ['line-progress'], cor, p >= 1 ? 2 : p, NADA]);
    mapa.setPaintProperty(id + '-pulso', 'line-gradient', p < 0.08 || p > 0.995 ? NADA
      : ['interpolate', ['linear'], ['line-progress'], p - 0.07, NADA, p - 0.004, '#FFF3E6', p, '#FFFFFF', Math.min(0.9999, p + 0.006), NADA]);
  }
  // quando a linha chega na loja: um anel e faíscas saem do ponto da loja e a etiqueta laranja dá um pulinho (uma vez por busca)
  function chegada() { venc.forEach(chegadaEm); }
  function chegadaEm(k) {
    const m = marcas[k].getElement();
    m.querySelector('.chegada-brilho')?.remove();
    const e = marcar('chegada-brilho', '<b></b>' + '<i></i>'.repeat(7));
    m.prepend(e);   // antes da etiqueta: fica atrás dela
    m.classList.remove('chegou'); void m.offsetWidth; m.classList.add('chegou');
    setTimeout(() => e.remove(), 1000);
  }
  function caminho(id, enquadrar, luzSempre) {
    const cel = celular(), h = { p: 0 };
    // as rotas das mais baratas (uma de cada grupo) se pintam juntas
    const ids = venc.map(k => 'rota' + k), km = Math.max(...venc.map(k => dadosDe(est.foco).km[k] || 5)), dur = Math.min(3.4, Math.max(2, 1.6 + km * 0.18));
    ids.forEach((x, n) => pintar(x, 0, corDe(venc[n])));
    enquadrar(cel ? 900 : 2200);
    if (cel) setTimeout(ajustarVencedora, 950);   // no celular a câmera chega antes: as etiquetas já procuram lugar fora das rotas
    tl = gsap.to(h, { p: 1, duration: dur, ease: 'power1.inOut', onUpdate: () => ids.forEach((x, n) => pintar(x, h.p, corDe(venc[n]))), onComplete: () => {
      ids.forEach((x, n) => pintar(x, 1, corDe(venc[n]))); chegada(); setTimeout(ajustarVencedora, 350); luzSempre();
      if (venc.length < 2) mapa.easeTo({ bearing: mapa.getBearing() + (cel ? 18 : 28), duration: 9000, easing: t => t, essential: true });   // com duas, girar levava uma etiqueta para fora do mapa
    } });
  }

  function sair() {
    parar();
    fecharRotulo();
    est.fase = 'geral';
    desarrumar();
    mapa.setPaintProperty('distritos', 'fill-extrusion-opacity', OPACO);
    redes.forEach((_, k) => { apagar(mapa, 'rota' + k); marcas[k].getElement().classList.remove('on', 'melhor', 'resto', 'ativo', 'disputa', 'eliminada', 'por-cima', 'chegou', 'azul'); });
    origem.getElement().classList.remove('on');
    aoMudar({ fase: 'geral', foco: -1, melhor: -1 });
  }

  // os pontos laranja só existem a partir do primeiro capítulo: ao rolar, todos surgem juntos (crescem de leve e ganham cor);
  // ao voltar à abertura, encolhem um pouco e somem. Cada quadro é calculado aqui.
  let pontosOn = null, pontosRaf = 0, pontosT = 0;
  const suave = t => 1 - Math.pow(1 - t, 3);
  function mostrarPontos(ligar, raio, direto) {
    if (!est.pronto) return;
    const mudou = ligar !== pontosOn; pontosOn = ligar;
    cancelAnimationFrame(pontosRaf);
    const por = (r, o) => geo.pontos.forEach((_, i) => mapa.setFeatureState({ source: 'pontos', id: i }, { r, o }));
    if (direto || calmo || (ligar && !mudou)) { pontosT = ligar ? 1 : 0; por(ligar ? raio : 0, ligar ? 0.9 : 0); return; }
    const de = pontosT, alvo = ligar ? 1 : 0, t0 = performance.now(), DUR = ligar ? 850 : 360;
    const quadro = agora => {
      const t = Math.min(1, (agora - t0) / DUR);
      pontosT = de + (alvo - de) * suave(t);                      // 0 a 1, parte de onde estava (sem pulo se for interrompido)
      por(raio * (0.55 + 0.45 * pontosT) * (pontosT > 0.001 ? 1 : 0), 0.9 * pontosT);
      if (t < 1) pontosRaf = requestAnimationFrame(quadro);
    };
    pontosRaf = requestAnimationFrame(quadro);
  }

  // Arrastar para os lados (celular). O navegador cuida do arraste vertical (rola a página); quando o dedo vai mais para o lado
  // do que para cima, o mapa anda só na horizontal e, ao soltar rápido, ainda desliza um pouco.
  let deslizando = false;
  function deslizar(v) {
    el.classList.toggle('desliza', v);
    mapa.touchZoomRotate[v ? 'enable' : 'disable'](); mapa.touchZoomRotate.disableRotation();
    if (!v || deslizando) return;
    deslizando = true;
    let x0 = null, y0 = 0, eixo = null, vel = 0, t0 = 0;
    el.addEventListener('touchstart', e => {
      if (!el.classList.contains('desliza') || e.touches.length !== 1) { x0 = null; return; }
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; eixo = null; vel = 0; t0 = performance.now();
    }, { passive: true });
    el.addEventListener('touchmove', e => {
      if (x0 == null || e.touches.length !== 1) { x0 = null; return; }
      const t = e.touches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (!eixo) { if (Math.hypot(dx, dy) < 8) return; eixo = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; }
      if (eixo !== 'x') return;
      if (e.cancelable) e.preventDefault();
      const agora = performance.now();
      vel = dx / Math.max(1, agora - t0); t0 = agora;
      mapa.panBy([-dx, 0], { duration: 0 });
      x0 = t.clientX; y0 = t.clientY;
    }, { passive: false });
    el.addEventListener('touchend', () => {
      if (eixo === 'x' && Math.abs(vel) > 0.25 && performance.now() - t0 < 80)
        mapa.panBy([-vel * 260, 0], { duration: 520, easing: t => 1 - Math.pow(1 - t, 3) });
      x0 = null; eixo = null;
    }, { passive: true });
  }

  // decide o que o mapa mostra: cidade inteira ou o bairro em foco
  function aplicar(forcar) {
    if (!est.pronto) return;
    const dentro = (est.sel >= 0 && est.cena === 0) || est.cena === 2;
    const foco = est.sel >= 0 ? est.sel : DEMO;
    const mudou = forcar || dentro !== est.dentro || (dentro && (foco !== est.foco || est.lugarMudou));
    est.lugarMudou = false;
    const cenaMudou = forcar || est.cenaAntes !== est.cena;
    est.cenaAntes = est.cena;
    if (cenaMudou || mudou) {
      mapa.setPaintProperty('distritos', 'fill-extrusion-color', corDistritos());
      mostrarPontos(est.cena > 0, est.cena === 1 ? 6 : 4.5, forcar);
      mapa.setPaintProperty('pontos-halo', 'circle-opacity', est.cena === 1 ? 0.35 : 0);
    }
    if (mudou) {
      est.dentro = dentro; est.foco = dentro ? foco : -1;
      if (dentro) entrar(foco); else sair();
    }
    if (!dentro && (mudou || cenaMudou)) {
      const [giro, incl] = CAMERA[est.cena];
      if (FOTO && foto && est.cena === 0) comoAFoto(cidadeNaFoto());   // celular: igual à foto da cidade, sem voo
      else mapa.fitBounds(cidade, { padding: margem(), bearing: giro, pitch: incl, duration: calmo || forcar || celular() ? 0 : 2000, essential: true });   // no celular a cidade já está no lugar: sem voo
    }
  }

  // passar o ponteiro e clicar nos distritos (só na visão da cidade)
  mapa.on('mousemove', e => {
    if (!est.pronto || est.dentro || celular()) return;
    const f = mapa.queryRenderedFeatures(e.point, { layers: ['distritos'] })[0];
    const novo = f ? f.properties.ponto : -1, nome = f ? f.properties.nome : null;
    if (nome !== est.hoverNome) { est.hover = novo; est.hoverNome = nome; mapa.getCanvas().style.cursor = f ? 'pointer' : ''; mapa.setPaintProperty('distritos', 'fill-extrusion-color', corDistritos()); }
    aoPassar(novo, e.point, nome);
  });
  mapa.on('mouseout', () => { if (est.hover >= 0) { est.hover = -1; est.hoverNome = null; if (est.pronto) mapa.setPaintProperty('distritos', 'fill-extrusion-color', corDistritos()); } aoPassar(-1); });
  mapa.on('click', e => {
    if (!est.pronto || est.dentro) return;
    const f = mapa.queryRenderedFeatures(e.point, { layers: ['distritos'] })[0];
    if (f) el.dispatchEvent(new CustomEvent('ponto', { detail: { ponto: f.properties.ponto, distrito: f.properties.nome } }));
  });
  // com a câmera dentro do bairro, os pontos laranja do mapa mostram o nome: ao passar o mouse e, no toque, ao tocar
  const rotulo = new ml.Popup({ closeButton: false, closeOnClick: false, closeOnMove: false, offset: 11, maxWidth: 'none', className: 'rotulo-ponto' });
  let fixo = false, rotuloDe = -1;
  const pontoSob = pt => mapa.queryRenderedFeatures([[pt.x - 9, pt.y - 9], [pt.x + 9, pt.y + 9]], { layers: ['pontos'] })[0];
  function mostrarRotulo(f) {
    const i = f.properties.i;
    if (i === rotuloDe && rotulo.isOpen()) return;
    const p = geo.pontos[i];
    rotuloDe = i;
    rotulo.setLngLat([p.lon, p.lat]).setHTML(`<b>${p.bairro.split(' (')[0]}</b><small>Zona ${p.zona}</small>`).addTo(mapa);
  }
  const fecharRotulo = () => { fixo = false; rotuloDe = -1; rotulo.remove(); };
  mapa.on('mousemove', e => {
    if (!est.pronto || !est.dentro) return;
    const f = pontoSob(e.point);
    mapa.getCanvas().style.cursor = f ? 'pointer' : '';
    if (f) mostrarRotulo(f); else if (!fixo) fecharRotulo();
  });
  mapa.on('click', e => {
    if (!est.pronto || !est.dentro) return;
    const f = pontoSob(e.point);
    if (f) { fixo = true; mostrarRotulo(f); } else fecharRotulo();
  });
  let espera = 0;
  window.addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(() => {
    if (FOTO && caixaFotos) return;   // celular: a abertura é uma foto fixa, nada a refazer
    if (est.pronto && !est.dentro) aplicar(true);
  }, 200); });

  // celular: a pessoa tocou no campo do CEP (v verdadeiro) ou saiu dele sem pedir o bairro (falso)
  function preparar(v) {
    est.prep = v;
    if (!FOTO || !est.pronto || est.sel >= 0) return;
    if (v) { const frio = el.classList.contains('guardado'); el.classList.remove('so-foto', 'guardado'); if (frio) mapa.resize(); comoAFoto(cidadeNaFoto()); }
    else el.classList.add('so-foto', 'guardado');
  }
  return {
    preparar,
    // o lugar da pessoa: { ponto, nome, distrito, lat, lon, redes } (as rotas do distrito), ou null. Chamar antes de selecionar.
    lugar(l) {
      const antes = lugar;
      lugar = l ? { ponto: l.ponto, nome: l.nome, lat: l.lat, lon: l.lon, D: montarD(l, l) } : null;
      est.selNome = l?.distrito ?? null;
      if (antes?.ponto !== lugar?.ponto || antes?.nome !== lugar?.nome) est.lugarMudou = true;
    },
    cena(c) {
      if (FOTO && caixaFotos) {   // celular: só troca a foto; com o resultado do CEP, o mapa ao vivo fica só na abertura
        if (est.sel >= 0 && fotoPronta) aoVivo(c === 0);
        mostrarFoto(c);
        return;
      }
      if (c !== est.cena) { est.cena = c; aplicar(); }
    },
    selecionar(i) {
      if (FOTO && caixaFotos) {
        est.sel = i; est.cena = 0;
        // com a foto da cidade na tela, o mapa voa a partir dela; com o mapa já na tela (outro CEP), segue dele mesmo.
        // Antes de o mapa ficar pronto, a foto fica no lugar (o mapa voa quando ficar pronto).
        if (i >= 0) { if (est.pronto) { if (caixaFotos.classList.contains('fora')) aplicar(); else entrarDaFoto(); } }
        else { entrando++; aplicar(); aoVivo(false); mostrarFoto(cenaFoto); if (est.prep && est.pronto) preparar(true); }
        if (est.pronto) mapa.setPaintProperty('distritos', 'fill-extrusion-color', corDistritos());
        return;
      }
      est.sel = i; aplicar(); if (est.pronto) mapa.setPaintProperty('distritos', 'fill-extrusion-color', corDistritos());
    },
    // destaca a rota de uma rede (ao passar o ponteiro na lista)
    destacar(k) {
      if (!est.pronto || est.fase !== 'veredito' || k === est.destaque) return;
      est.destaque = k;
      // a loja destacada volta ao mapa num lugar que não cubra a mais barata nem o bairro
      const ed = k >= 0 && !ganha(k) ? marcas[k].getElement() : null;
      if (ed?.isConnected) { const s = caixaDaEtiqueta(ed); s.style.removeProperty('--dx'); s.style.removeProperty('--dy');
        const vs = venc.map(j => marcas[j].getElement()).filter(ev => ev.isConnected);
        requestAnimationFrame(() => por(ed, lugarPara(ed, daOrigem().concat(...vs.map(ev => [caixa(...(r => [r.left, r.top, r.width, r.height])(caixaDaEtiqueta(ev).getBoundingClientRect())), pontoDe(ev)])), true))); }
      redes.forEach((_, j) => {
        marcas[j].getElement().classList.toggle('ativo', j === k);
        if (ganha(j)) return;
        mapa.setPaintProperty('rota' + j, 'line-opacity', j === k ? 1 : 0.3);
        mapa.setPaintProperty('rota' + j, 'line-width', j === k ? 4 : 2.6);
      });
    },
    ativo(v) { est.ativo = v; luz?.paused(!v); },
    // celular, com o resultado do CEP na tela (pedido em 11/12/2026): o dedo arrasta o mapa só para os lados, para cima
    // e para baixo continua rolando a página (touch-action: pan-y no CSS), e dois dedos aproximam ou afastam
    gestos(v) { if (celular()) deslizar(!!v); },
    aoMudar(fn) { aoMudar = fn; },
    aoPassar(fn) { aoPassar = fn; },
    aoPronto(fn) { aoPronto = fn; if (est.pronto) fn(); },
  };
}
