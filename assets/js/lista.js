// Página "Sua lista": loja única mais barata, economia, trocas por produtos mais baratos, rota e tabela por produto.
import { $, gsap, ScrollTrigger, calmo, ocupado, reais, curto, rolar, carregar, guarda, ligarCep, iniciar, PREVIA, semAcento, tipoDe, GRUPOS, registrar, irPara, lugarSalvo, nomeDoLugar, rotasDoDistrito, distritoDoPonto } from './base.js?v=20261229c';
import { caixasDoCep, espera } from './cep-caixas.js?v=20261229c';
import { criarLista, calcular, lojasDoLugar, ligarBusca, ligarItens, trocas, meuMercado, estrela, ligarEstrelas, contraMeu } from './cesta.js?v=20261229c';
import { aoAparecer } from './aparecer.js?v=20261229c';
import { compartilhar, salvarFoto, desenharLista, toast, SITE } from './compartilhar.js?v=20261229c';
let gatilhoRanking = null, ultimo = null, trocasAtuais = [], calcAtual = null, melhorAtual = null;

// rotas-lojas: só a lista das lojas; os caminhos vêm do arquivo do distrito (pedido em 26/12/2026: site mais leve)
const [dados, geo, rotas] = await carregar('dados', 'geo', 'rotas-lojas');
iniciar(dados);
// aviso curto: de quando são os preços

// link recebido (lista.html?l=id,id,...): os itens entram na lista da pessoa, sem apagar o que ela já tinha
// (na primeira visita por um link, a lista começa só com os itens do link, sem a lista básica)
const url = new URL(location.href), recebidos = (url.searchParams.get('l') || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 120);
const lista = criarLista(dados, { exemplo: !recebidos.length });
{
  if (recebidos.length) {
    const n = lista.somar(recebidos);
    url.searchParams.delete('l'); history.replaceState(null, '', url);
    setTimeout(() => toast(n ? `${plural(n, 'item entrou', 'itens entraram')} na sua lista, vindos do link` : 'Esses itens já estavam na sua lista'), 600);
  }
}
const nomes = dados.redes.map(r => r.nome.replace(' Atacado', ''));
// o lugar: o ponto de coleta (de onde vêm os preços) e o distrito da pessoa (o que o CEP dela diz)
const estado = { ponto: 0, distrito: null, cepDado: false, rotasLugar: null };
const salvo = lugarSalvo(geo);
if (salvo.ponto >= 0) { estado.ponto = salvo.ponto; estado.distrito = salvo.distrito; estado.cepDado = true; }
// as rotas saem do distrito da pessoa (assets/rotas-distritos/), não do ponto de coleta (pedido em 15/12/2026); sem CEP, o
// exemplo usa o distrito do ponto de coleta (como no mapa do início). A página não espera esse arquivo (pedido em 26/12/2026:
// site mais leve): a distância e o mapa da rota entram quando ele chega, um instante depois.
let rotasChegando = true, pronta = false;
rotasDoDistrito(estado.cepDado ? estado.distrito : distritoDoPonto(geo, estado.ponto), rotas).then(rl => {
  rotasChegando = false;
  if (!estado.rotasLugar) estado.rotasLugar = rl;   // um CEP novo pode ter chegado antes
  if (pronta) desenhar();
});
$('cep').value = guarda.ler('cep', '');

const rotaDe = k => (estado.rotasLugar?.redes ?? rotas.pontos?.find(p => p.id === geo.pontos[estado.ponto].id)?.redes)?.[dados.redes[k].id];
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// ---------- mapa da rota até a loja (aparece quando o cartão entra na tela)
// O mapa (e a biblioteca MapLibre) só é baixado quando o cartão dele chega perto da tela (pedido em 08/12/2026:
// site mais leve e rápido). O cartão começa escondido enquanto a lista está vazia. Quando o mapa chega, desenha o último pedido.
let mapaRota = null, pedirMapa = () => {};
function abrirMapaRota() {
  import('./mapa-rota.js?v=20261229c').then(({ criarMapaDeRota }) => {
    mapaRota = criarMapaDeRota($('mapaRota'), geo, rotas, { calmo });
    pedirMapa();
  }).catch(erro => {
    console.warn('Mapa indisponível neste navegador.', erro);
    document.querySelector('.mapa-cartao').hidden = true;
  });
}
{
  const vigia = aoAparecer($('mapaRota'), () => { vigia?.disconnect(); abrirMapaRota(); }, () => {}, { margem: '0px 0px 100% 0px' });
  if (!vigia) abrirMapaRota();
}

