// Contagem anônima de uso (página de estatísticas do autor, 10/12/2026). Ver supabase/preco-aberto.sql e a página Privacidade.
// Cada navegador ganha um código aleatório, guardado só nele. Não vai nome, e-mail, CEP digitado nem endereço:
// só "abriu tal página", "viu tal bairro", "pôs tal produto na lista" e afins. O navegador do autor (marcado ao entrar
// na página de estatísticas) não é contado. Fora do site publicado (no computador, em testes) nada é enviado.

// Endereço e chave pública do projeto no Supabase. A chave "anon/publishable" é pública por natureza: ela só deixa
// ACRESCENTAR eventos e mensagens (as regras estão no SQL). A chave secreta nunca entra aqui.
export const SUPABASE_URL = 'https://djzjadxiapcgnffpyyre.supabase.co';
export const SUPABASE_CHAVE = 'sb_publishable_mF7qUAQ-lJFWCo0JI-VGwg_WFmNrMpk';

const NO_SITE = location.hostname === 'theoscala45.github.io';
const ligado = () => !!(SUPABASE_URL && SUPABASE_CHAVE);
const ler = (k, p) => { try { return localStorage.getItem(k) ?? p; } catch { return p; } };
const gravar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* navegação privada */ } };

export const ehDono = () => ler('pdd:dono', '') === '1';
export const marcarDono = sim => { try { sim ? localStorage.setItem('pdd:dono', '1') : localStorage.removeItem('pdd:dono'); } catch { /* */ } };

export function cabecalhos(token) {
  const h = { apikey: SUPABASE_CHAVE, 'Content-Type': 'application/json' };
  // chave antiga (JWT, começa com "eyJ") também vai como Authorization; a nova (sb_publishable_...) não
  if (token) h.Authorization = 'Bearer ' + token;
  else if (SUPABASE_CHAVE.startsWith('eyJ')) h.Authorization = 'Bearer ' + SUPABASE_CHAVE;
  return h;
}

function visitante() {
  let v = ler('pdd:visitante', '');
  if (!/^[0-9a-f-]{36}$/.test(v)) {
    v = crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
    gravar('pdd:visitante', v);
  }
  return v;
}
const pagina = () => (location.pathname.split('/').pop() || 'index.html').replace('.html', '') || 'index';
const aparelho = () => (matchMedia('(pointer: coarse)').matches && innerWidth < 900 ? 'celular' : 'computador');

// de onde a pessoa veio: só o nome do site (Google, WhatsApp...), e só na primeira página da visita
function origem() {
  try {
    if (sessionStorage.getItem('pdd:origem')) return null;
    sessionStorage.setItem('pdd:origem', '1');
    if (!document.referrer) return 'direto';
    const h = new URL(document.referrer).hostname.replace(/^www\.|^m\.|^l\./, '');
    if (h === location.hostname) return null;
    if (/google\./.test(h)) return 'Google';
    if (/whatsapp|wa\.me/.test(h)) return 'WhatsApp';
    if (/instagram/.test(h)) return 'Instagram';
    if (/facebook|fb\./.test(h)) return 'Facebook';
    if (/bing\./.test(h)) return 'Bing';
    if (/t\.co$|twitter|x\.com/.test(h)) return 'X (Twitter)';
    if (/linkedin|lnkd/.test(h)) return 'LinkedIn';
    if (/tiktok/.test(h)) return 'TikTok';
    return h.slice(0, 60);
  } catch { return null; }
}

// manda um evento: registrar('cep', { ponto: 'C05' }). Nunca trava a página: se falhar, falhou.
export function registrar(evento, props = {}) {
  if (!NO_SITE || !ligado() || ehDono()) return;
  const corpo = { visitante: visitante(), evento, pagina: pagina(), aparelho: aparelho(), props };
  if (evento === 'pagina') { const o = origem(); if (o) corpo.origem = o; }
  fetch(SUPABASE_URL + '/rest/v1/eventos', { method: 'POST', headers: { ...cabecalhos(), Prefer: 'return=minimal' }, body: JSON.stringify(corpo), keepalive: true })
    .catch(() => {});
}

// guarda uma mensagem do Contato no banco (além do e-mail). Devolve true se deu certo.
export async function guardarMensagem(email, mensagem) {
  if (!ligado()) return false;
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/mensagens', { method: 'POST', headers: { ...cabecalhos(), Prefer: 'return=minimal' }, body: JSON.stringify({ email, mensagem }) });
    return r.ok;
  } catch { return false; }
}

// toda página aberta conta uma vez (a de estatísticas não)
if (pagina() !== 'estatisticas') registrar('pagina');
