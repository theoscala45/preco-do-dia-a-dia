// Página de estatísticas (só do Theo). Entra com e-mail e senha do Supabase; os números vêm da função resumo() do banco
// (supabase/preco-aberto.sql), que só responde para o dono. Os números da coleta vêm de data/execucoes.csv e aparecem sempre.
// estatisticas.html?exemplo mostra números inventados, para ver a página sem banco.
import { SUPABASE_URL, SUPABASE_CHAVE, cabecalhos, marcarDono } from './contagem.js?v=20261210h';

const $ = id => document.getElementById(id);
const EXEMPLO = new URLSearchParams(location.search).has('exemplo');
const LIGADO = !!(SUPABASE_URL && SUPABASE_CHAVE);
const num = v => Number(v || 0).toLocaleString('pt-BR');
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0) + '%';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const dataBR = (d, op = { day: 'numeric', month: 'short' }) => new Date(d).toLocaleDateString('pt-BR', op).replace('.', '');

// nomes de bairros, produtos e redes (os eventos guardam só os códigos)
const [dados, geo] = await Promise.all(['assets/dados-previa.json', 'assets/geo.json'].map(u => fetch(u).then(r => r.json())));
const nomeBairro = id => geo.pontos.find(p => p.id === id)?.bairro.split(' (')[0] ?? id;
const nomeProduto = id => { const p = dados.produtos.find(x => x.id === id); return p ? `${p.nome} <small>${esc(p.marca)}</small>` : esc(id); };
const nomeRede = id => dados.redes.find(r => r.id === id)?.nome ?? id;
const NOME_PAGINA = { index: 'Início', lista: 'Sua lista', produtos: 'Produtos', produto: 'Produto', inflacao: 'Inflação por bairro', metodo: 'Método e fontes', sobre: 'Sobre', contato: 'Contato', privacidade: 'Privacidade', termos: 'Termos de uso', 404: 'Página não encontrada' };

