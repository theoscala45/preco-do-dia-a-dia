// Liga o campo de CEP de uma página às 8 caixinhas (codigo.js). O campo de texto de verdade (#cep) continua na página, escondido,
// e guarda o valor: assim ligarCep, o CEP salvo e o preenchimento automático funcionam como antes.
import { criarCodigo } from './codigo.js?v=20261124t';
import { gsap, calmo } from './base.js?v=20261209g';

// Depois da festa do CEP certo (faíscas, anel, ✓), a próxima só vem 10 segundos depois. Dá para clicar quantas vezes quiser:
// o CEP é conferido sempre. O balanço do CEP errado não espera: acontece em todo clique.
export const espera = {
  ms: 10000, ultimo: -1e9,
  livre() { return performance.now() - this.ultimo >= this.ms; },
  marcar() { this.ultimo = performance.now(); },
};

// CEP inválido: o botão chacoalha forte de um lado para o outro dizendo "não" (em todo clique). Usado nas três páginas com CEP
export function chacoalhar(botao) {
  if (!botao || calmo) return;
  gsap.killTweensOf(botao);
  gsap.set(botao, { scale: 1, x: 0, rotation: 0 });
  gsap.timeline({ onComplete: () => gsap.set(botao, { clearProps: 'transform' }) })
    .to(botao, { x: -16, rotation: -2.5, duration: 0.06, ease: 'sine.out' })
    .to(botao, { x: 16, rotation: 2.5, duration: 0.1, ease: 'sine.inOut' })
    .to(botao, { x: -13, rotation: -2, duration: 0.1, ease: 'sine.inOut' })
    .to(botao, { x: 13, rotation: 2, duration: 0.1, ease: 'sine.inOut' })
    .to(botao, { x: -8, rotation: -1, duration: 0.09, ease: 'sine.inOut' })
    .to(botao, { x: 8, rotation: 1, duration: 0.09, ease: 'sine.inOut' })
    .to(botao, { x: -3, rotation: 0, duration: 0.08, ease: 'sine.inOut' })
    .to(botao, { x: 0, duration: 0.07, ease: 'sine.out' });
}

export function caixasDoCep({ form, campo, msg, aoAcertar, aoErrar = () => chacoalhar(form.querySelector('button[type="submit"]')) }) {
  let sinc = false;
  const host = document.createElement('div');
  form.querySelector('.cep-linha').prepend(host);
  campo.classList.add('cep-oculto'); campo.tabIndex = -1; campo.setAttribute('aria-hidden', 'true');
  const cod = criarCodigo(host, {
    length: 8, separador: 5, rotulo: 'Seu CEP, 8 números',
    aoMudar: c => {
      sinc = true; campo.dataset.caixas = c;
      campo.value = c.includes(' ') ? '' : (c.length > 5 ? c.slice(0, 5) + '-' + c.slice(5) : c);   // com buraco no meio o CEP vale como incompleto
      campo.dispatchEvent(new Event('input', { bubbles: true }));
      sinc = false;
      if (c) { msg.textContent = ''; msg.className = 'cep-msg'; }
      cod.status('idle');
    },
  });
  campo.addEventListener('input', () => { if (!sinc) { delete campo.dataset.caixas; cod.definir(campo.value); } });
  campo.addEventListener('focus', () => cod.foco());
  form.addEventListener('submit', () => {   // roda depois da checagem de ligarCep (que escreve a mensagem de erro)
    if (msg.classList.contains('erro')) {
      // CEP inválido: o botão balança e os números afundam TODA vez que clica; a espera de 10 s não vale para o erro
      aoErrar?.();
      if (campo.value.replace(/\D/g, '').length >= 8) cod.status('error');
      return;
    }
    // CEP certo: a festa (faíscas, ✓) só volta 10 s depois da última
    if (!espera.livre()) return;
    espera.marcar();
    aoAcertar?.(); cod.status('success'); setTimeout(() => cod.status('idle'), 1300);
  });
  if (campo.value) cod.definir(campo.value);
  return cod;
}
