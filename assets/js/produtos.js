// Página "Produtos": os 100 da cesta, com busca e filtro por grupo. Cada linha leva à página do produto.
import { $, gsap, calmo, carregar, iniciar, reais, guarda, buscar, PREVIA, lugarSalvo, nomeDoLugar } from './base.js?v=20261218a';
import { segmentoElastico } from './segmento.js?v=20261205h';
import { precosDoProduto } from './cesta.js?v=20261218a';
import { bolinhas } from './bolinhas.js?v=20261218a';

const [dados, geo] = await carregar('dados', 'geo');
const q = PREVIA ? '&previa' : '';
const lugarGuardado = lugarSalvo(geo), pontoValido = lugarGuardado.ponto;
const lugar = pontoValido >= 0 ? nomeDoLugar(geo, pontoValido, lugarGuardado.distrito) : null;

// o mais barato de cada produto (com o bairro da pessoa, se ela já deu o CEP)
const itens = dados.produtos.map((p, k) => {
  const tem = precosDoProduto(dados, k, pontoValido, lugarGuardado.distrito).filter(l => l.v != null).sort((a, b) => a.v - b.v);
  return { p, barato: tem[0] || null, caro: tem.at(-1) || null, redes: tem.length };
});
// as 100 bolinhas no alto da página (bolinhas.js). Só no computador (pedido do Theo em 12/12/2026): no celular a seção
// fica escondida pelo CSS e só é montada se a tela ficar larga
const telaLarga = matchMedia('(min-width: 861px)');
const montarBolinhas = () => {
  if (!telaLarga.matches || $('bolinhas').dataset.montado) return;
  $('bolinhas').dataset.montado = '1';
  bolinhas($('bolinhas'), itens, {
    href: p => `produto.html?p=${p.id}${q}`,
    ondeTexto: lugar ? (lugar.outro ? `em ${lugar.coleta}, o ponto de coleta mais perto de ${lugar.nome}` : `em ${lugar.nome}`) : 'na mediana dos 25 bairros, nas redes que mudam o preço com o CEP',
  });
};
montarBolinhas();
telaLarga.addEventListener('change', montarBolinhas);
const grupos = ['Todos', ...new Set(dados.produtos.map(p => p.cat))];
let grupo = 'Todos', termo = '';
const POR_GRUPO = 5;   // quantos produtos de cada grupo aparecem em "Todos"

$('pGrupos').innerHTML = grupos.map(g => `<button type="button" class="aba" data-g="${g}" aria-pressed="${g === 'Todos'}">${g}</button>`).join('');
function desenhar() {
  const achados = buscar(dados.produtos, termo), t = !!achados;   // null: campo vazio ou 1 letra só (não filtra)
  const ver = (t ? achados.map(k => itens[k]) : itens).filter(i => grupo === 'Todos' || i.p.cat === grupo);   // com busca, os mais certeiros primeiro
  const linha = ({ p, barato }) => `<li><a href="produto.html?p=${p.id}${q}">
    <span class="p-nome">${p.nome}<small>${p.marca}, ${p.tam}</small></span>
    <span class="p-preco">${barato ? `<b>${reais(barato.v)}</b><small>mais barato no ${barato.nome}</small>` : '<small>sem preço lido</small>'}</span>
    <span class="p-seta" aria-hidden="true">→</span></a></li>`;
  // Lei de Miller: sem filtro nem busca, aparecem só os primeiros de cada um dos 4 grupos (a lista de 100 ficava gigante);
  // o botão do fim do grupo abre o grupo inteiro
  let mostrados = ver.length;
  if (grupo === 'Todos' && !t) {
    const porGrupo = new Map();
    ver.forEach(i => { if (!porGrupo.has(i.p.cat)) porGrupo.set(i.p.cat, []); porGrupo.get(i.p.cat).push(i); });
    mostrados = 0;
    $('pLista').innerHTML = [...porGrupo].map(([cat, lista]) => {
      const parte = lista.slice(0, POR_GRUPO); mostrados += parte.length;
      const mais = lista.length > parte.length
        ? `<li class="prods-mais" role="presentation"><button type="button" class="quieto" data-g="${cat}">Ver os ${lista.length} produtos de ${cat}</button></li>` : '';
      return `<li class="prods-grupo" role="presentation"><h2>${cat}</h2><span>${lista.length} produtos</span></li>${parte.map(linha).join('')}${mais}`;
    }).join('');
  } else {
    $('pLista').innerHTML = ver.map(linha).join('');
  }
  $('pVazio').hidden = ver.length > 0;
  $('pContagem').textContent = `${t && achados.parcial && ver.length ? 'Não achamos exatamente isso. Estes são parecidos. ' : ''}${mostrados < ver.length ? `${mostrados} de ${itens.length} produtos. Escolha um grupo para ver todos` : `${ver.length} de ${itens.length} produtos`}${pontoValido >= 0 ? `. Preços do bairro ${geo.pontos[pontoValido].bairro.split(' (')[0]}` : ''}.`;
}
$('pLista').addEventListener('click', e => {   // "Ver os N produtos de ..." escolhe o grupo no seletor
  const b = e.target.closest('.prods-mais button'); if (!b) return;
  [...$('pGrupos').querySelectorAll('.aba:not(.aba-copia)')].find(x => x.dataset.g === b.dataset.g)?.click();
  scrollTo({ top: Math.max(0, $('pGrupos').getBoundingClientRect().top + scrollY - 120), behavior: 'smooth' });
});
$('pBusca').addEventListener('input', e => { termo = e.target.value; desenhar(); });
$('pBusca').addEventListener('keydown', e => {   // Enter fecha o teclado do celular para ver a lista; seta para baixo vai ao primeiro produto
  if (e.isComposing) return;
  if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
  else if (e.key === 'ArrowDown') { const a = $('pLista').querySelector('a'); if (a) { e.preventDefault(); a.focus(); } }
});
segmentoElastico($('pGrupos'));   // o destaque azul estica até o grupo escolhido (e dá para arrastar)
$('pGrupos').addEventListener('segmento', e => {
  grupo = e.detail.botao.dataset.g;
  e.detail.botao.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });   // em tela estreita a fileira rola
  desenhar();
  // a lista nova entra: as primeiras linhas sobem um pouco, uma depois da outra (pedido do Theo em 11/12/2026).
  // Só ao trocar de grupo; enquanto a pessoa digita na busca, a lista troca sem animação.
  if (!calmo) gsap.fromTo([...$('pLista').children].slice(0, 12), { autoAlpha: 0, y: 8 },
    { autoAlpha: 1, y: 0, duration: 0.22, stagger: 0.02, ease: 'power2.out', overwrite: true, clearProps: 'transform,opacity,visibility' });
});
desenhar();
// as animações comuns começam depois que a lista está na página
iniciar(dados);
