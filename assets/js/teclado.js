// Celular: quando o teclado abre, a página sobe até o campo aparecer (pedido do Theo em 11/12/2026: às vezes o teclado
// cobria o campo do CEP). Vale para todos os campos de digitar do site. Mostra o campo junto com o resto do formulário
// (o botão de enviar, o aviso de erro) quando cabe; nas buscas, põe o campo logo abaixo do topo, para as sugestões
// aparecerem embaixo dele. Só age em tela de toque e só rola o que falta.
const toque = matchMedia('(pointer: coarse)').matches;
const vv = window.visualViewport;
if (toque && vv) {
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ehCampo = el => el?.matches?.('textarea, input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=button]):not([type=submit])');
  let campo = null, espera = 0;

  // o espaço que sobra no alto: a faixa de aviso e o topo fixo do site
  const alto = () => {
    let a = 0;
    for (const el of document.querySelectorAll('.topo, #aviso')) {
      const r = el.getBoundingClientRect(), pos = getComputedStyle(el).position;
      if ((pos === 'fixed' || pos === 'sticky') && r.height && r.top < 120) a = Math.max(a, r.bottom);
    }
    return a;
  };

  const ajustar = () => {
    if (!campo || document.activeElement !== campo) return;
    const topo = vv.offsetTop + alto() + 10, fundo = vv.offsetTop + vv.height - 14;   // a parte da página que dá para ver
    const c = campo.getBoundingClientRect(), nome = campo.id && document.querySelector(`label[for="${campo.id}"]`)?.getBoundingClientRect();
    const r = { top: nome?.height ? Math.min(nome.top, c.top) : c.top, bottom: c.bottom };   // o nome do campo vem junto
    let alvo;
    if (campo.type === 'search') alvo = r.top - topo;   // busca: o campo sobe até perto do topo
    else {
      // o formulário inteiro, se couber; senão, o campo (e, num texto grande, só o começo dele)
      const f = campo.closest('form')?.getBoundingClientRect();
      const baixo = f && f.bottom - Math.min(f.top, r.top) <= fundo - topo ? f.bottom : Math.min(r.bottom, r.top + (fundo - topo));
      alvo = baixo > fundo ? baixo - fundo : r.top < topo ? r.top - topo : 0;
      if (r.top - alvo < topo) alvo = r.top - topo;   // nunca esconder o próprio campo atrás do topo
    }
    if (Math.abs(alvo) > 4) scrollBy({ top: alvo, behavior: calmo ? 'auto' : 'smooth' });
  };

  // o teclado leva um instante para abrir: ajusta quando a área visível muda de tamanho, ou depois de 450 ms
  addEventListener('focusin', e => {
    if (!ehCampo(e.target)) return;
    campo = e.target;
    clearTimeout(espera); espera = setTimeout(ajustar, 450);
  });
  addEventListener('focusout', () => { clearTimeout(espera); setTimeout(() => { if (!ehCampo(document.activeElement)) campo = null; }, 0); });
  let pausa = 0;
  vv.addEventListener('resize', () => { if (!campo) return; clearTimeout(espera); clearTimeout(pausa); pausa = setTimeout(ajustar, 120); });
}
