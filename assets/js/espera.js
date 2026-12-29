// Espera (28/12/2026, pedido do Theo: esqueleto no lugar do anel girando).
//  - tela inteira ao abrir uma página: o esqueleto da página está no HTML de cada uma (.espera-tela, ver etiqueta.css) e some
//    quando a página fica pronta (classe "pronto" no <html>, ver base.js). Se os preços não chegam, ela vira um aviso.
//  - um mapa que ainda carrega: aguardar() abaixo. Mapa que ainda não apareceu: a área dele vira esqueleto (cinza com um
//    brilho passando). Mapa já na tela que busca as ruas de um bairro: uma barra fina laranja correndo no alto dele.

// Espera "atraso" ms antes de aparecer (o que chega rápido nem mostra nada); a função devolvida a tira.
export function aguardar(alvo, { texto = 'Carregando o mapa', atraso = 500, modo = 'area' } = {}) {
  if (!alvo) return () => {};
  let el = null;
  const t = setTimeout(() => {
    el = document.createElement('div');
    el.className = modo === 'barra' ? 'esq-barra' : 'esq-area';
    el.setAttribute('role', 'status');
    el.innerHTML = `<span class="so-leitor">${texto}</span>`;
    alvo.append(el);
    requestAnimationFrame(() => el?.classList.add('on'));
  }, atraso);
  return () => {
    clearTimeout(t);
    if (!el) return;
    const sai = el; el = null;
    sai.classList.remove('on');
    setTimeout(() => sai.remove(), 300);
  };
}