function desenhar() {
  const tem = lista.itens.length > 0, pt = geo.pontos[estado.ponto];
  const lugar = estado.cepDado ? nomeDoLugar(geo, estado.ponto, estado.distrito) : { nome: curto(pt.bairro), coleta: curto(pt.bairro), outro: false };
  $('contagem').textContent = tem ? plural(lista.itens.length, 'item', 'itens') : '';
  $('ptRotulo').textContent = lugar.nome;
  $('vazio').hidden = tem;
  $('cheio').hidden = !tem;
  // sem CEP o resultado é um exemplo: diz de que bairro são os preços e leva ao campo do CEP
  $('vSemCep').hidden = estado.cepDado;
  $('vSemCepTexto').innerHTML = `Bairro de exemplo: <b>${curto(pt.bairro)}</b>. Para ver os preços do seu bairro, digite seu CEP.`;
  $('limpar').hidden = !tem;
  if (!tem) return;

  // o cartão de cima mostra o supermercado mais barato; o atacarejo mais barato vem numa linha embaixo do preço
  const calc = calcular(dados, lista.itens, estado.ponto, estado.distrito), { porRede } = calc;
  const melhor = calc.melhorPor.supermercado ?? calc.melhor, atac = calc.melhorPor.atacarejo;
  const completas = calc.completas.filter(r => tipoDe(r.rede) === tipoDe(melhor.rede)), pior = completas.at(-1);
  calcAtual = calc; melhorAtual = melhor;
  desenharMeu();
  ultimo = { porRede, melhor, itens: lista.itens.length, bairro: lugar.nome, produtos: lista.itens.map((i, n) => ({ nome: dados.produtos[i].nome, tam: `${dados.produtos[i].marca}, ${dados.produtos[i].tam}`, v: melhor.v[n] })) };   // o que os botões de compartilhar usam

  // loja única
  $('vRotulo').textContent = calc.melhorPor.supermercado ? 'Supermercado mais barato' : 'Mercado mais barato';
  $('vNome').textContent = melhor.rede.nome;
  $('vAtac').innerHTML = atac && atac !== melhor ? `Atacarejo mais barato: <b>${atac.rede.nome}</b>, ${reais(atac.total)}` : '';
  $('vAtac').hidden = !$('vAtac').innerHTML;
  rolar($('vInt'), $('vCent'), melhor.total);
  // o título de cada quadro diz contra qual mercado é a conta (pedido)
  const temPior = completas.length > 1 && pior.total > melhor.total;
  $('vEcoRot').innerHTML = `Contra o supermercado mais caro${temPior ? `: <b>${pior.rede.nome}</b>` : ''}`;
  $('vEco').innerHTML = temPior
    ? `<b>${reais(pior.total - melhor.total)} a menos</b><span>cobra ${reais(pior.total)} por esta lista</span>`
    : '<span>Nenhuma outra rede tem os mesmos itens para comparar</span>';
  const rota = rotaDe(melhor.k), loja = rota && rotas.lojas[rota.loja];
  // quando o distrito da pessoa não tem ponto de coleta, os preços e a loja são os do ponto mais perto, e o cartão diz qual
  $('vLoja').innerHTML = rota ? `<b>${rota.km.toLocaleString('pt-BR')} km de carro</b><span>${loja.end || loja.nome}</span>${lugar.outro && !estado.rotasLugar ? `<span>a partir de ${lugar.coleta}</span>` : ''}` : rotasChegando ? '<span>&nbsp;</span>' : '<span>Sem loja no mapa</span>';
  // as redes com preço por loja usam a loja que atende o distrito (mapa das lojas); o cartão diz quais
  const lojas = estado.cepDado ? lojasDoLugar(dados, estado.distrito) : { redes: [], texto: '' };
  const deLojas = lojas.redes.length ? `<span class="lojas-distrito">${lojas.texto}</span>` : '';
  $('vPonto').innerHTML = lugar.outro
    ? `<b>${lugar.nome}</b>${deLojas}<span>${lojas.redes.length ? 'Nas outras redes, preços' : 'Preços'} do ponto de coleta mais perto: ${lugar.coleta}</span>`
    : `<b>${lugar.nome}</b><span>${pt.rua}, ${pt.cep}</span>${deLojas}`;

  // trocas que baixam a conta (na loja única mais barata)
  desenharTrocas(melhor);

  // total em cada rede
  // em dois grupos, supermercados e atacarejos; a barra é medida pelo mais caro de todos, para os dois grupos se compararem
  const maior = Math.max(...porRede.map(r => r.total));
  $('ranking').innerHTML = GRUPOS.map(([tipo, titulo]) => {
    const redes = porRede.filter(r => tipoDe(r.rede) === tipo), min = (redes.find(r => r.entra) ?? redes[0])?.total;
    // embaixo do preço, quanto custa a mais que o mais barato do grupo; os itens que faltam vão embaixo do nome
    return redes.length ? `<h3 class="grupo-titulo">${titulo}</h3><ol class="ranking">${redes.map((r, pos) =>
      `<li${r.entra ? '' : ' class="parcial"'}>${estrela(r.rede, meuMercado())}<span>${r.rede.nome}${r.faltam ? `<small>${plural(r.faltam, 'falta', 'faltam')}</small>` : ''}</span><span class="barra"><i data-v="${(r.total / maior).toFixed(3)}"></i></span><span class="val">${reais(r.total)}<small>${r.entra && pos === 0 ? 'mais barato' : '+ ' + reais(r.total - min)}</small></span></li>`).join('')}</ol>` : '';
  }).join('');
  const barras = gsap.utils.toArray('#ranking i');
  if (calmo) gsap.set(barras, { scaleX: (k, el) => +el.dataset.v });
  else {
    gsap.fromTo(barras, { scaleX: 0 }, { scaleX: (k, el) => +el.dataset.v, duration: 0.9, ease: 'power3.out', stagger: 0.05, overwrite: true });
    // e de novo toda vez que o ranking volta a entrar na tela (as barras são lidas na hora, então valem para a lista de agora)
    if (!gatilhoRanking) {
      const cresce = () => gsap.to('#ranking i', { scaleX: (k, el) => +el.dataset.v, duration: 0.9, ease: 'power3.out', stagger: 0.05, overwrite: true });
      const zera = () => gsap.set('#ranking i', { scaleX: 0, overwrite: true });
      gatilhoRanking = aoAparecer($('ranking'), cresce, zera, { margem: '0px 0px -12% 0px' });
    }
  }

  // produto por produto, na ordem das redes do total
  const ordem = porRede.map(r => r.k);
  const linhas = lista.itens.map((i, q) => {
    const p = dados.produtos[i], v = ordem.map(k => porRede.find(r => r.k === k).v[q]), menor = Math.min(...v.filter(x => x != null));
    return `<tr><th scope="row"><a class="nome-link" href="produto.html?p=${p.id}${PREVIA ? '&previa' : ''}">${p.nome}</a><small>${p.marca}, ${p.tam}</small></th>${v.map(x => (x == null ? '<td class="sem" title="indisponível nesta rede">—<span class="so-leitor">indisponível nesta rede</span></td>' : `<td${x === menor ? ' class="menor"' : ''}>${reais(x).replace('R$', '').trim()}</td>`)).join('')}</tr>`;
  }).join('');
  $('tabela').innerHTML = `<thead><tr><th scope="col">Produto</th>${ordem.map((k, c) => `<th scope="col"${c ? '' : ' class="menor"'}>${nomes[k]}</th>`).join('')}</tr></thead><tbody>${linhas}</tbody>
    <tfoot><tr><th scope="row">Total</th>${porRede.map((r, c) => `<td${c ? '' : ' class="menor"'}>${reais(r.total).replace('R$', '').trim()}${r.faltam ? `<small>${plural(r.faltam, 'falta', 'faltam')}</small>` : ''}</td>`).join('')}</tr></tfoot>`;

  // mapa: o caminho até a loja única mais barata
  pedirMapa = () => {
    if (!mapaRota) return;
    const mostra = [{ k: melhor.k, nome: nomes[melhor.k] }];
    const rl = estado.rotasLugar, origem = rl && { nome: lugar.nome, lat: rl.lat, lon: rl.lon, redes: rl.redes };
    const feitas = mapaRota.mostrar(estado.ponto, mostra.map(m => ({ ...m, id: dados.redes[m.k].id })), origem);
    $('mapaNota').textContent = feitas
      ? `Caminho de carro do bairro até a loja mais perto ${mostra.length > 1 ? 'de cada rede. Em laranja, a loja única mais barata' : `do ${melhor.rede.nome}`}.`
      : 'Não há loja dessa rede no mapa perto deste bairro.';
  };
  pedirMapa();
  if (!matchMedia('(max-width: 860px)').matches || scrollY < 2) ScrollTrigger.refresh();   // no celular, remedir no meio da rolagem fazia a página parar
}

