// Lista de compras e as contas do comparador. A lista fica guardada no navegador e vale para todas as páginas.
// Regras: a lista inteira no mercado mais barato do bairro (uma loja só).
import { guarda, buscar, PREVIA, tipoDe, GRUPOS, reais, registrar } from './base.js?v=20261225a';

export const BASICA = ['P001', 'P003', 'P005', 'P007', 'P009', 'P011', 'P013', 'P017', 'P040', 'P024', 'P051', 'P023'];
// Produtos da cesta que fazem o mesmo papel (o mesmo item de outra marca, ou a variação comum dele). Usados pelas
// "trocas que baixam a conta" da Sua lista. Só entra aqui o que uma pessoa trocaria sem pensar duas vezes.
export const PARECIDOS = [
  ['P001', 'P002'],   // arroz branco tipo 1, 5 kg
  ['P003', 'P004'],   // feijão carioca e preto, 1 kg
  ['P007', 'P008'],   // açúcar refinado e cristal, 1 kg
  ['P009', 'P010'],   // café torrado e moído, 500 g
  ['P013', 'P014'],   // macarrão, 500 g
  ['P039', 'P040'],   // leite integral UHT, 1 L
  ['P044', 'P045'],   // queijo fatiado, 150 g
  ['P051', 'P052'],   // ovos grandes, 20 unidades
  ['P053', 'P054'],   // papel higiênico folha dupla, 12 rolos
  ['P055', 'P056'],   // sabonete em barra
  ['P057', 'P058'],   // creme dental Colgate, 90 g
];

// Na primeira visita (nada guardado) a lista já começa com a lista básica, para o resultado aparecer sem nenhum clique.
// Quem apagou a lista de propósito tem [] guardado e continua com ela vazia.
export function criarLista(dados, { exemplo = true } = {}) {
  const idx = Object.fromEntries(dados.produtos.map((p, i) => [p.id, i]));
  const salvos = guarda.ler('lista', null), primeira = salvos == null && exemplo;
  const itens = (primeira ? BASICA : salvos ?? []).map(id => idx[id]).filter(i => i != null);
  if (primeira) guarda.gravar('lista', itens.map(i => dados.produtos[i].id));
  const ouvintes = [];
  const avisar = () => { guarda.gravar('lista', itens.map(i => dados.produtos[i].id)); ouvintes.forEach(f => f()); };
  return {
    itens,
    tem: i => itens.includes(i),
    adicionar(i) { if (!itens.includes(i)) { itens.push(i); avisar(); registrar('item', { produto: dados.produtos[i].id }); } },
    tirar(i) { const k = itens.indexOf(i); if (k >= 0) { itens.splice(k, 1); avisar(); } },
    limpar() { itens.length = 0; avisar(); },
    // troca um produto por outro no mesmo lugar da lista
    trocar(i, j) { const k = itens.indexOf(i); if (k >= 0 && !itens.includes(j)) { itens[k] = j; avisar(); registrar('troca', { produto: dados.produtos[j].id }); } },
    // soma à lista os produtos de um link recebido (só ids que existem); devolve quantos entraram
    somar(ids) { let n = 0; ids.forEach(id => { const i = idx[id]; if (i != null && !itens.includes(i)) { itens.push(i); n++; } }); if (n) avisar(); return n; },
    ids: () => itens.map(i => dados.produtos[i].id),
    basica() { BASICA.forEach(id => { if (!itens.includes(idx[id])) itens.push(idx[id]); }); avisar(); registrar('basica'); },
    aoMudar(f) { ouvintes.push(f); },
  };
}

