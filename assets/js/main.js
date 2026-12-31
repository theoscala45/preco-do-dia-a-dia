// Página inicial: o mapa, o CEP, as cenas do scroll e a lista de compras.
import { $, gsap, ScrollTrigger, calmo, ocupado, reais, pct, curto, rolar, zerarRolagem, carregar, guarda, ligarCep, iniciar, irPara, semAcento, tipoDe, GRUPOS, lojasNoMapa, registrar, lugarSalvo, nomeDoLugar, distritoDoPonto, rotasDoDistrito, ipcaDoPeriodo } from './base.js?v=20261230a';
import { criarLista, calcular, linhaDe, fonteDe, lojasDoLugar, ligarBusca, ligarItens, meuMercado, estrela, ligarEstrelas, contraMeu } from './cesta.js?v=20261230a';
import { pulo } from './cards.js?v=20261230a';
import { caixasDoCep, espera, chacoalhar } from './cep-caixas.js?v=20261230a';
import { criarPlacar } from './placar.js?v=20261124v';
import { aoAparecer } from './aparecer.js?v=20261230a';
import { compartilhar, salvarFoto } from './compartilhar.js?v=20261230a';
// celular (até 860 px): a rolagem tem de ser lisa, então nada entra animado ao rolar (ver base.js, "leve")
const celularLeve = matchMedia('(max-width: 860px)').matches;
// Remede as posições do scroll (depois que a abertura muda de altura). No celular, só se a pessoa ainda não começou a rolar:
// remedir no meio da rolagem faz o iPhone perder o embalo e a página parar (era o que acontecia logo depois do CEP).
const remedir = () => { if (!celularLeve || scrollY < 2) ScrollTrigger.refresh(); };