// ---------- sessão (fica guardada neste navegador até sair)
let sessao = (() => { try { return JSON.parse(localStorage.getItem('pdd:sessao')) } catch { return null; } })();
const guardarSessao = s => { sessao = s; try { s ? localStorage.setItem('pdd:sessao', JSON.stringify(s)) : localStorage.removeItem('pdd:sessao'); } catch { /* */ } };
async function autenticar(corpo, tipo) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=${tipo}`, { method: 'POST', headers: cabecalhos(), body: JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.msg || j.message || 'falhou');
  guardarSessao({ token: j.access_token, renovar: j.refresh_token, ate: Date.now() + (j.expires_in - 60) * 1000 });
}
async function token() {
  if (sessao && Date.now() > sessao.ate) await autenticar({ refresh_token: sessao.renovar }, 'refresh_token');
  return sessao.token;
}
async function api(caminho, { metodo = 'GET', corpo } = {}) {
  const r = await fetch(SUPABASE_URL + caminho, { method: metodo, headers: { ...cabecalhos(await token()), Prefer: 'return=minimal' }, body: corpo ? JSON.stringify(corpo) : undefined });
  if (r.status === 401 || r.status === 403) { guardarSessao(null); throw new Error('sessão'); }
  if (!r.ok) throw new Error(await r.text());
  return r.status === 204 ? null : r.json().catch(() => null);
}

// ---------- desenho
function linhas(el, itens, nome = esc, vazio = 'Nada ainda neste período.') {
  const max = Math.max(1, ...itens.map(i => i.n));
  el.innerHTML = itens.length ? itens.map(i => `<div><dt>${nome(i.k)}</dt><dd><b>${num(i.n)}</b><i style="--w:${(100 * i.n) / max}%"></i></dd></div>`).join('') : `<p class="est-vazio">${vazio}</p>`;
}
function barras(el, pontos, legenda) {
  if (!pontos.length) { el.innerHTML = '<p class="est-vazio">Nada ainda neste período.</p>'; return; }
  const max = Math.max(1, ...pontos.map(p => p.v)), passo = Math.ceil(pontos.length / (innerWidth < 760 ? 4 : 8));
  el.innerHTML = `<div class="est-barras" style="--n:${pontos.length}">${pontos.map((p, i) => `<span title="${legenda(p)}" style="--h:${(100 * p.v) / max}%"><i></i>${i % passo === 0 ? `<small>${dataBR(p.dia + 'T12:00')}</small>` : ''}</span>`).join('')}</div><p class="est-eixo">Máximo: ${num(max)}</p>`;
}
const cartaoNumero = (rotulo, valor, nota = '') => `<div class="est-num"><span>${rotulo}</span><b>${valor}</b>${nota ? `<small>${nota}</small>` : ''}</div>`;

// todos os dias do período, com zero onde não houve visita
function diasCompletos(porDia, desde) {
  const mapa = Object.fromEntries(porDia.map(p => [p.dia, p.v]));
  const ini = new Date((desde ?? porDia[0]?.dia ?? new Date().toISOString().slice(0, 10)).slice(0, 10) + 'T12:00'), fim = new Date();
  const out = [];
  for (let d = new Date(ini); d <= fim; d.setDate(d.getDate() + 1)) { const k = d.toISOString().slice(0, 10); out.push({ dia: k, v: mapa[k] || 0 }); }
  return out;
}

function desenharResumo(r, desde) {
  const ev = k => r.eventos?.[k] ?? { n: 0, pessoas: 0 };
  const cel = r.aparelhos?.celular || 0, pc = r.aparelhos?.computador || 0;
  $('numeros').innerHTML = [
    cartaoNumero('Visitantes', num(r.visitantes)),
    cartaoNumero('Novos visitantes', num(r.novos)),
    cartaoNumero('Visitantes que voltaram', num(r.voltaram), 'Visitaram em mais de um dia'),
    cartaoNumero('Voltaram em até 7 dias', r.semanaBase ? pct(r.semanaVoltou, r.semanaBase) : '–', 'Entre quem chegou há pelo menos uma semana'),
    cartaoNumero('Páginas abertas', num(r.paginas)),
    cartaoNumero('No celular', pct(cel, cel + pc), `${num(cel)} no celular, ${num(pc)} no computador`),
  ].join('');
  barras($('porDia'), diasCompletos(r.porDia ?? [], desde), p => `${dataBR(p.dia + 'T12:00', { day: 'numeric', month: 'long' })}: ${num(p.v)} visitante${p.v === 1 ? '' : 's'}`);
  const fez = [
    ['CEPs digitados', ev('cep').n], ['Produtos postos na lista', ev('item').n], ['Listas básicas usadas', ev('basica').n],
    ['Trocas por mais barato', ev('troca').n], ['Mercados marcados com a estrela', ev('estrela').n], ['Fotos salvas', ev('foto').n],
    ['Compartilhamentos', ev('compartilhar').n], ['Páginas de produto abertas', ev('produto').n], ['Mensagens pelo Contato', ev('mensagem').n],
  ];
  $('fizeram').innerHTML = fez.map(([k, n]) => `<div><dt>${k}</dt><dd><b>${num(n)}</b></dd></div>`).join('');
  const total = r.visitantes || 0;
  const funil = [
    ['Visitaram o site', total], ['Digitaram o CEP', ev('cep').pessoas], ['Mexeram na lista', Math.max(ev('item').pessoas, ev('basica').pessoas, ev('troca').pessoas)],
    ['Marcaram o seu mercado', ev('estrela').pessoas], ['Salvaram foto ou compartilharam', Math.max(ev('foto').pessoas, ev('compartilhar').pessoas)],
  ];
  $('funil').innerHTML = funil.map(([k, n]) => `<div><p><span>${k}</span><b>${num(n)} · ${pct(n, total)}</b></p><i style="--w:${total ? (100 * n) / total : 0}%"></i></div>`).join('');
  linhas($('paginas'), r.porPagina ?? [], k => NOME_PAGINA[k] ?? esc(k));
  linhas($('origens'), (r.origens ?? []).map(o => ({ ...o, k: o.k === 'direto' ? 'Direto' : o.k })));
  linhas($('bairros'), r.bairros ?? [], nomeBairro);
  linhas($('produtos'), r.produtos ?? [], nomeProduto);
  linhas($('redes'), r.redes ?? [], nomeRede);
  linhas($('aparelhos'), [{ k: 'Celular', n: cel }, { k: 'Computador', n: pc }].filter(a => a.n));
  ultimoResumo = r;
}
let ultimoResumo = null;

// ---------- mensagens
function desenharMensagens(lista) {
  $('mensagens').hidden = false;
  const novas = lista.filter(m => m.status === 'nova').length;
  $('msgNovas').hidden = !novas; $('msgNovas').textContent = `${novas} nova${novas === 1 ? '' : 's'}`;
  $('avisoMsg').hidden = !novas; $('avisoMsg').textContent = `Mensagens: ${novas} nova${novas === 1 ? '' : 's'}`;
  $('msgLista').innerHTML = lista.length ? lista.map(m => {
    const assunto = encodeURIComponent('Re: sua mensagem ao Preço Aberto');
    const corpo = encodeURIComponent(`\n\n\nEm ${dataBR(m.criado, { day: 'numeric', month: 'long', year: 'numeric' })}, você escreveu:\n> ${m.mensagem.split('\n').join('\n> ')}`);
    const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(m.email)}&su=${assunto}&body=${corpo}`;
    return `<article class="est-msg ${m.status}" data-id="${m.id}">
      <header><b>${esc(m.email)}</b><span>${dataBR(m.criado, { day: 'numeric', month: 'long', year: 'numeric' })}${m.status === 'nova' ? '<em>Nova</em>' : '<em class="ok">Respondida</em>'}</span></header>
      <p>${esc(m.mensagem).replace(/\n/g, '<br>')}</p>
      <div class="est-msg-acoes">
        <a class="botao est-gmail" href="${gmail}" target="_blank" rel="noopener">Responder no Gmail</a>
        <button type="button" class="quieto" data-acao="${m.status === 'nova' ? 'respondida' : 'nova'}">${m.status === 'nova' ? 'Marcar como respondida' : 'Marcar como nova'}</button>
        <button type="button" class="est-excluir" data-acao="excluir">Excluir</button>
      </div>
    </article>`;
  }).join('') : '<p class="est-vazio">Nenhuma mensagem ainda.</p>';
}
$('msgLista').addEventListener('click', async e => {
  const b = e.target.closest('[data-acao]'); if (!b) return;
  const art = b.closest('[data-id]'), id = art.dataset.id, acao = b.dataset.acao;
  if (acao === 'excluir' && !confirm('Excluir esta mensagem para sempre? Não dá para desfazer.')) return;
  b.disabled = true;
  try {
    if (EXEMPLO) mensagensExemplo = acao === 'excluir' ? mensagensExemplo.filter(m => m.id !== id) : mensagensExemplo.map(m => (m.id === id ? { ...m, status: acao } : m));
    else if (acao === 'excluir') await api(`/rest/v1/mensagens?id=eq.${id}`, { metodo: 'DELETE' });
    else await api(`/rest/v1/mensagens?id=eq.${id}`, { metodo: 'PATCH', corpo: { status: acao, respondida_em: acao === 'respondida' ? new Date().toISOString() : null } });
    await carregarMensagens();
  } catch (erro) { alert('Não deu certo. Tente de novo.'); console.warn(erro); b.disabled = false; }
});
async function carregarMensagens() {
  desenharMensagens(EXEMPLO ? mensagensExemplo : await api('/rest/v1/mensagens?select=id,criado,email,mensagem,status&order=criado.desc&limit=200'));
}