ligarBusca(dados, lista, $('busca'), $('sugestoes'));
ligarItens(dados, lista, $('itens'));
lista.aoMudar(desenhar);
ligarEstrelas(() => { if (calcAtual) desenharMeu(); });
$('vIrCep').addEventListener('click', () => {
  $('cepForm').scrollIntoView({ behavior: calmo ? 'auto' : 'smooth', block: 'center' });
  cepCodigo.foco();   // o campo de verdade fica escondido atrás das 8 caixinhas: o foco vai para a primeira caixa vazia
});
document.addEventListener('click', e => {
  if (!e.target.closest('#vEscolher')) return;
  // abre "Total em cada rede" e rola pela rolagem suave do site (scrollIntoView brigava com ela e às vezes não rolava),
  // parando logo abaixo do menu fixo do topo, para o primeiro mercado não ficar escondido atrás dele
  const d = $('ranking').closest('details'); d.open = true;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const menu = Math.max(0, document.querySelector('.topo')?.getBoundingClientRect().bottom ?? 0);
    // posição de verdade do painel: tira o deslocamento da animação de entrada (data-surge), que ainda pode estar no meio
    const sobe = new DOMMatrixReadOnly(getComputedStyle(d).transform === 'none' ? undefined : getComputedStyle(d).transform).m42;
    const alvo = d.getBoundingClientRect().top + scrollY - sobe - menu - 16;
    irPara(Math.max(0, alvo), { immediate: calmo, duration: 1 });
  }));
});
$('basica').addEventListener('click', () => lista.basica());
$('basica2').addEventListener('click', () => lista.basica());
$('limpar').addEventListener('click', () => lista.limpar());
let vezDoCep = 0;
ligarCep(geo, $('cepForm'), $('cep'), $('cepMsg'), async (i, cep, distrito) => {
  registrar('cep', { ponto: geo.pontos[i].id });
  const vez = ++vezDoCep, rl = await rotasDoDistrito(distrito, rotas);
  if (vez !== vezDoCep) return;   // outro CEP chegou enquanto este esperava
  estado.ponto = i; estado.distrito = distrito; estado.rotasLugar = rl; estado.cepDado = true; desenhar();
});
const cepCodigo = caixasDoCep({ form: $('cepForm'), campo: $('cep'), msg: $('cepMsg') });
// CEP certo (pedido em 12/12/2026): no celular o cartão do mais barato fica embaixo do CEP e parecia que nada
// tinha acontecido. Depois da festa das caixinhas (~1,6 s; sem festa, logo), a tela desce até ele, se ele não estiver à vista
$('cepForm').addEventListener('submit', () => {   // roda depois de ligarCep e das caixinhas
  if ($('cepMsg').classList.contains('erro')) return;
  const teveFesta = performance.now() - espera.ultimo < 100;
  setTimeout(mostrarVencedor, calmo ? 0 : teveFesta ? 1650 : 250);
});
function mostrarVencedor() {
  const card = document.querySelector('.vencedor');
  if (!card || !card.offsetParent) return;
  const menu = Math.max(0, document.querySelector('.topo')?.getBoundingClientRect().bottom ?? 0);
  const caixa = card.getBoundingClientRect();
  if (caixa.top >= menu && caixa.top + 220 <= innerHeight) return;   // o nome do mercado e o preço já estão à vista (no computador ficam ao lado)
  irPara(Math.max(0, caixa.top + scrollY - menu - 16), { immediate: calmo, duration: 1 });
}
pronta = true;
desenhar();

