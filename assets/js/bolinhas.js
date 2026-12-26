// As bolinhas (uma por produto da cesta) (pedido em 12/12/2026): na página Produtos, cada produto da cesta vira uma bolinha com a cor do
// grupo dele. Três jeitos de juntar: por grupo, pelo mercado que cobra menos e pela diferença entre o mais caro e o mais
// barato. Ao trocar, as bolinhas voam para os grupos novos. Tocar numa bolinha abre o produto.
// itens: [{ p, barato: {v, nome} | null, caro: {v, nome} | null }] na ordem de dados.produtos.
import { gsap, calmo, reais } from './base.js?v=20261225a';
import { segmentoElastico } from './segmento.js?v=20261205h';

// Bebidas entrou com os 100 produtos novos (Plano 5, 22/12/2026). Grupo sem cor aqui fica cinza, num bloco próprio.
export const CORES = { 'Alimentos básicos': '#F26A0F', 'Laticínios e ovos': '#F5B041', 'Bebidas': '#7B3FBF', 'Higiene e limpeza': '#2448E0', 'Carnes e hortifruti': '#1E7A46' };

export function bolinhas(secao, itens, { href, ondeTexto }) {
  const campo = secao.querySelector('.bol-campo'), nota = secao.querySelector('.bol-nota'), dica = secao.querySelector('.bol-dica');
  const modos = secao.querySelector('.bol-modos');
  const dif = it => it.barato && it.caro && it.caro.v > it.barato.v ? (it.caro.v / it.barato.v - 1) * 100 : 0;

  // as bolinhas: um link para cada produto
  const els = itens.map(it => {
    const a = document.createElement('a');
    a.className = 'bol'; a.href = href(it.p);
    a.style.setProperty('--c', CORES[it.p.cat] || '#999');
    a.setAttribute('aria-label', `${it.p.nome}, ${it.p.marca}${it.barato ? `: ${reais(it.barato.v)} no ${it.barato.nome}` : ''}`);
    campo.append(a);
    return a;
  });
  const rotulos = [];

  // posições de cada modo. Blocos de bolinhas (grupo ou mercado) lado a lado, quebrando a linha quando não cabem;
  // na diferença, um histograma: cada coluna é uma faixa de 5 pontos percentuais, com as bolinhas empilhadas de baixo para cima.
  const medidas = () => {
    const W = campo.clientWidth, estreito = W < 560;
    const D = estreito ? 13 : 17, S = D + (estreito ? 3 : 4);
    return { W, D, S, estreito };
  };
  function emBlocos(chaves, porChave, ordem) {
    const { W, D, S, estreito } = medidas();
    const cols = estreito ? 7 : 10, larg = cols * S - (S - D), folga = estreito ? 18 : 30, alt = 40;
    const porLinha = Math.max(1, Math.floor((W + folga) / (larg + folga)));
    const pos = new Array(itens.length), rot = [];
    let y0 = 0, linhaAlt = 0;
    chaves.forEach((ch, b) => {
      const col = b % porLinha;
      if (col === 0 && b) { y0 += linhaAlt + 26; linhaAlt = 0; }
      const x0 = col * (larg + folga) + (W - (Math.min(porLinha, chaves.length) * (larg + folga) - folga)) / 2;
      const lista = porChave.get(ch).sort(ordem);
      lista.forEach((k, j) => { pos[k] = [x0 + (j % cols) * S, y0 + alt + Math.floor(j / cols) * S]; });
      rot.push({ x: x0, y: y0, larg, texto: ch, sub: `${lista.length} ${lista.length === 1 ? 'produto' : 'produtos'}` });
      linhaAlt = Math.max(linhaAlt, alt + Math.ceil(lista.length / cols) * S);
    });
    return { pos, rot, h: y0 + linhaAlt, D };
  }
  const ordemCat = c => { const i = Object.keys(CORES).indexOf(c); return i < 0 ? 99 : i; };
  const porCategoria = (a, b) => ordemCat(itens[a].p.cat) - ordemCat(itens[b].p.cat) || a - b;
  const MODOS = {
    grupo() {
      const m = new Map(Object.keys(CORES).map(c => [c, []]));
      itens.forEach((it, k) => { if (!m.has(it.p.cat)) m.set(it.p.cat, []); m.get(it.p.cat).push(k); });
      return emBlocos([...m.keys()].filter(c => m.get(c).length), m, (a, b) => a - b);
    },
    mercado() {
      const m = new Map();
      itens.forEach((it, k) => { const ch = it.barato?.nome || 'Sem preço lido'; if (!m.has(ch)) m.set(ch, []); m.get(ch).push(k); });
      const chaves = [...m.keys()].sort((a, b) => (a === 'Sem preço lido') - (b === 'Sem preço lido') || m.get(b).length - m.get(a).length);
      return emBlocos(chaves, m, porCategoria);
    },
    diferenca() {
      const m = medidas(), { W, estreito } = m;
      // 10 faixas do mesmo tamanho e uma última com o resto; o tamanho da faixa (múltiplo de 5) se ajusta aos preços do momento,
      // para 9 em cada 10 produtos caberem nas 10 primeiras
      const ds = itens.map(dif).sort((a, b) => a - b), p90 = ds[Math.floor(ds.length * 0.9)] || 0;
      const POR = estreito ? 2 : 3, N = 11, FAIXA = Math.max(5, Math.ceil(p90 / 10 / 5) * 5);
      // as 11 colunas têm que caber na largura: em tela estreita as bolinhas ficam menores
      const S = Math.min(m.S, Math.floor((W - (N - 1) * 4) / (N * POR))), D = S - (m.S - m.D);
      const colunas = Array.from({ length: N }, () => []);
      itens.forEach((it, k) => colunas[Math.min(N - 1, Math.floor(dif(it) / FAIXA))].push(k));
      const larg = POR * S, folga = Math.max(2, Math.floor((W - N * larg) / (N - 1)));
      const x0 = (W - (N * larg + (N - 1) * folga)) / 2;
      const linhas = Math.max(...colunas.map(c => Math.ceil(c.length / POR)));
      const topo = 30, base = topo + linhas * S;
      const pos = new Array(itens.length), rot = [];
      colunas.forEach((c, i) => {
        c.sort((a, b) => dif(itens[a]) - dif(itens[b]) || porCategoria(a, b)).forEach((k, j) => {
          pos[k] = [x0 + i * (larg + folga) + (j % POR) * S, base - S - Math.floor(j / POR) * S];
        });
        if (i % 2 === 0 || i === N - 1) rot.push({ x: x0 + i * (larg + folga), y: base + 8, larg, texto: i === N - 1 ? `${i * FAIXA}%+` : `${i * FAIXA}%`, eixo: true });
      });
      rot.push({ x: x0, y: 0, larg: W - 2 * x0, texto: 'O mais caro cobra a mais que o mais barato', sub: '', titulo: true });
      return { pos, rot, h: base + 30, D };
    },
  };
  const NOTAS = {
    grupo: 'Cada bolinha é um dos 200 produtos da cesta, na cor do grupo dele. Toque numa bolinha para ver o preço em cada mercado.',
    mercado: `Cada produto vai para o mercado que cobra menos por ele ${ondeTexto}. Quem junta mais bolinhas é o mais barato em mais produtos.`,
    diferenca: `Para cada produto, quanto o mercado mais caro cobra a mais que o mais barato (${ondeTexto}). Quanto mais à direita, mais vale a pena comparar antes de comprar.`,
  };

  let modo = 'grupo', primeira = true, visto = false;
  function desenhar(anima) {
    const { pos, rot, h, D } = MODOS[modo]();
    secao.style.setProperty('--d', D + 'px');
    nota.textContent = NOTAS[modo];
    // rótulos: os velhos somem, os novos aparecem depois que as bolinhas chegam
    rotulos.splice(0).forEach(r => anima ? gsap.to(r, { autoAlpha: 0, duration: 0.15, onComplete: () => r.remove() }) : r.remove());
    rot.forEach(r => {
      const el = document.createElement('div');
      el.className = 'bol-rot' + (r.eixo ? ' eixo' : '') + (r.titulo ? ' titulo' : '');
      el.innerHTML = r.sub != null && !r.titulo ? `<b>${r.texto}</b><span>${r.sub}</span>` : `<b>${r.texto}</b>`;
      Object.assign(el.style, { left: r.x + 'px', top: r.y + 'px', width: r.larg + 'px' });
      campo.append(el); rotulos.push(el);
      if (anima) gsap.fromTo(el, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.3, delay: 0.55, ease: 'power2.out' });
    });
    if (!anima) { gsap.set(campo, { height: h }); els.forEach((el, k) => gsap.set(el, { x: pos[k][0], y: pos[k][1] })); return; }
    gsap.to(campo, { height: h, duration: 0.6, ease: 'power3.inOut' });
    els.forEach((el, k) => gsap.to(el, { x: pos[k][0], y: pos[k][1], duration: 0.75, ease: 'power3.inOut', delay: Math.random() * 0.25, overwrite: 'auto' }));
  }

  // entrada (uma vez por visita da página): as bolinhas caem do alto e quicam no lugar
  function entrar() {
    if (visto) return; visto = true;
    if (calmo) { gsap.set(els, { autoAlpha: 1 }); return; }
    els.forEach((el, k) => {
      const y = gsap.getProperty(el, 'y');
      gsap.fromTo(el, { y: y - 120 - Math.random() * 80, autoAlpha: 0 }, { y, autoAlpha: 1, duration: 0.7, ease: 'bounce.out', delay: 0.05 + Math.random() * 0.6 });
    });
    gsap.fromTo(rotulos, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, delay: 0.7 });
  }

  desenhar(false);
  gsap.set(els, { autoAlpha: calmo ? 1 : 0 });
  const io = new IntersectionObserver(([en]) => { if (en.isIntersecting) { io.disconnect(); entrar(); } }, { threshold: 0.25 });
  io.observe(campo);

  segmentoElastico(modos);
  modos.addEventListener('segmento', e => { const m = e.detail.botao.dataset.modo; if (m === modo) return; modo = m; desenhar(!calmo); });
  // a tela mudou de largura: refaz sem animar
  let largura = campo.clientWidth;
  new ResizeObserver(() => { if (Math.abs(campo.clientWidth - largura) < 2) return; largura = campo.clientWidth; desenhar(false); if (!visto) gsap.set(els, { autoAlpha: 0 }); }).observe(campo);

  // com mouse: passar por cima mostra o nome e o preço
  const comMouse = matchMedia('(hover: hover) and (pointer: fine)');
  campo.addEventListener('pointerover', e => {
    const a = e.target.closest('.bol'); if (!a || !comMouse.matches) return;
    const it = itens[els.indexOf(a)];
    dica.innerHTML = `<b>${it.p.nome}</b><span>${it.p.marca}, ${it.p.tam}</span>${it.barato ? `<span>${reais(it.barato.v)} no ${it.barato.nome}${modo === 'diferenca' && it.caro ? `; ${Math.round(dif(it))}% a mais no ${it.caro.nome}` : ''}</span>` : ''}`;
    const r = a.getBoundingClientRect(), c = campo.getBoundingClientRect();
    dica.style.left = Math.min(c.width - 230, Math.max(0, r.left - c.left - 20)) + 'px';
    dica.style.top = r.top - c.top - 10 + 'px';
    dica.classList.add('on');
  });
  campo.addEventListener('pointerout', e => { if (e.target.closest('.bol')) dica.classList.remove('on'); });
}
