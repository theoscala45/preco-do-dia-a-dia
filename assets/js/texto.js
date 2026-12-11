// Páginas de texto (Sobre, Privacidade, Termos de uso e Contato): só o cabeçalho, o rodapé e as animações comuns.
import { carregar, iniciar, registrar } from './base.js?v=20261211n';
import { guardarMensagem } from './contagem.js?v=20261211n';

const [dados] = await carregar('dados');
iniciar(dados);

// o e-mail só vira link aqui, para não ficar escrito inteiro no código da página
document.querySelectorAll('a.email').forEach(a => {
  const endereco = `${a.dataset.u}@${a.dataset.d}`;
  a.href = `mailto:${endereco}`;
  a.textContent = endereco;
});

// Formulário de Contato: a mensagem vai pelo Web3Forms (escolha do Theo em 05/12/2026), que a entrega por e-mail, e desde
// 10/12/2026 também fica guardada no banco, para o Theo ler e responder na página de estatísticas. Vale se um dos dois der certo.
// A chave abaixo é pública por natureza (o Web3Forms foi feito para ela ficar no código da página) e não mostra o e-mail.
const CHAVE_WEB3FORMS = 'b4e59720-1924-4e34-bd8f-0c77019f2b10';
const form = document.getElementById('contatoForm');
if (form) {
  const email = form.querySelector('#cEmail'), msg = form.querySelector('#cMsg'), botao = form.querySelector('#cEnviar'), estado = form.querySelector('#cEstado');
  const ok = form.querySelector('#cOk'), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const espera = ms => new Promise(r => setTimeout(r, calmo ? 0 : ms));
  // estados do botão (classe no form): enviando = rodinha; enviada = verde com ✓; foi = os campos somem, o envelope voa e vem a confirmação
  const fase = f => { form.classList.remove('enviando', 'enviada', 'foi'); if (f) form.classList.add(...f.split(' ')); };
  // erro: o card vermelho entra de novo a cada tentativa e o botão chacoalha (pedido do Theo em 11/12/2026)
  const dizer = (texto, tipo = '') => {
    estado.textContent = texto; estado.dataset.tipo = tipo;
    if (tipo !== 'erro') return;
    estado.style.animation = 'none'; botao.classList.remove('treme'); void botao.offsetWidth;
    estado.style.animation = ''; botao.classList.add('treme');
  };
  botao.addEventListener('animationend', e => { if (e.animationName === 'ct-treme') botao.classList.remove('treme'); });
  const marcar = (campo, ruim) => campo.toggleAttribute('aria-invalid', ruim);
  [email, msg].forEach(c => c.addEventListener('input', () => marcar(c, false)));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const emailRuim = !email.value.trim() || !email.checkValidity(), msgRuim = !msg.value.trim();
    marcar(email, emailRuim); marcar(msg, msgRuim);
    if (emailRuim) { dizer(email.value.trim() ? 'Confira o e-mail: ele precisa ter o formato nome@exemplo.com.' : 'O campo de e-mail está vazio. Escreva o seu e-mail para receber a resposta.', 'erro'); email.focus(); return; }
    if (msgRuim) { dizer('Escreva a mensagem antes de enviar.', 'erro'); msg.focus(); return; }
    if (!CHAVE_WEB3FORMS) { dizer('O formulário ainda não está ligado.', 'erro'); return; }
    botao.disabled = true; botao.setAttribute('aria-label', 'Enviando'); dizer(''); fase('enviando');
    const robo = form.querySelector('[name=botcheck]').checked;
    const noBanco = robo ? Promise.resolve(false) : guardarMensagem(email.value.trim(), msg.value.trim());
    try {
      const porEmail = (async () => { const r = await fetch('https://api.web3forms.com/submit', {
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
      return true; })().catch(erro => { console.warn('Contato: e-mail falhou.', erro); return false; });
      const [foiEmail, foiBanco] = await Promise.all([porEmail, noBanco]);
      if (!foiEmail && !foiBanco) throw new Error('nenhum dos dois caminhos funcionou');
      registrar('mensagem');
      // deu certo: botão verde por um instante, depois o envelope voa e a confirmação toma o card
      fase('enviada'); botao.setAttribute('aria-label', 'Enviada');
      await espera(700);
      ok.hidden = false; fase('enviada foi');
      await espera(1100);
      form.reset(); form.querySelector('#cOkTitulo').focus({ preventScroll: true });
    } catch (erro) {
      console.warn('Contato: envio falhou.', erro);
      fase('');
      dizer('A mensagem não foi enviada. Confira a internet e tente de novo em alguns minutos.', 'erro');
    } finally {
      botao.disabled = false; botao.removeAttribute('aria-label');
    }
  });
  // "Escrever outra mensagem": volta o formulário vazio
  form.querySelector('#cOutra').addEventListener('click', () => { fase(''); ok.hidden = true; dizer(''); email.focus(); });
}
