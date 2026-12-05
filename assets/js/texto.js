// Páginas de texto (Sobre, Privacidade, Termos de uso e Contato): só o cabeçalho, o rodapé e as animações comuns.
import { carregar, iniciar } from './base.js?v=20261205d';

const [dados] = await carregar('dados');
iniciar(dados);

// o e-mail só vira link aqui, para não ficar escrito inteiro no código da página
document.querySelectorAll('a.email').forEach(a => {
  const endereco = `${a.dataset.u}@${a.dataset.d}`;
  a.href = `mailto:${endereco}`;
  a.textContent = endereco;
});

// Formulário de Contato: a mensagem vai pelo Web3Forms (escolha do Theo em 05/12/2026), que a entrega por e-mail.
// A chave abaixo é pública por natureza (o Web3Forms foi feito para ela ficar no código da página) e não mostra o e-mail.
const CHAVE_WEB3FORMS = 'b4e59720-1924-4e34-bd8f-0c77019f2b10';
const form = document.getElementById('contatoForm');
if (form) {
  const email = form.querySelector('#cEmail'), msg = form.querySelector('#cMsg'), botao = form.querySelector('#cEnviar'), estado = form.querySelector('#cEstado');
  const dizer = (texto, tipo = '') => { estado.textContent = texto; estado.dataset.tipo = tipo; };
  const marcar = (campo, ruim) => campo.toggleAttribute('aria-invalid', ruim);
  [email, msg].forEach(c => c.addEventListener('input', () => marcar(c, false)));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const emailRuim = !email.value.trim() || !email.checkValidity(), msgRuim = msg.value.trim().length < 5;
    marcar(email, emailRuim); marcar(msg, msgRuim);
    if (emailRuim) { dizer(email.value.trim() ? 'Confira o e-mail: ele precisa ter o formato nome@exemplo.com.' : 'Escreva o seu e-mail, para receber a resposta.', 'erro'); email.focus(); return; }
    if (msgRuim) { dizer('Escreva a mensagem antes de enviar.', 'erro'); msg.focus(); return; }
    if (!CHAVE_WEB3FORMS) { dizer('O formulário ainda não está ligado.', 'erro'); return; }
    botao.disabled = true; botao.textContent = 'Enviando…'; dizer('');
    try {
      const r = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: CHAVE_WEB3FORMS,
          subject: 'Preço Aberto: mensagem pelo site',
          from_name: 'Preço Aberto',
          email: email.value.trim(),
          replyto: email.value.trim(),
          message: msg.value.trim(),
          botcheck: form.querySelector('[name=botcheck]').checked,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.success) throw new Error(j.message || r.status);
      form.reset();
      dizer('Mensagem enviada. A resposta vai para o e-mail que você colocou.', 'ok');
    } catch (erro) {
      console.warn('Contato: envio falhou.', erro);
      dizer('A mensagem não foi enviada. Confira a internet e tente de novo em alguns minutos.', 'erro');
    } finally {
      botao.disabled = false; botao.textContent = 'Enviar mensagem';
    }
  });
}