// ---------- período
let dias = 30;
const desdeDe = d => (d ? new Date(Date.now() - d * 864e5).toISOString() : '2026-01-01T00:00:00Z');
async function carregarResumo() {
  $('painel').classList.add('carregando');
  try {
    const r = EXEMPLO ? resumoExemplo(dias) : await api('/rest/v1/rpc/resumo', { metodo: 'POST', corpo: { p_desde: desdeDe(dias) } });
    desenharResumo(r, dias ? desdeDe(dias) : null);
  } finally { $('painel').classList.remove('carregando'); }
}
document.querySelector('.est-abas').addEventListener('click', e => {
  const b = e.target.closest('[data-dias]'); if (!b) return;
  document.querySelectorAll('.est-abas [data-dias]').forEach(x => x.setAttribute('aria-selected', x === b));
  dias = +b.dataset.dias; carregarResumo().catch(falhou);
});

// "Copiar resumo": um texto pronto com os números de sempre, para colar no relatório da faculdade
$('copiar').addEventListener('click', async () => {
  const r = EXEMPLO ? resumoExemplo(0) : await api('/rest/v1/rpc/resumo', { metodo: 'POST', corpo: { p_desde: desdeDe(0) } });
  const ev = k => r.eventos?.[k] ?? { n: 0, pessoas: 0 };
  const c = coletaResumo;
  const texto = [
    `Preço Aberto (https://theoscala45.github.io/preco-do-dia-a-dia/), números até ${new Date().toLocaleDateString('pt-BR')}:`,
    c && `- Coleta automática toda noite desde ${c.primeira}: ${num(c.noites)} noites, ${num(c.lidos)} preços lidos em ${c.redes} redes de supermercado e ${c.bairros} bairros de São Paulo (${c.taxa} das leituras deram certo).`,
    `- ${num(r.visitantes)} visitantes e ${num(r.paginas)} páginas abertas; ${num(r.voltaram)} voltaram em outro dia.`,
    `- ${num(ev('cep').pessoas)} pessoas consultaram o próprio bairro pelo CEP e ${num(Math.max(ev('item').pessoas, ev('basica').pessoas))} montaram uma lista de compras.`,
    ev('foto').n + ev('compartilhar').n ? `- ${num(ev('foto').n)} listas salvas como foto e ${num(ev('compartilhar').n)} compartilhamentos.` : null,
  ].filter(Boolean).join('\n');
  try { await navigator.clipboard.writeText(texto); $('copiar').textContent = 'Copiado'; } catch { prompt('Copie o texto:', texto); }
  setTimeout(() => { $('copiar').textContent = 'Copiar resumo para o relatório'; }, 2000);
});