// rotas-lojas: só a lista das lojas (~45 KB); os caminhos de carro vêm do arquivo do distrito, quando a pessoa escolhe um
// bairro (pedido em 26/12/2026: antes a página esperava o rotas.json inteiro, ~830 KB, para aparecer)
const [dados, geo, rotas] = await carregar('dados', 'geo', 'rotas-lojas');
iniciar(dados);
// aviso curto: de quando são os preços
const diaLido = new Date(dados.datas.at(-1) + 'T12:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
$('resAviso').textContent = `Preços lidos no site de cada mercado em ${diaLido}. Na loja o preço pode ser diferente: confira antes de comprar.`;

const estado = { ponto: 0, cepDado: false, distrito: null, rotasLugar: null };
const nomes = dados.redes.map(r => r.nome.replace(' Atacado', ''));
const cestas = dados.pontos.map(p => p.cesta), vars = dados.pontos.map(p => p.var);
const normal = a => { const mn = Math.min(...a), mx = Math.max(...a); return a.map(v => (v - mn) / (mx - mn || 1)); };
const media = cestas.reduce((s, v) => s + v, 0) / cestas.length;
const n = dados.itens_na_cesta;

$('mediaRotulo').textContent = `Cesta de ${n} itens, média da cidade`;
const iMin = cestas.indexOf(Math.min(...cestas)), iMax = cestas.indexOf(Math.max(...cestas));
$('numLojas').dataset.conta = lojasNoMapa(rotas, dados).length;
$('minNome').textContent = curto(geo.pontos[iMin].bairro); $('minVal').textContent = reais(cestas[iMin]);
$('maxNome').textContent = curto(geo.pontos[iMax].bairro); $('maxVal').textContent = reais(cestas[iMax]);
// A etiqueta da cesta média: cai pendurada pelo furo, passa só um pouco do ponto, dá um balanço curto, o furo estoura,
// o brilho cruza e o preço rola até o valor. Toca toda vez que ela aparece na tela (inclusive na volta do resultado do CEP).
{
  const tag = $('media'), legenda = tag.querySelector('span:first-child');
  let tl = null;
  const zerarTag = () => {
    tl?.kill();
    gsap.set([tag, legenda], { clearProps: 'all' });
    tag.classList.remove('pousou');
    if (!calmo) { gsap.set(tag, { autoAlpha: 0 }); zerarRolagem($('etqInt'), $('etqCent')); }
  };
  const tocarTag = () => {
    if (document.documentElement.classList.contains('com-resultado')) return;   // na tela do resultado a etiqueta nem aparece
    if (calmo) { tag.style.removeProperty('visibility'); rolar($('etqInt'), $('etqCent'), media); return; }   // sem movimento: só mostra e põe o preço
    zerarTag();
    tl = gsap.timeline({ onComplete: () => gsap.set([tag, legenda], { clearProps: 'all' }) });
    tl.fromTo(tag, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25, ease: 'power1.out' }, 0)
      .fromTo(tag, { y: -80 }, { y: 0, duration: 0.8, ease: 'back.out(1.1)' }, 0)                                     // cai e passa só um pouco do ponto
      .add(() => tag.classList.add('pousou'), 0.4)                                                                   // o furo estoura e o brilho cruza
      .fromTo(legenda, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' }, 0.3)       // o texto chega depois
      .add(() => rolar($('etqInt'), $('etqCent'), media), 0.15)                                                      // o preço já rola enquanto ela cai (antes esperava 0,5 s)
      .fromTo(tag, { rotation: 0, transformOrigin: 'calc(100% - 16px) 16px' }, { keyframes: [                         // um balanço curto no furo, que para logo
        { rotation: -4, duration: 0.24, ease: 'power2.out' }, { rotation: 2.2, duration: 0.28, ease: 'sine.inOut' },
        { rotation: -0.8, duration: 0.26, ease: 'sine.inOut' }, { rotation: 0, duration: 0.24, ease: 'sine.out' }] }, 0.5);
  };
  if (!aoAparecer(tag, tocarTag, zerarTag, { margem: '0px' })) tocarTag();
}

// ---------- as redes em cada ponto: soma dos itens do índice que todas as redes têm ali
const precoEm = (r, i, prod, d = null) => linhaDe(dados, r, i, d)[prod];
const doIndice = dados.produtos.map((p, k) => (p.indice ? k : -1)).filter(k => k >= 0);
// cada rede é comparada pelos itens do índice que ela vende no ponto: o preço de cada item é dividido pela
// mediana das redes naquele ponto, e a média dessas razões (com o peso do item no IPCA) diz quanto a rede
// cobra acima ou abaixo da mediana. O valor mostrado é a cesta do ponto vezes esse fator.
const mediana = v => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// d: o distrito (com as lojas que o atendem, ver linhaDe em cesta.js); sem ele, o ponto de coleta
function redesEm(i, d = null) {
  const pt = dados.pontos[i], med = {};
  for (const k of doIndice) {
    const v = dados.redes.map(r => precoEm(r, i, k, d)).filter(x => x != null);
    if (v.length >= 3) med[k] = mediana(v);   // com menos de 3 redes a mediana não diz muito
  }
  const itens = dados.redes.map(r => doIndice.filter(k => med[k] && precoEm(r, i, k, d) != null));
  const fatores = dados.redes.map((r, j) => {
    const peso = itens[j].reduce((s, k) => s + (dados.produtos[k].peso ?? 1), 0);
    return peso ? itens[j].reduce((s, k) => s + (dados.produtos[k].peso ?? 1) * precoEm(r, i, k, d) / med[k], 0) / peso : null;
  });
  const base = pt.cesta || Object.values(med).reduce((s, x) => s + x, 0);
  const totais = fatores.map(f => (f == null ? null : base * f));
  const ordem = totais.map((_, k) => k).filter(k => totais[k] != null).sort((a, b) => totais[a] - totais[b]);
  // o mais barato de cada tipo (supermercado e atacarejo), para quem não compra em atacarejo
  const melhorPor = Object.fromEntries(GRUPOS.map(([tipo]) => [tipo, ordem.find(k => tipoDe(dados.redes[k]) === tipo)]));
  return { itens: itens.map(x => x.length), fatores, totais, ordem, melhor: ordem[0], melhorPor };
}
const redesNoPonto = dados.pontos.map((_, i) => redesEm(i));
// o distrito com loja própria em alguma rede tem a sua conta; os outros usam a do ponto de coleta
const doDistrito = new Map();
const redesNoLugar = (i, d) => {
  if (!d || !dados.redes.some(r => fonteDe(dados, r, d))) return redesNoPonto[i];
  if (!doDistrito.has(d)) doDistrito.set(d, redesEm(i, d));
  return doDistrito.get(d);
};
// o ponto escolhido usa o distrito da pessoa (no mapa do bairro, no resultado e no que se compartilha)
const redesDe = i => (estado.cepDado && i === estado.ponto ? redesNoLugar(i, estado.distrito) : redesNoPonto[i]);
// ---------- "Hoje na cidade": redes, bairros e zonas (só contas que o resto da página já faz)
{
  const barra = v => `<span class="barra"><i style="--v:${v.toFixed(3)}"></i></span>`;
  const mediaDe = a => a.reduce((s, x) => s + x, 0) / a.length;
  const sinal = f => { const d = Math.round((f - 1) * 100); return d === 0 ? '0%' : `${d > 0 ? '+' : '−'}${Math.abs(d)}%`; };
  const porRede = dados.redes.map((r, j) => {
    const f = redesNoPonto.map(x => x.fatores[j]).filter(x => x != null);
    // bairros: em quantos ela é a mais barata do seu tipo (supermercado ou atacarejo)
    const tipo = tipoDe(dados.redes[j]);
    return { j, tipo, f: f.length ? mediaDe(f) : null, bairros: redesNoPonto.filter(x => x.melhorPor[tipo] === j).length };
  }).filter(r => r.f != null).sort((a, b) => a.f - b.f);
  const maiorF = Math.max(...porRede.map(r => r.f));
  $('hojeRedes').innerHTML = GRUPOS.map(([tipo, titulo]) => {
    const doTipo = porRede.filter(r => r.tipo === tipo);
    return doTipo.length ? `<h4 class="grupo-titulo">${titulo}</h4><ol class="hoje-lista">${doTipo.map((r, pos) => `<li${pos ? '' : ' class="melhor"'}><span>${nomes[r.j]}</span>${barra(r.f / maiorF)}<span class="v">${sinal(r.f)}${r.bairros ? `<small>${r.bairros} ${r.bairros === 1 ? 'bairro' : 'bairros'}</small>` : ''}</span></li>`).join('')}</ol>` : '';
  }).join('');

  const porBairro = cestas.map((v, i) => ({ i, v })).sort((a, b) => a.v - b.v);
  const linhaBairro = ({ i, v }) => `<li><span>${curto(geo.pontos[i].bairro)}<small>${geo.pontos[i].zona}</small></span><span class="v">${reais(v)}</span></li>`;
  // cinco de cada lado (eram três: o cartão ficava com muito espaço vazio ao lado do de Mercados, 29/12/2026)
  $('hojeBarato').innerHTML = porBairro.slice(0, 5).map(linhaBairro).join('');
  $('hojeCaro').innerHTML = porBairro.slice(-5).reverse().map(linhaBairro).join('');

  // zonas: a cesta média, e embaixo de cada uma de quanto a quanto vai nos bairros dela; no fim, a distância entre a zona
  // mais barata e a mais cara (29/12/2026: as barras saíram, as cinco zonas ficam a poucos reais umas das outras)
  const zonas = [...new Set(geo.pontos.map(p => p.zona))].map(z => {
    const v = cestas.filter((_, i) => geo.pontos[i].zona === z);
    return { z, v: mediaDe(v), min: Math.min(...v), max: Math.max(...v), n: v.length };
  }).sort((a, b) => a.v - b.v);
  $('hojeZonas').innerHTML = zonas.map((z, pos) => `<li${pos ? '' : ' class="melhor"'}><span>${z.z}<small>${z.n} bairros, ${z.max - z.min < 0.005 ? 'todos com o mesmo preço' : `de ${reais(z.min)} a ${reais(z.max)}`}</small></span><span class="v">${reais(z.v)}</span></li>`).join('');
  const zb = zonas[0], zc = zonas.at(-1), dz = zc.v - zb.v, naZona = z => (z === 'Centro' ? 'no Centro' : `na zona ${z}`);
  $('hojeZonasDif').innerHTML = `<span>Entre a zona mais barata e a mais cara</span><b>${reais(dz)}</b><small>A cesta custa ${pct(100 * dz / zb.v, 1)}% a mais ${naZona(zc.z)} que ${naZona(zb.z)}.</small>`;
  const dia = new Date(dados.datas.at(-1) + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  $('hojeSub').textContent = `Preços lidos até ${dia}, na mesma cesta de ${n} itens.`;
  // placar: de bairro em bairro, do mais barato ao mais caro, vira o nome do bairro e o preço da cesta dali (os mesmos números do resto da página)
  const placarEl = $('placar');
  if (placarEl) {
    const ordemBairros = dados.pontos.map((_, i) => i).sort((a, b) => dados.pontos[a].cesta - dados.pontos[b].cesta);
    const tam = () => Math.round(Math.min(46, Math.max(15, (placarEl.clientWidth / 17 - 4) / 0.78)));
    const placar = criarPlacar(placarEl, {
      gap: 4, fontSize: tam(), tileColor: '#16161A', textColor: '#FFFFFF', tileRadius: 6, flipDuration: 0.1, stagger: 0.05, cycleDelay: 2600, flipsPerChar: 7, depth: 0.55,
      linhas: [
        { rotulo: 'Bairro', padTo: 17, palavras: ordemBairros.map(i => curto(geo.pontos[i].bairro)) },
        { rotulo: `Cesta de ${n} itens`, padTo: 11, charset: 'numeric', textColor: '#FF7A1F', palavras: ordemBairros.map(i => reais(dados.pontos[i].cesta)) },
      ],
    });
    addEventListener('resize', () => placar.tamanho(tam()));
  }
  // as barras crescem toda vez que a seção entra na tela e voltam a zero quando ela sai
  const barrasHoje = gsap.utils.toArray('#hoje .barra i'), alvoBarra = (k, el) => +el.style.getPropertyValue('--v');
  if (!calmo && !celularLeve) {   // no celular as barras já vêm cheias
    gsap.set(barrasHoje, { scaleX: 0 });
    const cresce = () => gsap.to(barrasHoje, { scaleX: alvoBarra, duration: 0.8, ease: 'power3.out', stagger: 0.04, overwrite: true });
    const zera = () => gsap.set(barrasHoje, { scaleX: 0, overwrite: true });
    aoAparecer($('hoje'), cresce, zera, { margem: '0px 0px -30% 0px' });
  } else gsap.set(barrasHoje, { scaleX: alvoBarra });
}
// rota e loja mais próxima de cada rede, por ponto (OpenStreetMap)
// a rota até a loja: saindo do distrito da pessoa (estado.rotasLugar). Se o arquivo do distrito não chegou, não há rota
// ("Sem loja no mapa"): os caminhos dos pontos de coleta ficam só no rotas.json, que a página não baixa mais
const rotaDe = (i, k) => (estado.rotasLugar && i === estado.ponto ? estado.rotasLugar.redes : rotas.pontos?.find(p => p.id === geo.pontos[i].id)?.redes)?.[dados.redes[k].id];

// ---------- mapa
// O mapa ao vivo (a biblioteca MapLibre, as ruas e as rotas) é a parte mais pesada da página. Ele não segura mais o resto
// (pedido em 08/12/2026: site mais leve e rápido). No computador ele começa a baixar quando os dados chegam (antes de 26/12/2026
// ele baixava junto com tudo e atrasava as animações e os dados).
// No celular a abertura é uma foto da cidade, então o mapa ao vivo só é baixado quando a pessoa toca no campo do CEP
// (para já estar pronto quando o CEP for aceito) ou quando um bairro é escolhido.
// "mapa" guarda o que foi pedido antes de o mapa chegar (cena, CEP escolhido, gestos) e repassa quando ele chega.
let vivo = null, buscando = null;
const ultimo = { cena: 0, ativo: true, sel: -1, gestos: false, prep: false, lugar: null };
const mapa = {
  cena(c) { ultimo.cena = c; vivo?.cena(c); },
  ativo(v) { ultimo.ativo = v; vivo?.ativo(v); },
  lugar(l) { ultimo.lugar = l; vivo?.lugar(l); },
  selecionar(i) { ultimo.sel = i; if (i >= 0) montarDepois(); vivo?.selecionar(i); },
  preparar(v) { ultimo.prep = v; vivo?.preparar(v); },
  gestos(v) { ultimo.gestos = v; vivo?.gestos(v); },
  destacar(k) { vivo?.destacar(k); },
};
const soFoto = $('mapa').clientWidth < 860 && !calmo;   // o mesmo teste de mapa.js (FOTO); a foto da cidade já vem no HTML (.mapa-fotos)
function abrirMapa() {
  buscando ??= import('./mapa.js?v=20261230a').then(({ criarMapa }) => {
    vivo = criarMapa($('mapa'), geo, rotas, {
      redes: dados.redes.map((r, k) => ({ id: r.id, nome: nomes[k] })), lojas: lojasNoMapa(rotas, dados),
      var: normal(vars), ordem: i => redesDe(i).ordem, preco: (i, k) => (redesDe(i).totais[k] == null ? null : reais(redesDe(i).totais[k])),
      tipo: k => tipoDe(dados.redes[k]),
      vencedoras: i => GRUPOS.map(([tipo]) => redesDe(i).melhorPor[tipo]).filter(k => k != null),   // a mais barata de cada grupo; a primeira é a dos supermercados
    }, { calmo, foto: naTela });
    ligarMapa(vivo);
    vivo.ativo(ultimo.ativo);
    if (ultimo.cena) vivo.cena(ultimo.cena);
    if (ultimo.lugar) vivo.lugar(ultimo.lugar);
    if (ultimo.sel >= 0) vivo.selecionar(ultimo.sel);
    if (ultimo.gestos) vivo.gestos(true);
    if (ultimo.prep) vivo.preparar(true);
  }).catch(erro => {
    console.warn('Mapa indisponível neste navegador.', erro);
    document.documentElement.classList.add('sem-mapa');
  });
  return buscando;
}
// Celular: onde cada lugar aparece na foto da cidade (assets/mapa/celular-cidade.jpg), para o mapa ao vivo nascer exatamente
// igual à foto e a troca não se notar (ver comoAFoto em mapa.js). FOTO_H leva a longitude e a latitude (em Mercator) ao ponto
// da foto (em larguras da foto); foi tirada da câmera que desenhou a foto (giro -8, inclinação 38). Se a foto mudar, refazer.
const FOTO_H = [0.679026, -0.161981, -1.06847, 0.0563674, 0.401075, 5.40048, -0.0183438, -0.130523];
function naFoto(lon, lat) {
  const x = ((lon + 180) / 360 - 0.37) * 1000, f = lat * Math.PI / 180;
  const y = ((1 - Math.log(Math.tan(f) + 1 / Math.cos(f)) / Math.PI) / 2 - 0.58) * 1000;
  const [a, b, c, d, e, g, h, k] = FOTO_H, w = h * x + k * y + 1;
  return [(a * x + b * y + c) / w, (d * x + e * y + g) / w];
}
// o ponto na tela (x, y) e quantos pixels tem 0,01 grau ali (esc), com a foto no lugar do celular.css
function naTela(lon, lat) {
  const caixa = document.querySelector('.mapa-fotos'), W = caixa.clientWidth, H = caixa.clientHeight;
  const [u, v] = naFoto(lon, lat), [u2, v2] = naFoto(lon + 0.01, lat);
  return { lon, lat, x: u * W, y: 0.13 * H - 0.2077 * innerWidth + v * W, esc: Math.hypot(u2 - u, v2 - v) * W };
}
// Celular: montar o mapa ao vivo trava a tela por um instante (no celular, até mais de 1 s). Pedido do autor em 11/12/2026
// ("tente deixar a animação pelo menos igual ao computador"): o mapa ao vivo é montado assim que a pessoa toca no campo do CEP
// (enquanto ela digita) e fica desenhado embaixo da foto da cidade, igual a ela. Ao apertar "Ver meu bairro" já é o mapa de
// verdade que voa até o bairro, como no computador. Se o CEP chegar antes de o mapa ficar pronto, a foto espera parada.
let baixou = false, parado = 0;
function baixarMapa() {
  if (baixou) return;
  baixou = true;
  const l = (rel, href, as, cors) => { const e = document.createElement('link'); e.rel = rel; e.href = href; if (as) e.as = as; if (cors) e.crossOrigin = 'anonymous'; document.head.append(e); };
  l('preconnect', 'https://tiles.openfreemap.org', '', 1);
  l('preload', 'assets/vendor/maplibre-gl.js', 'script');
  l('modulepreload', 'assets/js/mapa.js?v=20261230a');
  l('preload', 'assets/mapa-estilo.json', 'fetch', 1);
}
function montarDepois() { clearTimeout(parado); abrirMapa(); }
function ligarMapa(m) {
  m.aoPronto(() => {
    // no celular quem aparece é a foto da cidade, que se desfaz por cima do mapa ao vivo (ver celular.css): sem fade aqui
    if (calmo || soFoto) gsap.set('#mapa', { autoAlpha: 1 });
    else gsap.fromTo('#mapa', { autoAlpha: 0, scale: 1.03 }, { autoAlpha: 1, scale: 1, duration: 0.8, ease: 'power2.out', clearProps: 'transform' });   // era 1,8 s: o mapa parecia chegar atrasado
  });
  const dica = $('dica');
  let dicaDe = -2;
  // cada distrito com o seu nome (pedido em 15/12/2026); os preços são os do ponto de coleta dele, e a dica diz qual
  m.aoPassar((hover, pt, distrito) => {
    const chave = hover >= 0 ? distrito ?? hover : -1;
    if (chave !== dicaDe) {
      dicaDe = chave;
      dica.classList.toggle('on', hover >= 0);
      if (hover >= 0) {
        const r = redesNoLugar(hover, distrito), k = r.melhor, l = nomeDoLugar(geo, hover, distrito);
        const linha = ([tipo]) => { const j = r.melhorPor[tipo]; return j == null ? '' : `<span class="dica-linha"><i>${tipo[0].toUpperCase() + tipo.slice(1)}</i><strong>${nomes[j]}</strong> ${reais(r.totais[j])}</span>`; };
        dica.innerHTML = `<b>${l.nome}</b>${k == null ? '' : `<span class="dica-rot">Mais baratos${l.outro ? `, preços de ${l.coleta}` : ''}</span>${GRUPOS.map(linha).join('')}`}<small>Clique para ver todos</small>`;
      }
    }
    if (hover >= 0 && pt) dica.style.transform = `translate(${pt.x + 16}px,calc(${pt.y - 14}px - 100%))`;
  });
  // quando o mapa decide a rede mais barata, a linha dela na lista responde
  m.aoMudar(({ fase }) => {
    if (fase !== 'veredito' || calmo || $('resultado').hidden) return;
    gsap.fromTo('#redesLista .melhor .val', { scale: 1 }, { scale: 1.12, duration: 0.25, ease: 'power2.out', yoyo: true, repeat: 1, transformOrigin: '100% 50%' });
  });
}
if (!soFoto) abrirMapa();
else {
  ['pointerdown', 'focusin', 'input'].forEach(tipo => $('cepForm').addEventListener(tipo, () => {
    baixarMapa();
    mapa.preparar(true);
    clearTimeout(parado);
    if (!buscando) parado = setTimeout(abrirMapa, 350);   // depois de o teclado abrir
  }));
  // saiu do campo sem pedir o bairro: o mapa ao vivo sai da página de novo (no iPhone ele segurava a rolagem; ver aoVivo)
  $('cepForm').addEventListener('focusout', () => setTimeout(() => {
    if (!estado.cepDado && !$('cepForm').contains(document.activeElement)) mapa.preparar(false);
  }, 1500));
}

// ---------- o primeiro capítulo sobe só pelo espaço vazio que sobra no fim da abertura (nunca cobre o que está lá)
{
  const abre = document.querySelector('.abre'), cap1 = document.querySelector('.cap[data-cap="1"]');
  const medir = () => {
    if (!abre || !cap1) return;
    // posições de layout (offsetTop), que não mudam com os transforms da animação de saída da abertura
    const fimDaAbertura = abre.offsetTop + abre.offsetHeight;
    const fimDoConteudo = Math.max(...[...abre.children].filter(c => c.offsetParent !== null).map(c => c.offsetTop + c.offsetHeight));
    const vazio = fimDaAbertura - fimDoConteudo - 56;           // 56 px é o respiro de baixo da própria abertura
    const sobe = Math.max(0, Math.min(vazio - 56, innerHeight * 0.4));   // deixa 56 px de folga e nunca sobe mais que 40% da tela
    const novo = '-' + Math.round(sobe) + 'px';
    if (cap1.style.marginTop !== novo) { cap1.style.marginTop = novo; clearTimeout(medir.t); medir.t = setTimeout(() => ScrollTrigger.refresh(), 120); }
  };
  // no celular o capítulo não sobe (celular.css zera essa margem) e medir aqui recalculava o scroll no meio da primeira
  // rolagem (quando a barra do navegador some), o que fazia a página parar
  if (abre && cap1 && !celularLeve) {
    const ro = new ResizeObserver(medir);
    ro.observe(abre); [...abre.children].forEach(c => ro.observe(c));
    addEventListener('resize', medir);
    document.fonts.ready.then(medir);
    medir();
  }
}

// ---------- o scroll troca a cena do mapa
const passos = [...document.querySelectorAll('#trilha li')];
// nos capítulos (cartões sobre o mapa) o véu branco fica mais fraco: o mapa aparece mais atrás dos cartões (ver etiqueta.css)
const cena = c => { mapa?.cena(c); passos.forEach((li, k) => li.classList.toggle('on', k === c - 1)); document.documentElement.classList.toggle('nos-capitulos', c > 0); };
ScrollTrigger.create({ trigger: '.abre', start: 'top bottom', end: 'bottom 50%', onToggle: s => s.isActive && cena(0) });
gsap.utils.toArray('.cap').forEach((cap, k) => {
  ScrollTrigger.create({ trigger: cap, start: 'top 50%', end: 'bottom 50%', onToggle: s => s.isActive && cena(k + 1) });
});
ScrollTrigger.create({ trigger: '.cena', start: 'top bottom', end: 'bottom top', onToggle: s => mapa?.ativo(s.isActive) });

// ---------- gráfico: índice local contra o IPCA
const svg = $('grafico'), L = 6, R = 432, T = 16, B = 262;
const series = dados.pontos.map(p => p.serie);
const ipcaSaiu = ipcaDoPeriodo(dados).saiu;
if (!ipcaSaiu && $('ipcaFalta')) { const I = ipcaDoPeriodo(dados); $('ipcaFalta').textContent = ` O IPCA de ${I.falta} ainda não saiu` + (I.ultimo ? `; o mais recente, de ${I.ultimo.mes}, foi de ${I.ultimo.pct > 0 ? '+' : ''}${pct(I.ultimo.pct, 2)}%.` : '.'); }   // sem nenhum mês do IPCA publicado no período, a linha dele não aparece (25/12/2026)
const tudo = [...series.flat(), ...(ipcaSaiu ? dados.ipca : [])], y0 = Math.floor(Math.min(...tudo)) - 0.5, y1 = Math.ceil(Math.max(...tudo)) + 0.5;
const X = i => L + (R - L) * i / Math.max(1, dados.datas.length - 1), Y = v => B - (B - T) * (v - y0) / (y1 - y0);
const caminho = s => s.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
const mes = d => new Date(d + 'T12:00').toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('. de ', ' ').replace('.', '');
let g = '';
for (let v = Math.ceil(y0); v <= y1; v += 2) g += `<line x1="${L}" x2="${R}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(22,22,26,.08)" stroke-width="1"/><text x="${R + 86}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
g += `<text x="${L}" y="${B + 24}">${mes(dados.datas[0])}</text><text x="${R}" y="${B + 24}" text-anchor="end">${mes(dados.datas.at(-1))}</text>`;
if (ipcaSaiu) g += `<path class="tr" d="${caminho(dados.ipca)}" fill="none" stroke="#7C818B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/>`;
g += `<path class="tr" id="trSel" d="${caminho(series[0])}" fill="none" stroke="#F26A0F" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/>`;
g += `<g class="fim">${ipcaSaiu ? `<circle cx="${R}" cy="${Y(dados.ipca.at(-1))}" r="5" fill="#7C818B" stroke="#FFFFFF" stroke-width="2.5"/>` : ''}<circle id="bolaSel" cx="${R}" r="5" fill="#F26A0F" stroke="#FFFFFF" stroke-width="2.5"/><text class="rot" id="rotSel" x="${R + 12}" style="fill:#F26A0F"></text>${ipcaSaiu ? `<text class="rot" x="${R + 12}" y="${Y(dados.ipca.at(-1)) + 5}" style="fill:#7C818B">IPCA</text>` : ''}</g>`;
svg.innerHTML += g;
function destacar(i) {
  $('trSel').setAttribute('d', caminho(series[i]));
  const rot = $('rotSel'), yv = Y(series[i].at(-1)), yi = ipcaSaiu ? Y(dados.ipca.at(-1)) : -999;
  rot.textContent = estado.cepDado && i === estado.ponto ? nomeDoLugar(geo, i, estado.distrito).nome : curto(geo.pontos[i].bairro);
  rot.setAttribute('y', Math.abs(yv - yi) < 16 ? yi + (yv <= yi ? -13 : 23) : yv + 5);
  $('bolaSel').setAttribute('cy', yv);
}
// no celular o gráfico já vem desenhado (nada se mexe ao rolar)
if (!celularLeve) gsap.set('#grafico .tr', { strokeDasharray: '1 2' });

// ---------- movimento dos capítulos (só para quem não pediu "reduzir movimento")
const mm = gsap.matchMedia();
mm.add('(prefers-reduced-motion: no-preference)', () => {
  // no celular a rolagem tem prioridade: nada fica preso a ela quadro a quadro (scrub)
  const leve = matchMedia('(max-width: 860px)').matches;
  // o texto da abertura sobe e apaga enquanto o primeiro capítulo chega
  if (!leve) gsap.to('.abre > *:not(.media)', { y: -70, autoAlpha: 0, ease: 'none', stagger: 0.02, scrollTrigger: { trigger: '.abre', start: 'bottom 88%', end: 'bottom 38%', scrub: true } });
  // trilha lateral: mostra em qual dos três capítulos a leitura está
  if (!leve) gsap.fromTo('#trilha', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, scrollTrigger: { trigger: '#como', start: 'top 70%', endTrigger: '#inflacao', end: 'bottom 60%', toggleActions: 'play reverse play reverse' } });
  if (!leve) gsap.fromTo('#trilha i', { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '#como', start: 'top 50%', endTrigger: '#inflacao', end: 'bottom 50%', scrub: 0.4 } });
  if (!leve) gsap.utils.toArray('.cap').forEach(cap => {   // no celular o cartão já entra pela revelação comum (uma animação só)
    const caixa = cap.querySelector('.cap-caixa');
    gsap.timeline({ scrollTrigger: { trigger: cap, start: 'top 68%', end: 'bottom 30%', toggleActions: 'play reverse play reverse' } })
      .from(caixa, { autoAlpha: 0, y: 56, duration: 0.8 })
      .from(caixa.children, { autoAlpha: 0, y: 18, duration: 0.6, stagger: 0.07 }, '<0.12');
  });
  // as quatro etiquetas de números caem uma depois da outra: queda com quique, achatam ao bater (squash), o furo "estoura" e o texto chega depois.
  // Só vertical, sem girar. Acontece toda vez que a faixa entra na tela (ao abrir a página e ao rolar de volta até ela).
  const etiquetas = gsap.utils.toArray('.faixa-numeros > div');
  gsap.set(etiquetas, { autoAlpha: 0 });
  const faixa = document.querySelector('.faixa-numeros');
  const linhasDoTempo = [];
  const zerarFaixa = () => {
    linhasDoTempo.splice(0).forEach(t => t.kill());
    etiquetas.forEach(el => { gsap.set([el, el.querySelector('span')], { clearProps: 'all' }); el.classList.remove('pousou'); });
    gsap.set(etiquetas, { autoAlpha: 0 });
    faixa.classList.add('entrando');
  };
  zerarFaixa();
  const tocarFaixa = () => {
    zerarFaixa();
    let faltam = etiquetas.length;
    etiquetas.forEach((el, k) => {
      const rotulo = el.querySelector('span');
      const limpar = () => { gsap.set([el, rotulo], { clearProps: 'all' }); el.classList.remove('pousou'); if (--faltam === 0) faixa.classList.remove('entrando'); };
      const tl = gsap.timeline({ delay: leve ? 0.05 + k * 0.1 : 0.15 + k * 0.16, onComplete: limpar });
      if (leve) tl.timeScale(1.35);   // no celular a queda é mais curta (pedido em 08/12/2026)
      linhasDoTempo.push(tl);
      tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: 'power1.out' }, 0)
        .fromTo(el, { y: -110 }, { y: 0, duration: 1.15, ease: 'bounce.out' }, 0)                                   // a queda: acelera e quica
        .fromTo(rotulo, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' }, 0.5)       // o texto chega depois (follow through)
        .add(() => el.classList.add('pousou'), 0.4)                                                                      // furo estoura e o brilho cruza
        .fromTo(el, { scaleY: 1, scaleX: 1, transformOrigin: '50% 100%' }, { scaleY: 0.9, scaleX: 1.04, duration: 0.07, ease: 'power2.out' }, 0.4)   // squash no primeiro impacto
        .to(el, { scaleY: 1, scaleX: 1, duration: 0.65, ease: 'elastic.out(1, 0.4)' }, 0.47);                         // e volta com mola
    });
  };
  // no celular (pedido em 08/12/2026) elas também caem, mas uma vez só: depois ficam no lugar e a rolagem segue lisa
  const io = aoAparecer(faixa, () => { tocarFaixa(); if (leve) io?.disconnect(); }, () => { if (!leve) zerarFaixa(); }, { margem: '0px 0px -12% 0px' });
  // as linhas do gráfico se desenham com o scroll
  if (!leve) gsap.timeline({ scrollTrigger: { trigger: '#inflacao', start: 'top 55%', end: 'center 42%', scrub: 0.7 } })
    .fromTo('#grafico .tr', { strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: 'none', duration: 1, stagger: 0.012 })
    .fromTo('#grafico .fim', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.12, ease: 'none' });
});

