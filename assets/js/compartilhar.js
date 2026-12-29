// Compartilhar o resultado e salvar como foto.
// A imagem é desenhada aqui, no navegador, num canvas. Nada é enviado para nenhum servidor (ver a página Privacidade).
export const SITE = 'https://theoscala45.github.io/preco-do-dia-a-dia/';

let aviso = null, avisoT = 0;
// um aviso curto no pé da tela ("Link copiado")
export function toast(msg) {
  if (!aviso) {
    aviso = document.createElement('div');
    aviso.className = 'toast'; aviso.setAttribute('role', 'status'); aviso.setAttribute('aria-live', 'polite');
    document.body.append(aviso);
  }
  aviso.textContent = msg;
  aviso.classList.remove('on'); void aviso.offsetWidth; aviso.classList.add('on');
  clearTimeout(avisoT);
  avisoT = setTimeout(() => aviso.classList.remove('on'), 2600);
}

// texto no celular abre o menu de compartilhar do sistema; no computador, copia o texto com o link
export async function compartilhar({ titulo, texto, url = SITE }) {
  if (navigator.share) {
    try { await navigator.share({ title: titulo, text: texto, url }); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }   // a pessoa fechou o menu: não é erro
  }
  const completo = `${texto} ${url}`;
  try { await navigator.clipboard.writeText(completo); toast('Texto e link copiados'); }
  catch {
    const t = document.createElement('textarea');
    t.value = completo; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
    try { document.execCommand('copy'); toast('Texto e link copiados'); } catch { toast('Não deu para copiar. Copie o endereço da barra.'); }
    t.remove();
  }
}

// ---------- a imagem (1080 x 1350, formato de publicação)
const L = 72, W = 1080, H = 1350;
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };
function quebrar(c, texto, larguraMax) {
  const palavras = texto.split(' '), linhas = []; let atual = '';
  for (const p of palavras) { const t = atual ? atual + ' ' + p : p; if (c.measureText(t).width > larguraMax && atual) { linhas.push(atual); atual = p; } else atual = t; }
  if (atual) linhas.push(atual);
  return linhas;
}
async function fontes() {
  await Promise.all([
    document.fonts.load('800 100px "Big Shoulders Display"'), document.fonts.load('700 40px "Red Hat Display"'),
    document.fonts.load('600 34px "Red Hat Text"'), document.fonts.load('500 28px "Red Hat Mono"'),
  ]);
}
// dados: { titulo, subtitulo, destaque:{rotulo, nome, valor}, linhas:[{nome, valor, v, melhor} ou {grupo}], rodape }
// uma linha {grupo} é o título de um grupo (Supermercados, Atacarejos), em letra pequena
export async function desenharCartao(dados) {
  await fontes();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const TINTA = '#16161A', LARANJA = '#F26A0F', CINZA = '#5C5C64', CLARO = '#8A8A92', AZUL = '#A5ADE6';
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);

  // régua de prateleira no topo, com a presilha laranja
  c.fillStyle = TINTA; c.fillRect(L, 0, W - 2 * L, 6);
  c.fillStyle = 'rgba(22,22,26,.18)'; for (let x = L; x < W - L; x += 16) c.fillRect(x, 10, 2, 8);
  c.fillStyle = LARANJA; rr(c, L, 0, 120, 16, 0); c.fill();

  // marca
  c.save(); c.translate(L, 66); c.scale(0.66, 0.66); c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = TINTA; c.lineWidth = 5; c.stroke(new Path2D('M20 26V18a12 12 0 0 1 24 0v8'));
  const cesta = new Path2D('M4 26H60L52 58H12Z'); c.fillStyle = LARANJA; c.fill(cesta); c.strokeStyle = LARANJA; c.lineWidth = 3; c.stroke(cesta);
  c.strokeStyle = '#fff'; c.lineWidth = 3.6; c.stroke(new Path2D('M21 33V51M32 33V51M43 33V51')); c.restore();
  c.fillStyle = TINTA; c.font = '700 40px "Red Hat Display"'; c.textBaseline = 'alphabetic'; c.fillText('Preço Aberto', L + 56, 108);

  // título (nome do bairro ou da lista), até 2 linhas
  c.font = '800 150px "Big Shoulders Display"'; c.fillStyle = TINTA;
  const tl = quebrar(c, dados.titulo, W - 2 * L).slice(0, 2);
  let y = 250; tl.forEach(l => { c.fillText(l, L, y); y += 126; });
  y -= 126;
  c.font = '500 30px "Red Hat Mono"'; c.fillStyle = CINZA; c.fillText(dados.subtitulo, L, y + 52);

  // a etiqueta laranja com o mais barato
  const ty = y + 92, th = 250;
  c.fillStyle = LARANJA; rr(c, L, ty, W - 2 * L, th, 22); c.fill();
  c.beginPath(); c.arc(W - L - 50, ty + 50, 14, 0, Math.PI * 2); c.lineWidth = 6; c.strokeStyle = '#fff'; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.92)'; c.font = '500 28px "Red Hat Mono"'; c.fillText(`${dados.destaque.rotulo}: ${dados.destaque.nome}`, L + 44, ty + 66);
  c.fillStyle = '#fff'; c.font = '800 168px "Big Shoulders Display"'; c.fillText(dados.destaque.valor, L + 44, ty + 218);

  // ranking: as linhas se ajustam ao espaço que sobra (de 41 a 64 px cada)
  const linhas = dados.linhas.slice(0, 13), ry = ty + th + 56;
  const passo = Math.max(38, Math.min(64, Math.floor((H - 150 - ry) / Math.max(1, linhas.length))));
  const fonte = Math.max(26, Math.min(32, Math.round(passo * 0.58))), alturaBarra = Math.round(passo * 0.34);
  const maior = Math.max(...linhas.filter(l => !l.grupo).map(l => l.v), 0.0001), xBarra = L + 270, wBarra = W - L - 250 - xBarra;
  linhas.forEach((l, k) => {
    const cy = ry + k * passo;
    if (l.grupo) { c.fillStyle = CINZA; c.font = '600 26px "Red Hat Mono"'; c.fillText(l.grupo, L, cy + 13); return; }
    c.fillStyle = TINTA; c.font = (l.melhor ? '800 ' : '600 ') + fonte + 'px "Red Hat Text"'; c.fillText(l.nome, L, cy + fonte * 0.35);
    c.fillStyle = '#E6E6E2'; rr(c, xBarra, cy - alturaBarra / 2, wBarra, alturaBarra, 4); c.fill();
    c.fillStyle = l.melhor ? (l.azul ? '#2448E0' : LARANJA) : AZUL; rr(c, xBarra, cy - alturaBarra / 2, Math.max(8, wBarra * (l.v / maior)), alturaBarra, 4); c.fill();
    c.fillStyle = TINTA; c.font = '800 ' + fonte + 'px "Red Hat Display"'; c.textAlign = 'right'; c.fillText(l.valor, W - L, cy + fonte * 0.35); c.textAlign = 'left';
  });

  // rodapé
  c.fillStyle = TINTA; c.fillRect(L, H - 112, W - 2 * L, 3);
  c.fillStyle = CINZA; c.font = '500 26px "Red Hat Mono"'; c.fillText(dados.rodape, L, H - 66);
  c.fillStyle = TINTA; c.font = '600 28px "Red Hat Mono"'; c.textAlign = 'right'; c.fillText('theoscala45.github.io/preco-do-dia-a-dia', W - L, H - 28); c.textAlign = 'left';
  return new Promise(res => cv.toBlob(res, 'image/png'));
}