// total da lista em cada rede e a melhor loja única (uma só; a divisão em duas lojas saiu), para um ponto de coleta.
// A conta é a mesma do mapa: cada rede é comparada só pelos itens que ela tem. Para cada item, a régua é o preço do meio
// (mediana) entre as redes que o vendem ali. O "fator" diz quanto a rede cobra acima ou abaixo dessa régua nos itens que tem;
// um item que falta entra no total pelo preço do meio vezes esse fator. Assim a rede que tem mais itens não ganha só por isso.
// Rede com menos da metade da lista não entra na disputa (fica no fim, à parte).
const mediana = v => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// preços de uma rede num lugar. Nas redes em que o preço muda por loja (Atacadão, Hirota, Nagumo, Tenda), o distrito da
// pessoa usa a loja que atende o distrito (dados.distritos, do mapa das lojas): a de outro ponto de coleta (número da
// linha) ou uma loja que só a parte "Distritos" da coleta lê (dados.extras). Sem isso, vale o ponto de coleta mais perto.
export function fonteDe(dados, r, distrito) {
  return (r.por_cep && distrito && dados.distritos?.[distrito]?.[r.id]) || null;
}
export function linhaDe(dados, r, ponto, distrito = null) {
  const t = dados.precos[r.id];
  if (!r.por_cep) return t;
  const f = fonteDe(dados, r, distrito);
  if (!f) return t[ponto];
  return typeof f.de === 'number' ? t[f.de] : dados.extras[r.id][f.de].precos;
}
// a frase que diz de que loja vêm os preços das redes que usam a loja do distrito ("" se nenhuma)
// ex.: "Hirota e Nagumo usam a loja que atende seu distrito: Hirota, loja Nazaré (Av. Nazaré, 1299); Nagumo, loja da Rua Leonilda, 265."
export function lojasDoLugar(dados, distrito) {
  const ult = dados.datas.at(-1), dia = d => d.split('-').reverse().slice(0, 2).join('/');
  const itens = dados.redes.map(r => {
    const f = fonteDe(dados, r, distrito);
    if (!f) return null;
    const nome = r.nome.replace(' Atacado', ''), data = typeof f.de === 'string' ? dados.extras[r.id][f.de].data : ult;
    const loja = !f.loja ? 'região de preço do seu distrito' : r.id === 'nagumo' ? `loja da ${f.loja}` : `loja ${f.loja}`;
    return { nome, texto: `${nome}, ${loja}${data !== ult ? ` (preços de ${dia(data)})` : ''}` };
  }).filter(Boolean);
  if (!itens.length) return { redes: [], texto: '' };
  const nomes = itens.map(x => x.nome), e = nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : nomes[0];
  return { redes: nomes, texto: `${e} ${nomes.length > 1 ? 'usam' : 'usa'} a loja que atende seu distrito: ${itens.map(x => x.texto).join('; ')}.` };
}
export function calcular(dados, itens, ponto, distrito = null) {
  const linhas = Object.fromEntries(dados.redes.map(r => [r.id, linhaDe(dados, r, ponto, distrito)]));
  const preco = (r, prod) => linhas[r.id][prod];
  const precos = dados.redes.map(r => itens.map(i => preco(r, i)));
  const vendem = itens.map((_, n) => precos.map(v => v[n]).filter(x => x != null));
  const meio = vendem.map(a => (a.length ? mediana(a) : null));
  const metade = Math.ceil(itens.length / 2);
  const porRede = dados.redes.map((r, k) => {
    const v = precos[k], tem = itens.map((_, n) => n).filter(n => v[n] != null);
    const soma = tem.reduce((s, n) => s + v[n], 0);
    // o fator usa os itens que pelo menos 3 redes vendem (com menos, o preço do meio diz pouco); sem nenhum, usa os que tiver
    const base = tem.filter(n => vendem[n].length >= 3).length ? tem.filter(n => vendem[n].length >= 3) : tem;
    const fator = base.length ? base.reduce((s, n) => s + v[n], 0) / base.reduce((s, n) => s + meio[n], 0) : 1;
    const total = soma + itens.reduce((s, _, n) => s + (v[n] == null && meio[n] != null ? meio[n] * fator : 0), 0);
    return { rede: r, k, v, faltam: itens.length - tem.length, soma, fator, total, entra: tem.length >= metade };
  }).sort((a, b) => b.entra - a.entra || a.total - b.total);
  const disputa = porRede.filter(r => r.entra);
  // completas: as redes que entram na disputa (têm pelo menos metade da lista)
  const melhor = porRede[0], completas = disputa, pior = completas.at(-1);
  // o mais barato de cada tipo (supermercado e atacarejo), entre as redes que entram na disputa
  const melhorPor = Object.fromEntries(GRUPOS.map(([tipo]) => [tipo, disputa.find(r => tipoDe(r.rede) === tipo)]));
  return { porRede, melhor, pior, completas, melhorPor, meio };
}