const efeitoBotao = {};   // preenchido logo abaixo: ok() = salto, anel e faíscas; erro() = o botão balança de um lado para o outro ("uh, uh")
// ---------- botão "Ver meu bairro": com o CEP certo, o botão salta, um anel grande sai dele e faíscas voam em arco
{
  const botaoCep = document.querySelector('#cepForm button[type="submit"]');
  const rand = (a, b) => a + Math.random() * (b - a);
  function faiscas() {
    const host = botaoCep.closest('.cep-linha'); if (!host) return;
    const hb = host.getBoundingClientRect(), bb = botaoCep.getBoundingClientRect();
    const cx = bb.left - hb.left + bb.width / 2, cy = bb.top - hb.top + bb.height / 2, n = 16;
    const cores = ['#F26A0F', '#2448E0', '#FFB27A', '#16161A'];
    for (let k = 0; k < n; k++) {
      const f = document.createElement('i');
      f.className = 'faisca'; f.style.left = cx + 'px'; f.style.top = cy + 'px';
      f.style.background = cores[k % cores.length]; f.style.borderRadius = k % 3 ? '50%' : '2px';
      f.style.width = f.style.height = rand(6, 10) + 'px';
      host.append(f);
      const ang = (k / n) * Math.PI * 2 + rand(-0.25, 0.25), dist = rand(70, 150);
      // em x a faísca desacelera; em y sobe e depois cai com gravidade: juntos fazem um arco
      gsap.timeline({ onComplete: () => f.remove() })
        .fromTo(f, { scale: 0, autoAlpha: 1 }, { scale: 1, duration: 0.15, ease: 'power2.out' }, 0)
        .to(f, { x: Math.cos(ang) * dist, duration: 0.85, ease: 'power2.out' }, 0)
        .to(f, { y: Math.sin(ang) * dist * 0.7 - 34, duration: 0.32, ease: 'power2.out' }, 0)
        .to(f, { y: '+=' + rand(70, 110), duration: 0.55, ease: 'power2.in' }, 0.32)
        .to(f, { autoAlpha: 0, scale: 0.3, duration: 0.3, ease: 'power1.in' }, 0.6);
    }
  }
  efeitoBotao.ok = () => {
    if (!botaoCep) return;
    botaoCep.classList.remove('pulsa'); void botaoCep.offsetWidth; botaoCep.classList.add('pulsa');
    setTimeout(() => botaoCep.classList.remove('pulsa'), 900);   // garante que o anel não fica preso se a animação for interrompida
    if (calmo) return;
    faiscas();
  };
  efeitoBotao.erro = () => chacoalhar(botaoCep);   // CEP inválido: nada de festa, o botão chacoalha dizendo "não" (em todo clique)
  botaoCep?.addEventListener('click', () => {   // aperta e volta com mola (só quando a espera de 10 s acabou)
    if (calmo || !espera.livre()) return;
    gsap.fromTo(botaoCep, { scale: 0.93 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1, 0.35)', clearProps: 'transform' });
  });
  botaoCep?.addEventListener('animationend', e => { if (e.animationName === 'anel-botao') botaoCep.classList.remove('pulsa'); });
  botaoCep?.addEventListener('animationcancel', () => botaoCep.classList.remove('pulsa'));
}

// ---------- a troca da tela de abertura para a tela do resultado
// Antes o texto e a etiqueta sumiam de uma vez e tudo pulava de lugar. Agora é uma coreografia:
//  1. saída: a etiqueta da cesta cai para fora (squash) e o texto sobe e some (ease-out: sai rápido)
//  2. troca de layout com FLIP: o formulário e o título começam onde estavam e deslizam (slow in, slow out) até o novo lugar
//  3. entrada: o card do resultado sobe de baixo com mola (follow through), as linhas chegam em fila e o selo "mais barata" estoura (secondary action)
function flip(elementos, mudar) {
  const antes = elementos.map(el => el.getBoundingClientRect().top);
  mudar();
  elementos.forEach((el, k) => {
    const dy = antes[k] - el.getBoundingClientRect().top;
    if (Math.abs(dy) > 1) gsap.fromTo(el, { y: dy }, { y: 0, duration: 0.75, ease: 'power3.inOut', clearProps: 'transform' });
  });
}
function transicaoParaResultado() {
  const res = $('resultado'), tit = document.querySelector('.abre .titulo'), form = $('cepForm'), lide = $('lide'), media = $('media');
  // no celular o resultado ocupa a tela com o mapa: o título, o CEP e a etiqueta somem (ver celular.css) e a página volta ao topo
  const movel = matchMedia('(max-width: 860px)').matches, sobre = document.querySelector('.abre .sobre');
  if (movel) irPara(0, { immediate: true, force: true }); else if (scrollY > innerHeight * 0.3) irPara(0);
  gsap.timeline()
    .to(media, { y: 52, scaleY: 0.9, scaleX: 1.03, autoAlpha: 0, duration: 0.36, ease: 'power2.out', transformOrigin: '50% 100%' }, 0)
    .to(lide, { y: -16, autoAlpha: 0, duration: 0.28, ease: 'power2.out' }, 0.04)
    .to(movel ? [sobre, tit, form] : [], { y: -12, autoAlpha: 0, duration: 0.26, ease: 'power2.out', stagger: 0.02 }, 0)
    .add(() => {
      const mudar = () => { res.hidden = false; document.documentElement.classList.add('com-resultado'); mapa?.gestos(true); };
      if (movel) { mudar(); gsap.set([tit, form, sobre], { clearProps: 'transform,opacity,visibility' }); }
      else {
        flip([tit, form], mudar);
        gsap.from(tit, { autoAlpha: 0.15, duration: 0.5, ease: 'power2.out', clearProps: 'opacity,visibility' });
      }
      gsap.fromTo(res, { autoAlpha: 0, y: 90, scaleY: 0.93, transformOrigin: '50% 0%' }, { autoAlpha: 1, y: 0, scaleY: 1, duration: 0.85, ease: 'back.out(1.4)', delay: movel ? 0 : 0.1, clearProps: 'transform,opacity,visibility' });
      gsap.from(res.querySelector('header'), { autoAlpha: 0, y: 12, duration: 0.45, ease: 'power2.out', delay: 0.35, clearProps: 'all' });
      gsap.from('#redesLista li', { autoAlpha: 0, x: -20, duration: 0.5, stagger: 0.05, ease: 'power2.out', delay: 0.45, clearProps: 'transform,opacity,visibility' });
      gsap.from('#redesLista .melhor .val small', { scale: 0, duration: 0.7, ease: 'elastic.out(1, 0.5)', delay: 1.0, transformOrigin: '100% 50%', clearProps: 'transform' });
      setTimeout(remedir, 1400);
    }, 0.3);
}
function transicaoDeVolta() {
  const res = $('resultado'), tit = document.querySelector('.abre .titulo'), form = $('cepForm'), lide = $('lide'), media = $('media');
  if (matchMedia('(max-width: 860px)').matches) {
    // celular: o resultado sai e o título, o CEP e a frase voltam, um depois do outro
    const sobre = document.querySelector('.abre .sobre');
    gsap.to(res, { autoAlpha: 0, y: 30, duration: 0.25, ease: 'power2.out', onComplete: () => {
      res.hidden = true; gsap.set(res, { clearProps: 'all' });
      document.documentElement.classList.remove('com-resultado'); mapa?.gestos(false);
      gsap.set(lide, { clearProps: 'all' }); gsap.set(media, { autoAlpha: 0 });
      gsap.fromTo([sobre, tit, lide, form], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.08, ease: 'power2.out', clearProps: 'transform,opacity,visibility' });
      gsap.fromTo(media, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out', delay: 0.5 });
      setTimeout(remedir, 1200);
    } });
    return;
  }
  gsap.timeline()
    .to(res, { autoAlpha: 0, y: 40, duration: 0.28, ease: 'power2.out' }, 0)
    .add(() => {
      // só o título desliza; o formulário não passa por cima dele (ele ficaria sobre o título que cresce): some e volta já no lugar
      gsap.set(form, { autoAlpha: 0 });
      flip([tit], () => {
        res.hidden = true; gsap.set(res, { clearProps: 'all' });
        document.documentElement.classList.remove('com-resultado');
        gsap.set(lide, { clearProps: 'all' });
        gsap.set(media, { autoAlpha: 0 });   // a etiqueta volta sozinha: o observador de tela dispara a queda dela
      });
      gsap.fromTo(lide, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out', delay: 0.25, clearProps: 'all' });
      gsap.fromTo(form, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out', delay: 0.55, clearProps: 'transform,opacity,visibility' });
      setTimeout(remedir, 1200);   // a abertura mudou de altura: os gatilhos do scroll medem de novo
    }, 0.26);
}

// ---------- CEP
// a distância do caminho que o mapa mostra: quando o mais barato de cada grupo iria pelas mesmas ruas, um deles vai por outras
// (desvios em rotas.json) e a lista mostra a distância desse caminho
function kmNoMapa(i, k) {
  const rota = rotaDe(i, k), ganham = GRUPOS.map(([tipo]) => redesDe(i).ordem.find(j => tipoDe(dados.redes[j]) === tipo)).filter(j => j != null);
  const outro = ganham.includes(k) ? ganham.find(j => j !== k) : null;
  return (outro != null && rota.desvios?.[dados.redes[outro].id]) ? rota.desvios[dados.redes[outro].id].km : rota.km;
}
// viaCep: veio do CEP (com o distrito da pessoa); sem ele, veio do mapa (o distrito é o do próprio ponto de coleta)
// As rotas saem do distrito (assets/rotas-distritos/): espera o arquivo dele chegar antes de desenhar (é pequeno).
let vezDeEscolher = 0;
async function escolher(i, viaCep, distrito = null) {
  const vez = ++vezDeEscolher, d = distrito || distritoDoPonto(geo, i);
  const rotasLugar = await rotasDoDistrito(d, rotas);
  if (vez !== vezDeEscolher) return;   // outro CEP chegou enquanto este esperava
  estado.ponto = i; estado.cepDado = true;
  estado.distrito = d; estado.rotasLugar = rotasLugar;
  guarda.gravar('ponto', i); guarda.gravar('distrito', estado.distrito);
  const p = geo.pontos[i], r = redesDe(i), lugar = nomeDoLugar(geo, i, estado.distrito);
  $('resBairro').textContent = lugar.nome;
  // dois grupos, cada um com o seu mais barato: supermercados e atacarejos (o "?" explica o que é atacarejo)
  $('redesLista').innerHTML = GRUPOS.map(([tipo, titulo]) => {
    const ks = r.ordem.filter(k => tipoDe(dados.redes[k]) === tipo);
    if (!ks.length) return '';
    const ajuda = tipo === 'atacarejo'
      ? '<button type="button" class="ajuda" aria-expanded="false" aria-controls="ajudaAtacarejo" aria-label="O que é atacarejo?">?</button>' : '';
    const texto = tipo === 'atacarejo'
      ? '<p class="ajuda-texto" id="ajudaAtacarejo" hidden>Vendem em volume, com menos marcas e menos atendimento. Por isso quase sempre saem mais baratos e ficam à parte.</p>' : '';
    // a bolinha e o mais barato do grupo têm a cor da rota no mapa: supermercado laranja, atacarejo azul
    return `<div class="grupo-redes ${tipo}"><h3 id="g-${tipo}"><i class="cor-grupo" aria-hidden="true"></i>${titulo}${ajuda}</h3>${texto}<ol class="redes" aria-labelledby="g-${tipo}">${ks.map((k, pos) => {
      const rota = rotaDe(i, k), loja = rota && rotas.lojas[rota.loja], dif = r.totais[k] - r.totais[ks[0]];
      const onde = rota ? `<b>${kmNoMapa(i, k).toLocaleString('pt-BR')} km</b>${loja.end ? ' · ' + loja.end.split(',')[0] : ''}` : 'Sem loja no mapa';
      return `<li class="${pos ? '' : 'melhor'}" data-k="${k}"><span class="pos">${String(pos + 1).padStart(2, '0')}</span><div><span class="nome">${nomes[k]}</span><span class="onde">${onde}</span></div><span class="val">${reais(r.totais[k])}<small>${pos ? '+ ' + reais(dif) : 'mais barata'}</small></span></li>`;
    }).join('')}</ol></div>`;
  }).join('');
  $('resLegenda').hidden = !GRUPOS.every(([tipo]) => r.melhorPor[tipo] != null);   // só com os dois grupos no bairro
  // o distrito da pessoa sem ponto de coleta: os preços são do ponto mais perto, e a nota diz qual
  // as redes com preço por loja usam a loja que atende o distrito (mapa das lojas); a nota diz qual
  const lojas = lojasDoLugar(dados, estado.distrito), outras = lojas.redes.length ? 'Nas outras redes, os preços' : 'Os preços';
  $('resNota').textContent = lugar.outro
    ? `${viaCep ? 'Seu CEP fica em' : 'Você escolheu'} ${lugar.nome}. As rotas saem de lá. ${lojas.texto ? lojas.texto + ' ' : ''}${outras} são do ponto de coleta mais perto, em ${lugar.coleta}: ${p.rua}, ${p.cep}.`
    : `${viaCep ? 'Bairro do seu CEP' : 'Bairro escolhido no mapa'}: ${p.rua}, ${p.cep}.${lojas.texto ? ' ' + lojas.texto : ''}`;
  const novo = $('resultado').hidden;
  if (novo && !calmo) transicaoParaResultado();
  else {
    $('resultado').hidden = false;
    document.documentElement.classList.add('com-resultado');
    if (!calmo) gsap.from('#redesLista li', { autoAlpha: 0, x: -14, duration: 0.5, stagger: 0.05 });
  }
  mapa.lugar(rotasLugar ? { ponto: i, nome: lugar.nome, distrito: estado.distrito, lat: rotasLugar.lat, lon: rotasLugar.lon, redes: rotasLugar.redes } : null);
  mapa?.selecionar(i);
  destacar(i);
  atualizarCupom();
  remedir();
  if (scrollY > innerHeight * 0.3) irPara(0);
}
$('voltar').addEventListener('click', () => {
  // volta ao topo antes de tudo: com a página rolada, o texto da abertura (que sobe e apaga ao rolar) ficava num meio-termo
  // e o título e o formulário terminavam um em cima do outro
  if (scrollY > 2) irPara(0, { immediate: true, force: true });
  mapa?.selecionar(-1);
  estado.cepDado = false;
  if (calmo) { $('resultado').hidden = true; document.documentElement.classList.remove('com-resultado'); }
  else transicaoDeVolta();
  atualizarCupom();
  remedir();
  setTimeout(remedir, 1100);   // de novo depois que o layout da abertura voltou
});
$('redesLista').addEventListener('click', e => {
  const b = e.target.closest('.ajuda');
  if (!b) return;
  const p = $(b.getAttribute('aria-controls')), abrir = p.hidden;
  p.hidden = !abrir; b.setAttribute('aria-expanded', abrir);
  if (abrir && !calmo) gsap.from(p, { autoAlpha: 0, y: -4, duration: 0.2, ease: 'power2.out', clearProps: 'all' });
});
$('redesLista').addEventListener('pointerover', e => { const li = e.target.closest('li'); if (li) mapa?.destacar(+li.dataset.k); });
$('redesLista').addEventListener('pointerleave', () => mapa?.destacar(-1));
ligarCep(geo, $('cepForm'), $('cep'), $('cepMsg'), (i, cep, distrito) => { registrar('cep', { ponto: geo.pontos[i].id }); return escolher(i, true, distrito); });

// o campo de CEP vira 8 caixinhas (cep-caixas.js); o #cep de verdade continua por baixo
const cepCodigo = caixasDoCep({ form: $('cepForm'), campo: $('cep'), msg: $('cepMsg'), aoAcertar: () => efeitoBotao.ok(), aoErrar: () => efeitoBotao.erro() });
$('mapa').addEventListener('ponto', e => escolher(e.detail.ponto ?? e.detail, false, e.detail.distrito));

// ---------- compartilhar o resultado do CEP e salvar como foto
{
  const resumo = () => {
    const i = estado.ponto, r = redesDe(i), bairro = nomeDoLugar(geo, i, estado.distrito).nome, k = r.melhor;
    const maior = Math.max(...r.ordem.map(j => r.totais[j]));
    const dia = new Date(dados.datas.at(-1) + 'T12:00').toLocaleDateString('pt-BR');
    return { i, r, bairro, k, maior, dia };
  };
  $('resCompartilhar')?.addEventListener('click', () => {
    const { r, bairro, k } = resumo();
    const s = r.melhorPor.supermercado, a = r.melhorPor.atacarejo, de = j => `no ${nomes[j]} (${reais(r.totais[j])})`;
    const onde = s != null && a != null ? `sai mais barata ${de(s)} entre os supermercados e ${de(a)} entre os atacarejos` : `sai mais barata ${de(k)}`;
    compartilhar({ titulo: `Onde é mais barato em ${bairro}`, texto: `Em ${bairro}, a mesma cesta de ${n} itens ${onde}. Veja o seu bairro:` });
  });
  $('resFoto')?.addEventListener('click', () => {
    const solta = ocupado($('resFoto'), 'Preparando');   // na hora do toque (a imagem leva um instante para ficar pronta)
    const { r, bairro, k, maior, dia } = resumo();
    // igual à tela: supermercados e atacarejos em dois grupos, cada um com o seu mais barato; o destaque é o dos supermercados
    const grupos = GRUPOS.map(([tipo, titulo]) => [titulo, r.ordem.filter(j => tipoDe(dados.redes[j]) === tipo), tipo]).filter(([, js]) => js.length);
    const s = r.melhorPor.supermercado ?? k, conta = (t, um, varios) => { const q = r.ordem.filter(j => tipoDe(dados.redes[j]) === t).length; return `${q} ${q === 1 ? um : varios}`; };
    salvarFoto({
      titulo: bairro, subtitulo: `Cesta de ${n} itens, preços de ${dia}`,
      destaque: { rotulo: r.melhorPor.supermercado != null ? 'Supermercado mais barato' : 'Mais barato', nome: nomes[s], valor: reais(r.totais[s]) },
      linhas: grupos.flatMap(([titulo, js, tipo]) => [{ grupo: titulo }, ...js.map((j, pos) => ({ nome: nomes[j], valor: reais(r.totais[j]), v: r.totais[j] / maior, melhor: pos === 0, azul: tipo === 'atacarejo' }))]),   // o atacarejo mais barato em azul, como no mapa
      rodape: `A mesma cesta em ${conta('supermercado', 'supermercado', 'supermercados')} e ${conta('atacarejo', 'atacarejo', 'atacarejos')}`,
    }, `preco-do-dia-a-dia-${semAcento(bairro).replace(/[^a-z0-9]+/g, '-')}.png`).then(r => solta(r === 'salva' ? 'Salva' : ''), () => solta());
  });
}

// ---------- lista de compras (o resultado completo fica em lista.html)
// a lista em cada supermercado, em barras, do mais barato ao mais caro
function desenharRanking() {
  // as redes que têm pelo menos metade da lista, do total menor ao maior (a conta justa de cesta.js); as outras ficam embaixo, à parte
  const redes = calc.porRede.filter(r => r.faltam < lista.itens.length), maior = Math.max(...redes.map(r => r.total));
  // embaixo do preço, quanto custa a mais que o mais barato do grupo; os itens que faltam vão embaixo do nome
  const linha = min => (r, pos) => `<li${r.entra ? '' : ' class="incompleta"'}>${estrela(r.rede, meuMercado())}<span>${nomes[r.k]}${r.faltam ? `<small>sem ${r.faltam} ${r.faltam > 1 ? 'itens' : 'item'}</small>` : ''}</span><span class="barra"><i style="--v:${(r.total / maior).toFixed(3)}"></i></span><span class="v">${reais(r.total)}<small>${r.entra && pos === 0 ? 'mais barato' : '+ ' + reais(r.total - min)}</small></span></li>`;
  // em dois grupos, supermercados e atacarejos, cada um com o seu mais barato em laranja
  $('rankLista').innerHTML = GRUPOS.map(([tipo, titulo]) => {
    const doTipo = redes.filter(r => tipoDe(r.rede) === tipo), entram = doTipo.filter(r => r.entra), fora = doTipo.filter(r => !r.entra);
    // grupo sem nenhuma rede com preço no ponto (na Sé, em 12/2026, nenhum atacarejo): o grupo não aparece
    if (!doTipo.length) return '';
    const min = (entram[0] ?? doTipo[0]).total, l = linha(min);
    return doTipo.length ? `<h4 class="grupo-titulo">${titulo}</h4><ol>${entram.map(l).join('')}${fora.length ? `<li class="divisa">Têm menos da metade da lista</li>${fora.map((r, i) => l(r, i + 1)).join('')}` : ''}</ol>` : '';
  }).join('');
  const barras = gsap.utils.toArray('#rankLista i'), v = (k, el) => +el.style.getPropertyValue('--v');
  if (calmo) gsap.set(barras, { scaleX: v });
  else gsap.fromTo(barras, { scaleX: 0 }, { scaleX: v, duration: 0.8, ease: 'power3.out', stagger: 0.04 });
}
const lista = criarLista(dados);
let calc = null;
// "Seu mercado": uma linha no total da lista e a dica em cima do ranking
function desenharMeu() {
  const meu = meuMercado(), c = calc && meu && contraMeu(calc, lista.itens.length, meu);
  $('rankDica').textContent = c ? `Seu mercado: ${c.r.rede.nome}. Fica guardado só neste aparelho.` : 'Marque com a estrela o mercado onde você costuma comprar.';
  $('totMeu').hidden = !c || c.semDados;
  if ($('totMeu').hidden) return;
  // caixinha embaixo do total: o nome e o total do seu mercado; embaixo, quanto custa a mais que o mais barato do grupo
  $('totMeu').innerHTML = `<span class="meu-rot">Seu mercado</span><span class="meu-linha"><b>${c.r.rede.nome}</b><b>${reais(c.r.total)}</b></span>`
    + `<span class="meu-dif">${c.eMelhor ? `É o ${tipoDe(c.r.rede)} mais barato` : `${reais(c.dif)} a mais que o ${c.alvo.rede.nome}`}</span>`;
}
function desenharCupom() {
  const tem = lista.itens.length > 0, pt = geo.pontos[estado.ponto];
  $('cupomVazio').hidden = tem;
  $('cupomTotal').hidden = !tem;
  $('rankRedes').hidden = !tem;
  // sem CEP o resultado é um exemplo: diz de que bairro são os preços e leva ao CEP do topo
  $('cupomSemCep').hidden = !tem || estado.cepDado;
  $('cupomSemCepTexto').innerHTML = `Bairro de exemplo: <b>${curto(pt.bairro)}</b>. Para ver os preços do seu bairro, digite seu CEP.`;
  if (!tem) { calc = null; return; }
  calc = calcular(dados, lista.itens, estado.ponto, estado.cepDado ? estado.distrito : null);
  // o total grande é o do supermercado mais barato; o atacarejo mais barato vem numa linha embaixo
  calc.loja = calc.melhorPor.supermercado ?? calc.melhor;
  const { loja: melhor } = calc, atac = calc.melhorPor.atacarejo;
  $('totRotulo').textContent = calc.melhorPor.supermercado ? 'Supermercado mais barato' : 'Mercado mais barato';
  $('totAtac').innerHTML = atac && atac !== melhor ? `Atacarejo mais barato: <b>${atac.rede.nome}</b>, ${reais(atac.total)}` : '';
  $('totAtac').hidden = !$('totAtac').innerHTML;
  $('totLoja').textContent = melhor.rede.nome;
  rolar($('totInt'), $('totCent'), melhor.total);
  pulo($('totInt').parentElement);   // o total "pula" quando a conta muda: feedback que mostra o que mudou
  desenharRanking();
  desenharMeu();
}
ligarEstrelas(desenharMeu);
ligarBusca(dados, lista, $('busca'), $('sugestoes'));
lista.aoMudar(desenharCupom);
const desenharItens = ligarItens(dados, lista, $('cupomItens'), (li, i, k) => {
  const el = li.querySelector('.preco-item'), v = calc?.loja.v[k];
  // sem preço nesse mercado: só um traço (o autor não quer o texto "indisponível" na lista); o leitor de tela ouve o motivo
  if (v == null) el.innerHTML = '—<span class="so-leitor">sem preço neste mercado</span>'; else el.textContent = reais(v);
  el.classList.toggle('sem', v == null);
});
const atualizarCupom = () => { desenharCupom(); desenharItens(); };
$('basica').addEventListener('click', () => lista.basica());
$('cupomIrCep').addEventListener('click', () => { irPara(0); setTimeout(() => cepCodigo.foco(), calmo ? 0 : 900); });
$('cupomData').textContent = new Date(dados.datas.at(-1) + 'T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

// ---------- partida: se a pessoa já deu o CEP numa visita anterior, o campo volta preenchido
const cepSalvo = guarda.ler('cep', ''), lugarGuardado = lugarSalvo(geo);
if (cepSalvo) { $('cep').value = cepSalvo; cepCodigo.definir(cepSalvo); }
if (lugarGuardado.ponto >= 0) { estado.ponto = lugarGuardado.ponto; estado.distrito = lugarGuardado.distrito; estado.cepDado = true; }
destacar(estado.cepDado ? estado.ponto : iMax);
atualizarCupom();