// ---------- números da coleta (sempre, sem entrar)
let coletaResumo = null;
async function coleta() {
  const txt = await fetch('data/execucoes.csv', { cache: 'no-store' }).then(r => r.text());
  const [cab, ...rs] = txt.trim().split('\n');
  const col = Object.fromEntries(cab.split(',').map((c, i) => [c, i]));
  const porNoite = {}, redes = new Set(), bairros = new Set();
  let lidos = 0, tentados = 0;
  for (const l of rs) {
    const c = l.split(',');
    const d = c[col.data], li = +c[col.produtos_lidos] || 0, te = +c[col.produtos_tentados] || 0;
    if (!/^\d{4}-\d\d-\d\d$/.test(d)) continue;
    porNoite[d] = (porNoite[d] || 0) + li; lidos += li; tentados += te;
    redes.add(c[col.rede_id]); bairros.add(c[col.cep_id]);
  }
  const noites = Object.keys(porNoite).sort();
  coletaResumo = { primeira: dataBR(noites[0] + 'T12:00', { day: 'numeric', month: 'long', year: 'numeric' }), noites: noites.length, lidos, redes: redes.size, bairros: bairros.size, taxa: pct(lidos, tentados) };
  $('coletaNumeros').innerHTML = [
    cartaoNumero('Preços lidos', num(lidos), `Desde ${coletaResumo.primeira}`),
    cartaoNumero('Noites de coleta', num(noites.length), 'Uma coleta automática por noite'),
    cartaoNumero('Redes', num(redes.size), 'Supermercados e atacarejos'),
    cartaoNumero('Bairros', num(bairros.size), 'Pontos de coleta na cidade'),
    cartaoNumero('Produtos na cesta', num(dados.produtos.length)),
    cartaoNumero('Leituras certas', coletaResumo.taxa, 'Preços lidos sobre os tentados'),
  ].join('');
  barras($('coletaGrafico'), noites.map(d => ({ dia: d, v: porNoite[d] })), p => `${dataBR(p.dia + 'T12:00', { day: 'numeric', month: 'long' })}: ${num(p.v)} preços lidos`);
}