// campo de busca com sugestões dos produtos da cesta
// "Seu mercado": a rede que a pessoa marca com a estrela nos rankings. Fica guardada só no navegador (pdd:meu).
export const meuMercado = () => guarda.ler('meu', null);
const ESTRELA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.55 5.3 5.8.75-4.25 4.05 1.07 5.75L12 16.55 6.83 19.35l1.07-5.75L3.65 9.55l5.8-.75z"/></svg>';
export const estrela = (rede, meu) => `<button type="button" class="estrela" data-meu="${rede.id}" aria-pressed="${rede.id === meu}" aria-label="Marcar ${rede.nome} como seu mercado">${ESTRELA}</button>`;
// tocar na estrela marca o mercado; tocar de novo desmarca. Depois avisa a página, que redesenha só o que depende disso
export function ligarEstrelas(aoMudar) {
  document.addEventListener('click', e => {
    const b = e.target.closest('.estrela'); if (!b) return;
    const antigo = meuMercado(), novo = antigo === b.dataset.meu ? null : b.dataset.meu;
    guarda.gravar('meu', novo);
    document.querySelectorAll('.estrela').forEach(x => x.setAttribute('aria-pressed', x.dataset.meu === novo));
    // a estrela que deixa de ser a marcada (a clicada de novo, ou a antiga quando outra é escolhida) se apaga com um movimento
    if (antigo) document.querySelectorAll('.estrela').forEach(x => { if (x.dataset.meu === antigo) soltar(x); });
    if (novo) { festejar(b); registrar('estrela', { rede: novo }); }
    aoMudar(novo);
  });
}
// ao marcar: giro e bolinhas (o CSS faz o movimento; com "reduzir movimento" só muda a cor)
function festejar(b) {
  b.querySelector('.faiscas')?.remove();
  b.classList.remove('gira'); void b.offsetWidth; b.classList.add('gira');
  const f = document.createElement('span'); f.className = 'faiscas'; f.setAttribute('aria-hidden', 'true');
  f.innerHTML = Array.from({ length: 10 }, (_, n) => `<i style="--a:${n * 36}deg"></i>`).join('');
  b.append(f);
  setTimeout(() => { f.remove(); b.classList.remove('gira'); }, 750);
}
// ao desmarcar: o contrário do giro. A estrela encolhe dando um meio giro para trás, o amarelo escorre para fora
// e um anel amarelo se fecha nela (o CSS faz o movimento; com "reduzir movimento" só muda a cor)
function soltar(b) {
  b.classList.remove('gira', 'solta'); void b.offsetWidth; b.classList.add('solta');
  setTimeout(() => b.classList.remove('solta'), 480);
}
// o seu mercado contra o mais barato do mesmo grupo (supermercado com supermercado, atacarejo com atacarejo)
export function contraMeu(calc, itens, meu) {
  const r = calc.porRede.find(x => x.rede.id === meu);
  if (!r) return null;
  if (r.faltam >= itens) return { r, semDados: true };
  const alvo = calc.melhorPor[tipoDe(r.rede)];
  return { r, alvo, eMelhor: !alvo || alvo === r, dif: alvo ? r.total - alvo.total : 0 };
}

export function ligarBusca(dados, lista, campo, ul) {
  function sugerir() {
    const todos = buscar(dados.produtos, campo.value);
    if (!todos) { ul.innerHTML = ''; return; }   // vazio ou 1 letra só
    const achados = todos.filter(i => !lista.tem(i)).slice(0, 6);
    ul.innerHTML = achados.length
      ? (todos.parcial ? '<li class="nada parecidos">Não achamos exatamente isso. Estes são parecidos:</li>' : '') + achados.map(i => { const p = dados.produtos[i]; return `<li><button type="button" data-i="${i}"><span>${p.nome}, ${p.marca}</span><small>${p.tam}</small></button></li>`; }).join('')
      : `<li class="nada">${todos.length ? (todos.length > 1 ? 'Esses produtos já estão na sua lista.' : 'Esse produto já está na sua lista.') : 'Não achamos esse produto. Confira como escreveu ou tente outra palavra.'}</li>`;
  }
  campo.addEventListener('input', sugerir);
  ul.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    lista.adicionar(+b.dataset.i); campo.value = ''; sugerir(); campo.focus();
  });
  lista.aoMudar(sugerir);
  ligarSetas(campo, ul);
}

// teclado nas sugestões: Enter no campo escolhe a primeira; seta para baixo entra na lista, setas andam, Esc volta ao campo
export function ligarSetas(campo, ul) {
  const botoes = () => [...ul.querySelectorAll('button')];
  campo.addEventListener('keydown', e => {
    if (e.isComposing) return;
    const b = botoes()[0]; if (!b) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); b.focus(); }
    else if (e.key === 'Enter') { e.preventDefault(); b.click(); }
  });
  ul.addEventListener('keydown', e => {
    const bs = botoes(), k = bs.indexOf(document.activeElement); if (k < 0) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); bs[Math.min(k + 1, bs.length - 1)].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); (k ? bs[k - 1] : campo).focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); campo.focus(); }
  });
}