// ---------- trocas que baixam a conta: um produto parecido da cesta, mais barato na mesma loja
// "Seu mercado": a linha no cartão de cima e a dica em cima do ranking. Muda sem redesenhar o resto (as barras não voltam a crescer)
function desenharMeu() {
  const meu = meuMercado(), c = meu && contraMeu(calcAtual, lista.itens.length, meu);
  $('vDicaMeu').textContent = c ? `Seu mercado: ${c.r.rede.nome}. Fica guardado só neste aparelho.` : 'Marque com a estrela o mercado onde você costuma comprar.';
  // sem estrela marcada, o quadro convida a escolher (abre "Total em cada rede", onde ficam as estrelas)
  $('vMeuLinha').classList.toggle('sem-meu', !c);
  $('vMeuRot').innerHTML = `Contra o seu mercado favorito${c ? `: <b>${c.r.rede.nome}</b>` : ''}`;
  if (!c) { $('vMeu').innerHTML = '<span>Veja quanto o mercado onde você costuma comprar cobra por esta lista.</span><button type="button" class="quieto link-meu" id="vEscolher">Escolher meu mercado</button>'; return; }
  const { r, alvo } = c;
  $('vMeu').innerHTML = c.semDados ? '<span>Sem preço dos itens desta lista neste bairro</span>'
    : c.eMelhor ? `<b>É o ${tipoDe(r.rede)} mais barato</b><span>cobra ${reais(r.total)} por esta lista</span>`
    : `<b>${reais(c.dif)} a menos${alvo === melhorAtual ? '' : ` no ${alvo.rede.nome}`}</b><span>cobra ${reais(r.total)} por esta lista</span>`;
}

