// Produto que abre a partir do card tocado (ideia do Theo em 11/12/2026): ao tocar num produto, a linha dele cresce e vira
// o topo da página do produto, e o nome cresce até virar o título. Usa a transição entre páginas do navegador (Chrome e
// Safari recentes); nos outros, a página abre como antes. As outras trocas de página continuam sem transição.
// O lado da página do produto (pagereveal) está no <head> de produto.html, porque precisa rodar antes do primeiro quadro.
if ('onpageswap' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let clicado = null;
  addEventListener('click', e => {
    const a = e.target.closest?.('a[href^="produto.html"]');
    clicado = a && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !a.target ? a : null;
  }, true);
  addEventListener('pageswap', e => {
    if (!e.viewTransition) return;
    const a = clicado; clicado = null;
    if (!a || e.activation?.entry?.url !== a.href) { e.viewTransition.skipTransition(); return; }
    const card = a.closest('li, tr') || a, nomeEl = a.querySelector('.p-nome') || a;
    const nome = (nomeEl.firstChild?.textContent || '').trim(), sub = a.querySelector('.p-nome small')?.textContent.trim();
    sessionStorage.setItem('doCard', JSON.stringify({ url: a.href, nome, sub: sub ? sub + '.' : '' }));
    card.style.viewTransitionName = 'produto-card';
    // só o texto do nome voa até o título (o nome sozinho, do tamanho dele, sem a marca embaixo)
    let voa = nomeEl;
    if (nomeEl.firstChild?.nodeType === 3) {
      voa = document.createElement('span'); voa.style.display = 'inline-block';
      nomeEl.firstChild.replaceWith(voa); voa.textContent = nome;
    }
    voa.style.viewTransitionName = 'produto-nome';
  });
  // ao voltar para esta página (botão voltar), a linha tocada não fica marcada
  addEventListener('pageshow', () => document.querySelectorAll('[style*="view-transition-name"]').forEach(el => { el.style.viewTransitionName = ''; }));
}