// a lista na tela: uma linha por item, com botão de tirar. preencher(li, indiceDoProduto, posicao) escreve o preço.
export function ligarItens(dados, lista, ul, preencher = () => {}) {
  const linhas = new Map();
  function desenhar() {
    for (const [i, li] of linhas) if (!lista.tem(i)) { linhas.delete(i); li.classList.remove('on'); setTimeout(() => li.remove(), 420); }
    lista.itens.forEach((i, n) => {
      let li = linhas.get(i);
      if (!li) {
        const p = dados.produtos[i];
        li = document.createElement('li');
        li.innerHTML = `<div><div class="item"><span class="nome" title="${p.nome}, ${p.marca}, ${p.tam}"><a class="nome-link" href="produto.html?p=${p.id}${PREVIA ? '&previa' : ''}">${p.nome}</a><small>${p.marca}, ${p.tam}</small></span><span class="preco-item"></span><button class="tirar" type="button" aria-label="Tirar ${p.nome} ${p.marca} da lista">×</button></div></div>`;
        li.querySelector('.tirar').onclick = () => lista.tirar(i);
        li.dataset.i = i;
        // entra no lugar certo da lista (uma troca põe o produto novo onde estava o antigo)
        const prox = lista.itens.slice(n + 1).map(k => linhas.get(k)).find(Boolean);
        if (prox) ul.insertBefore(li, prox); else ul.append(li);
        linhas.set(i, li);
        requestAnimationFrame(() => requestAnimationFrame(() => li.classList.add('on')));
      }
      preencher(li, i, n);
    });
  }
  lista.aoMudar(desenhar);
  desenhar();
  return desenhar;
}

// preço de um produto em cada rede. Nas redes que mudam com o CEP vale o do ponto (se houver) ou, sem ponto, a mediana dos bairros.
export function precosDoProduto(dados, k, ponto = -1, distrito = null) {
  return dados.redes.map((r, j) => {
    const t = dados.precos[r.id];
    let v;
    if (r.por_cep) v = ponto >= 0 ? linhaDe(dados, r, ponto, distrito)[k] : (() => { const a = t.map(x => x[k]).filter(x => x != null); return a.length ? mediana(a) : null; })();
    else v = t[k];
    return { j, nome: r.nome.replace(' Atacado', ''), v, variaPorBairro: !!r.por_cep };
  });
}

// "R$ 50,00 o kg": preço dividido pelo tamanho (g e ml viram kg e litro; rolos e unidades, um a um)
export function porMedida(preco, tamCesta, fator, reais) {
  const q = quantidade(tamCesta);
  if (!q) return '';
  const n = q.n * fator;
  if (q.u === 'un') return `${reais(preco / n)} ${/rolo/.test(tamCesta) ? 'o rolo' : 'a unidade'}`;
  return `${reais(preco / (n / 1000))} ${q.u === 'g' ? 'o kg' : 'o litro'}`;
}

// quantidade de um tamanho ("5 kg", "900 ml", "1,5 L", "20 unidades", "12 rolos") na unidade base: g, ml ou unidade
export function quantidade(tam) {
  const m = String(tam).toLowerCase().replace(',', '.').match(/([\d.]+)\s*(kg|g|ml|l|unidades?|rolos?)\b/);
  if (!m) return null;
  const n = parseFloat(m[1]), u = m[2];
  if (u === 'kg') return { n: n * 1000, u: 'g' };
  if (u === 'l') return { n: n * 1000, u: 'ml' };
  if (u === 'g' || u === 'ml') return { n, u };
  return { n, u: 'un' };
}

// Trocas que baixam a conta numa rede (k) e num ponto de coleta: para cada item da lista, o parecido mais barato.
// Vale a troca quando o parecido custa menos e também não é mais caro por kg, litro ou unidade (um pacote menor não conta
// como economia). Se o item não tem preço nessa rede e o parecido tem, a troca resolve a falta.
export function trocas(dados, itens, k, ponto, distrito = null) {
  const idx = Object.fromEntries(dados.produtos.map((p, i) => [p.id, i]));
  const r = dados.redes[k], linha = linhaDe(dados, r, ponto, distrito);
  const preco = i => linha[i];
  const saida = [];
  itens.forEach(i => {
    const grupo = PARECIDOS.find(g => g.includes(dados.produtos[i].id));
    if (!grupo) return;
    let melhor = null;
    grupo.map(id => idx[id]).filter(j => j != null && j !== i && !itens.includes(j)).forEach(j => {
      const pi = preco(i), pj = preco(j);
      if (pj == null) return;
      if (pi == null) { if (!melhor || melhor.economia != null) melhor = { i, j, economia: null }; return; }
      const qi = quantidade(dados.produtos[i].tam), qj = quantidade(dados.produtos[j].tam);
      const porUnidadeOk = !qi || !qj || qi.u !== qj.u || pj / qj.n <= pi / qi.n;
      const economia = Math.round((pi - pj) * 100) / 100;
      if (economia >= 0.1 && porUnidadeOk && (!melhor || (melhor.economia != null && economia > melhor.economia))) melhor = { i, j, economia };
    });
    if (melhor) saida.push(melhor);
  });
  return saida.sort((a, b) => (a.economia == null ? -1 : b.economia == null ? 1 : b.economia - a.economia));
}