function desenharTrocas(melhor) {
  trocasAtuais = trocas(dados, lista.itens, melhor.k, estado.ponto, estado.distrito);
  const nome = nomes[melhor.k], soma = trocasAtuais.reduce((t, x) => t + (x.economia || 0), 0);
  const tem = trocasAtuais.length > 0;
  $('tTitulo').textContent = !tem ? 'Não tem trocas' : soma > 0 ? `Troque e pague ${reais(soma)} a menos` : 'Troque e ache tudo no ' + nome;
  $('tNota').textContent = !tem ? 'Esta já é a lista mais barata.' : `Produtos parecidos, mais baratos no ${nome}.`;
  $('tLista').innerHTML = trocasAtuais.map(({ i, j, economia }) => {
    const de = dados.produtos[i], para = dados.produtos[j];
    const qual = de.nome === para.nome ? `${para.marca} no lugar de ${de.marca}` : `${para.nome} no lugar de ${de.nome.toLowerCase()}`;
    return `<li><span class="t-nome">${qual}</span><span class="t-eco">${economia == null ? `o ${nome} não tem` : `${reais(economia)} a menos`}</span>`
      + `<button type="button" class="quieto" data-i="${i}" data-j="${j}">Trocar</button></li>`;
  }).join('');
  $('tLista').hidden = !tem;
  $('tTodas').hidden = trocasAtuais.length < 2;
}
// Animação da troca (discreta, escolha do autor em 27/11/2026): a linha some com um esmaecer rápido e só então a troca acontece;
// na lista, o produto novo entra no lugar do antigo com um leve destaque. O total desce até o valor novo.
function animarTroca(linhas, aoFim) {
  if (calmo || !linhas.length) { aoFim(); return; }
  linhas.forEach(li => li.querySelector('button')?.setAttribute('disabled', ''));
  const card = $('trocas');
  gsap.timeline({ onComplete: () => {
    // a troca muda o título e, se era a última, mostra "Não tem trocas": o cartão vai suave da altura de antes para a nova
    const antes = card.offsetHeight;
    aoFim();
    const depois = card.offsetHeight;
    if (Math.abs(antes - depois) > 1) gsap.fromTo(card, { height: antes, overflow: 'hidden' }, { height: depois, duration: 0.35, ease: 'power2.inOut', clearProps: 'height,overflow' });
  } })
    .to(linhas, { autoAlpha: 0, duration: 0.18, ease: 'power1.out', stagger: 0.04 })
    // a linha fecha devagar: o cartão encolhe junto, sem pulo
    .to(linhas, { height: 0, paddingTop: 0, paddingBottom: 0, marginTop: 0, marginBottom: 0, borderBottomWidth: 0, duration: 0.32, ease: 'power2.inOut' }, '>-0.04');
}
function piscarNovos(js) {
  if (calmo) return;
  js.forEach(j => { const li = $('itens').querySelector(`li[data-i="${j}"]`); if (li) { li.classList.remove('trocado'); void li.offsetWidth; li.classList.add('trocado'); } });
}
$('tLista').addEventListener('click', e => {
  const b = e.target.closest('button[data-i]');
  if (!b || b.disabled) return;
  const i = +b.dataset.i, j = +b.dataset.j;
  animarTroca([b.closest('li')], () => { lista.trocar(i, j); piscarNovos([j]); });
});
$('tTodas').addEventListener('click', () => {
  const todas = trocasAtuais.slice();
  animarTroca([...$('tLista').children], () => { todas.forEach(({ i, j }) => lista.trocar(i, j)); piscarNovos(todas.map(x => x.j)); });
});