// ---------- partida
const falhou = erro => {
  console.warn(erro);
  if (String(erro.message) === 'sessão') mostrarEntrar('A sessão acabou. Entre de novo.');
};
function mostrarEntrar(msg = '') {
  $('painel').hidden = true; $('mensagens').hidden = true; $('sair').hidden = true;
  $('entrar').hidden = false; $('eErro').textContent = msg;
}
async function abrirPainel() {
  $('entrar').hidden = true; $('painel').hidden = false; $('sair').hidden = EXEMPLO;
  marcarDono(true);   // este navegador não entra mais na contagem
  if (!EXEMPLO) api('/rest/v1/rpc/limpar_antigos', { metodo: 'POST', corpo: {} }).catch(() => {});
  await Promise.all([carregarResumo(), carregarMensagens()]);
}
$('entrarForm').addEventListener('submit', async e => {
  e.preventDefault();
  $('eBotao').disabled = true; $('eErro').textContent = '';
  try {
    await autenticar({ email: $('eEmail').value.trim(), password: $('eSenha').value }, 'password');
    $('eSenha').value = '';
    await abrirPainel();
  } catch (erro) {
    console.warn(erro);
    const m = String(erro.message);
    $('eErro').textContent = /invalid|credentials/i.test(m) ? 'E-mail ou senha errados.' : /dono/.test(m) ? 'Esta conta não é a dona da página.' : 'Não deu certo. Confira a internet e tente de novo.';
    guardarSessao(null);
  } finally { $('eBotao').disabled = false; }
});
$('sair').addEventListener('click', async () => {
  try { await fetch(`${SUPABASE_URL}/auth/v1/logout`, { method: 'POST', headers: cabecalhos(sessao?.token) }); } catch { /* */ }
  guardarSessao(null); mostrarEntrar();
});


// ---------- dados de exemplo (estatisticas.html?exemplo)
let mensagensExemplo = [
  { id: 'a', criado: '2026-12-09T14:12:00Z', email: 'leitora@exemplo.com', mensagem: 'O preço do café no Sonda de Pinheiros está diferente do site. Na loja estava R$ 26,90.', status: 'nova' },
  { id: 'b', criado: '2026-12-02T10:40:00Z', email: 'professor@exemplo.com', mensagem: 'Projeto muito legal. Vocês pensam em incluir mais bairros da zona leste?', status: 'respondida' },
];
function resumoExemplo(d) {
  const n = d || 120, porDia = [];
  let semente = 7; const rnd = () => ((semente = (semente * 9301 + 49297) % 233280) / 233280);
  for (let i = Math.min(n, 60) - 1; i >= 0; i--) porDia.push({ dia: new Date(Date.now() - i * 864e5).toISOString().slice(0, 10), v: Math.round(3 + rnd() * 9 + (i === 12 ? 30 : 0)) });
  const f = Math.min(n, 60) / 30;
  const e = (a, b) => ({ n: Math.round(a * f), pessoas: Math.round(b * f) });
  return {
    visitantes: Math.round(140 * f), novos: Math.round(131 * f), voltaram: Math.round(17 * f), semanaBase: 90, semanaVoltou: 11, paginas: Math.round(610 * f),
    aparelhos: { celular: Math.round(96 * f), computador: Math.round(44 * f) }, porDia,
    eventos: { cep: e(88, 71), item: e(140, 29), basica: e(34, 31), troca: e(22, 12), estrela: e(19, 17), foto: e(15, 13), compartilhar: e(9, 8), produto: e(52, 30), mensagem: e(2, 2) },
    porPagina: [{ k: 'index', n: 300 }, { k: 'lista', n: 150 }, { k: 'produtos', n: 60 }, { k: 'produto', n: 52 }, { k: 'inflacao', n: 25 }, { k: 'metodo', n: 14 }, { k: 'sobre', n: 9 }],
    origens: [{ k: 'WhatsApp', n: 58 }, { k: 'direto', n: 41 }, { k: 'Instagram', n: 22 }, { k: 'Google', n: 14 }],
    bairros: [{ k: 'C05', n: 18 }, { k: 'C01', n: 12 }, { k: 'C12', n: 9 }, { k: 'C20', n: 7 }, { k: 'C03', n: 5 }],
    produtos: [{ k: 'P001', n: 21 }, { k: 'P009', n: 15 }, { k: 'P040', n: 11 }, { k: 'P003', n: 9 }, { k: 'P024', n: 6 }],
    redes: [{ k: 'pao-de-acucar', n: 6 }, { k: 'carrefour', n: 4 }, { k: 'atacadao', n: 3 }, { k: 'sonda', n: 2 }],
  };
}

// ---------- partida (no fim, depois de tudo declarado)
coleta().catch(erro => { console.warn(erro); $('coleta').hidden = true; });
if (EXEMPLO) { $('exemplo').hidden = false; abrirPainel(); }
else if (!LIGADO) $('desligado').hidden = false;
else if (sessao) abrirPainel().catch(erro => { falhou(erro); if (!$('entrar').hidden) return; mostrarEntrar(); });
else mostrarEntrar();