// A imagem da lista da pessoa: o que ela escolheu, item por item, com o preço na loja mais barata, e o total.
// dados: { titulo, subtitulo, loja, total, itens:[{nome, tam, valor|null}], rodape }
export async function desenharLista(dados) {
  await fontes();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const TINTA = '#16161A', LARANJA = '#F26A0F', CINZA = '#5C5C64', CLARO = '#8A8A92';
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  c.fillStyle = TINTA; c.fillRect(L, 0, W - 2 * L, 6);
  c.fillStyle = 'rgba(22,22,26,.18)'; for (let x = L; x < W - L; x += 16) c.fillRect(x, 10, 2, 8);
  c.fillStyle = LARANJA; rr(c, L, 0, 120, 16, 0); c.fill();

  c.save(); c.translate(L, 62); c.scale(0.66, 0.66); c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = TINTA; c.lineWidth = 5; c.stroke(new Path2D('M20 26V18a12 12 0 0 1 24 0v8'));
  const cesta = new Path2D('M4 26H60L52 58H12Z'); c.fillStyle = LARANJA; c.fill(cesta); c.strokeStyle = LARANJA; c.lineWidth = 3; c.stroke(cesta);
  c.strokeStyle = '#fff'; c.lineWidth = 3.6; c.stroke(new Path2D('M21 33V51M32 33V51M43 33V51')); c.restore();
  c.fillStyle = TINTA; c.font = '700 40px "Red Hat Display"'; c.textBaseline = 'alphabetic'; c.fillText('Preço Aberto', L + 56, 104);

  // título numa linha só, com espaço de sobra acima e abaixo
  c.font = '800 132px "Big Shoulders Display"'; c.fillText(dados.titulo, L, 252);
  c.font = '500 30px "Red Hat Mono"'; c.fillStyle = CINZA; c.fillText(dados.subtitulo, L, 306);

  // total na loja mais barata
  const ty = 342, th = 150;
  c.fillStyle = LARANJA; rr(c, L, ty, W - 2 * L, th, 22); c.fill();
  c.fillStyle = 'rgba(255,255,255,.95)'; c.font = '600 32px "Red Hat Text"'; c.fillText('Mercado mais barato', L + 44, ty + 62);
  c.font = '800 44px "Red Hat Display"'; c.fillText(dados.loja, L + 44, ty + 112);
  // o total fica no meio da faixa, na vertical (a altura dos números vem da própria fonte)
  c.fillStyle = '#fff'; c.font = '800 108px "Big Shoulders Display"';
  const alto = c.measureText('0').actualBoundingBoxAscent;
  c.textAlign = 'right'; c.fillText(dados.total, W - L - 44, ty + th / 2 + alto / 2); c.textAlign = 'left';

  // a lista da pessoa
  const topo = ty + th + 36, fim = H - 150, maxLinhas = 15;
  let itens = dados.itens;
  let resto = 0;
  if (itens.length > maxLinhas) { resto = itens.length - (maxLinhas - 1); itens = itens.slice(0, maxLinhas - 1); }
  const n = itens.length + (resto ? 1 : 0);
  const passo = Math.min(62, Math.floor((fim - topo) / Math.max(1, n))), fonte = Math.max(26, Math.min(34, Math.round(passo * 0.55)));
  itens.forEach((it, k) => {
    const y = topo + k * passo + passo * 0.68;
    c.fillStyle = TINTA; c.font = `600 ${fonte}px "Red Hat Text"`;
    let nome = it.nome; const livre = W - 2 * L - 250;
    while (c.measureText(nome).width > livre && nome.length > 4) nome = nome.slice(0, -2);
    if (nome !== it.nome) nome = nome.trimEnd() + '…';
    c.fillText(nome, L, y);
    const larguraNome = c.measureText(nome).width;
    if (it.tam) { c.fillStyle = CLARO; c.font = `500 ${Math.round(fonte * 0.8)}px "Red Hat Mono"`; if (larguraNome + 24 < livre) c.fillText(it.tam, L + larguraNome + 18, y); }
    c.textAlign = 'right'; c.font = `800 ${fonte}px "Red Hat Display"`; c.fillStyle = it.valor ? TINTA : CLARO;
    c.fillText(it.valor || 'sem preço', W - L, y); c.textAlign = 'left';
    c.fillStyle = 'rgba(22,22,26,.10)'; c.fillRect(L, topo + (k + 1) * passo - 1, W - 2 * L, 2);
  });
  if (resto) { c.fillStyle = CINZA; c.font = `600 ${fonte}px "Red Hat Text"`; c.fillText(`e mais ${resto} ${resto === 1 ? 'item' : 'itens'}`, L, topo + itens.length * passo + passo * 0.68); }

  // rodapé
  c.fillStyle = TINTA; c.fillRect(L, H - 112, W - 2 * L, 3);
  c.fillStyle = CINZA; c.font = '500 26px "Red Hat Mono"'; c.fillText(dados.rodape, L, H - 66);
  c.fillStyle = TINTA; c.font = '600 28px "Red Hat Mono"'; c.textAlign = 'right'; c.fillText('theoscala45.github.io/preco-do-dia-a-dia', W - L, H - 28); c.textAlign = 'left';
  return new Promise(res => cv.toBlob(res, 'image/png'));
}

// no celular, abre o menu do sistema com a imagem (que tem "Salvar imagem"); no computador, baixa o arquivo
// Devolve "salva" (baixou), "pronta" (abriu o menu do sistema) ou "" (cancelou ou não deu); o botão mostra "Preparando" enquanto isso
// (ocupado() em base.js, quem chama)
export async function salvarFoto(dados, nomeArquivo, desenhar = desenharCartao) {
  const blob = await desenhar(dados);
  if (!blob) { toast('Não deu para criar a imagem neste navegador.'); return ''; }
  const arquivo = new File([blob], nomeArquivo, { type: 'image/png' });
  const toque = matchMedia('(pointer: coarse)').matches;
  if (toque && navigator.canShare && navigator.canShare({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo], title: dados.titulo }); return 'pronta'; }
    catch (e) { if (e && e.name === 'AbortError') return ''; }
  }
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = nomeArquivo; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('Imagem salva na pasta de downloads');
  return 'salva';
}