// ---------- compartilhar a lista e salvar como foto
$('vCompartilhar')?.addEventListener('click', () => {
  if (!ultimo) return;
  const { melhor, itens, bairro } = ultimo;
  compartilhar({ titulo: 'Minha lista de compras', url: `${SITE}lista.html?l=${lista.ids().join(',')}`, texto: `Minha lista de ${itens} ${itens === 1 ? 'item' : 'itens'} sai por ${reais(melhor.total)} no ${melhor.rede.nome.replace(' Atacado', '')} (${bairro}). Compare a sua:` });
});
$('vFoto')?.addEventListener('click', () => {
  if (!ultimo) return;
  const solta = ocupado($('vFoto'), 'Preparando');   // na hora do toque (a imagem leva um instante para ficar pronta)
  const { melhor, itens, bairro, produtos } = ultimo;
  const dia = new Date(dados.datas.at(-1) + 'T12:00').toLocaleDateString('pt-BR');
  salvarFoto({
    titulo: 'Minha lista', subtitulo: `${itens} ${itens === 1 ? 'item' : 'itens'}  ·  ${bairro}  ·  preços de ${dia}`,
    loja: nomes[melhor.k], total: reais(melhor.soma),   // na foto, a soma dos preços que aparecem nela
    itens: produtos.map(p => ({ nome: p.nome, tam: p.tam, valor: p.v == null ? null : reais(p.v) })),
    rodape: melhor.faltam ? `${melhor.faltam} ${melhor.faltam === 1 ? 'item' : 'itens'} sem preço nesta rede` : `Preços no ${nomes[melhor.k]}`,
  }, `minha-lista-${semAcento(bairro).replace(/[^a-z0-9]+/g, '-')}.png`, desenharLista).then(r => solta(r === 'salva' ? 'Salva' : ''), () => solta());
});
