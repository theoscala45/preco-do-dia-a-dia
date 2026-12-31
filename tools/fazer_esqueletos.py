"""Esqueletos das páginas, tirados da própria página pronta (30/12/2026, pedido do Theo: "os esqueletos não refletem o que
realmente aparece na tela quando carrega").

Abre cada página com os preços já carregados, copia o começo dela (o que cabe em pouco mais de duas telas, no computador e no
celular) e grava essa cópia no HTML, dentro da tela de espera. Na cópia, cada texto vira uma barra cinza do tamanho exato das
linhas, campos e botões viram blocos, cartões ficam com fundo claro e o mapa vira uma área cinza (as regras estão em
assets/css/etiqueta.css, "espera"). Como a cópia usa as mesmas classes e o mesmo CSS da página, o esqueleto fica no lugar
certo em qualquer largura de tela.

Rodar de novo quando o desenho de uma página mudar (não precisa por causa dos preços do dia):
    python tools/fazer_esqueletos.py            (todas as páginas)
    python tools/fazer_esqueletos.py lista.html (só uma)
Precisa do Playwright (pip install playwright) e do Google Chrome instalado. Não mexe em nada além do bloco marcado com
<!--esqueleto--> ... <!--/esqueleto--> de cada página.
"""
import functools, http.server, pathlib, re, sys, threading
from playwright.sync_api import sync_playwright

RAIZ = pathlib.Path(__file__).resolve().parent.parent
PAGINAS = {"index.html": "", "produtos.html": "", "produto.html": "?p=P001", "lista.html": "", "inflacao.html": "",
           "metodo.html": "", "sobre.html": "", "contato.html": "", "privacidade.html": "", "termos.html": "", "404.html": ""}
# Duas cópias por página, cada uma tirada na sua tela (no celular, partes da página são montadas de outro jeito): a do
# computador aparece a partir de 861 px de largura e a do celular até 860 px (etiqueta.css). Cada uma leva o que começa
# até 2,2 telas do topo.
TELAS = {"pc": dict(viewport={"width": 1366, "height": 820}),
         "cel": dict(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=3)}
ALTURAS = 2.2

MARCAR = r"""(limite) => {
  const main = document.querySelector('main'), fundo = getComputedStyle(document.body).backgroundColor;
  const alfa = c => { const m = c.match(/rgba?\(([^)]*)\)/); if (!m) return 0; const p = m[1].split(/[\s,\/]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) : 1; };
  // fundo com imagem conta como cartão; degradê só se tiver alguma cor (o branco que esmaece sobre o mapa não conta)
  const colorido = img => img !== 'none' && (img.includes('url(') || (img.match(/rgba?\([^)]*\)/g) || []).some(c => {
    const p = c.match(/[\d.]+/g).map(Number); return (p.length < 4 || p[3] > 0.04) && Math.min(p[0], p[1], p[2]) < 235; }));
  const branco = c => { const p = c.match(/[\d.]+/g).map(Number); return Math.min(p[0], p[1], p[2]) >= 252; };
  const MAPAS = ['mapa', 'mapaRota', 'mapaInfl'];   // os mapas (MapLibre) podem ainda não ter aparecido na hora da cópia
  for (const el of [main, ...main.querySelectorAll('*')]) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || el.closest('svg') && el.localName !== 'svg') continue;
    const r = el.getBoundingClientRect();
    if (r.top + scrollY > limite) continue;
    el.dataset.esqV = '1';
    let c = el.dataset.esqC || '';
    const tag = el.localName;
    const visto = cs.opacity !== '0' && cs.visibility !== 'hidden';
    const fundoA = alfa(cs.backgroundColor), img = cs.backgroundImage;
    const desenhado = fundoA > 0.04 || img !== 'none' || parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderBottomWidth) > 0;
    if (el.classList.contains('maplibregl-map') || el.classList.contains('mapa-fotos') || MAPAS.includes(el.id)) c = 'mapa';   // mapa-fotos: a foto do mapa no celular
    else if (['input', 'select', 'textarea', 'button'].includes(tag)) { if (visto && desenhado) c = 'cheio'; }   // campo invisível por cima de outro (caixas do CEP) não conta
    else if (['svg', 'canvas', 'img', 'video', 'picture'].includes(tag)) c = r.width * r.height > 40000 ? 'quadro' : 'cheio';
    else if (!c && (fundoA > 0.04 || img !== 'none')) {
      // fundo colorido (ou foto) vira cartão claro; fundo branco, ou degradê só de branco (o que esmaece sobre o mapa), fica como é
      c = colorido(img) || (fundoA > 0.04 && cs.backgroundColor !== fundo && !branco(cs.backgroundColor)) ? 'quadro' : 'branco';
    }
    if (c) el.dataset.esqC = c;
  }
}"""

COPIAR = r"""(tela) => {
  const main = document.querySelector('main'), copia = main.cloneNode(true);
  const GANCHOS = ['surge', 'titulo', 'subtitulo', 'depois', 'junto', 'conta', 'fila', 'desliza'];   // ganchos de animação do base.js
  const FICA = new Set(['class', 'style', 'open', 'type', 'width', 'height', 'viewbox', 'colspan', 'rowspan', 'rows', 'cols', 'size',
    'start', 'aria-pressed', 'aria-selected', 'aria-current', 'aria-expanded', 'aria-checked', 'disabled', 'checked', 'placeholder']);
  // a página foi aberta sem animações: o que ficou no style (posição das bolinhas, por exemplo) é o estado final e fica
  const ESTILO_SAI = /^(will-change|view-transition-name|transition.*|animation.*|pointer-events|cursor|touch-action|user-select)$/;
  const ids = new Set(), conta = { el: 0, txt: 0, img: 0 };
  for (const el of [...copia.querySelectorAll('*')]) if (!el.dataset?.esqV) el.remove();
  for (const el of [copia, ...copia.querySelectorAll('*')]) {
    conta.el++;
    const c = el.dataset.esqC;
    if (c === 'mapa' || ['svg', 'canvas', 'video', 'picture', 'select', 'textarea'].includes(el.localName)) el.replaceChildren();
    if (['img', 'canvas', 'video', 'picture'].includes(el.localName)) conta.img++;
    el.classList.remove('fora');   // a foto do mapa no celular (celular.css): some quando o mapa de verdade aparece; no esqueleto fica
    if (el.hasAttribute('data-junto')) el.classList.add('esq-junto');   // título com letras de peso variável (proximidade.js)
    if (el.id) { ids.add(el.id); el.setAttribute('data-eid', el.id); }
    for (const a of [...el.attributes]) {
      const n = a.name.toLowerCase();
      if (n === 'data-eid') continue;
      if (n.startsWith('data-')) { if (n.startsWith('data-esq') || GANCHOS.includes(n.slice(5))) el.removeAttribute(a.name); continue; }
      if (!FICA.has(n)) el.removeAttribute(a.name);
    }
    if (el.getAttribute('style')) {
      const s = el.style;
      const PADRAO = { translate: 'none', rotate: 'none', scale: 'none', opacity: '1', visibility: 'inherit' };   // o que o GSAP deixa e não muda nada
      for (const p of [...s]) if (ESTILO_SAI.test(p) || PADRAO[p] === s.getPropertyValue(p)) s.removeProperty(p);
      if (!s.length) el.removeAttribute('style');
    }
    if (c) el.classList.add('esq-' + c);
  }
  // textos: cada pedaço vira um <span class="esq-t"> (a barra cinza segue as linhas do texto)
  const andar = document.createTreeWalker(copia, NodeFilter.SHOW_TEXT);
  const textos = [];
  while (andar.nextNode()) textos.push(andar.currentNode);
  for (const t of textos) {
    const pai = t.parentElement;
    if (!t.data.trim() || pai.closest('.esq-cheio, .esq-mapa, svg, select, textarea, style, script')) continue;
    const m = t.data.match(/^(\s*)([\s\S]*?)(\s*)$/), s = document.createElement('span');
    s.className = 'esq-t'; s.textContent = m[2];
    t.replaceWith(...[m[1], s, m[3]].filter(x => x !== ''));
    conta.txt++;
  }
  // O título da página inicial, no computador com mouse, tem cada letra numa caixa própria no peso 650 (proximidade.js), e
  // as linhas quebram nesse desenho. A cópia leva as mesmas caixas; o CSS só as liga onde o proximidade.js liga as dele.
  for (const s of copia.querySelectorAll('.esq-junto .esq-t')) {
    s.replaceChildren(...s.textContent.split(/\s+/).flatMap((p, i) => {
      const w = document.createElement('span'); w.className = 'esq-p';
      for (const ch of p) w.append(Object.assign(document.createElement('span'), { className: 'esq-l', textContent: ch }));
      return i ? [' ', w] : [w];
    }));
  }
  copia.classList.add('esq-pagina', 'esq-' + tela);
  // no celular o topo não fica por cima da página (ocupa espaço): a cópia começa onde a página começa
  const topo = main.getBoundingClientRect().top + scrollY;
  if (topo > 0.5) copia.style.marginTop = Math.round(topo) + 'px';
  copia.setAttribute('inert', '');
  copia.removeAttribute('data-eid');   // o main da página não tem id; se tiver, a cópia não precisa
  // as regras de CSS que usam o id de um elemento copiado valem também para a cópia (com o mesmo peso de um id)
  const regras = [];
  const troca = sel => sel.replace(/#([A-Za-z][\w-]*)/g, (m, id) => ids.has(id) ? `:is(#esq-nunca,[data-eid="${id}"])` : m);
  const visita = (lista, envolve) => { for (const r of lista) {
    if (r instanceof CSSStyleRule) { if (r.selectorText.includes('#') && !/\.(anima|mostra|pronto|do-card)\b|:hover|:focus/.test(r.selectorText)) { const s = troca(r.selectorText); if (s !== r.selectorText) regras.push(envolve(`${s}{${r.style.cssText}}`)); } }
    else if (r instanceof CSSMediaRule) visita(r.cssRules, t => envolve(`@media ${r.conditionText}{${t}}`));
    else if (r instanceof CSSSupportsRule) visita(r.cssRules, t => envolve(`@supports ${r.conditionText}{${t}}`));
  } };
  for (const f of document.styleSheets) { try { if (f.href && new URL(f.href).origin === location.origin) visita(f.cssRules, t => t); } catch (e) {} }
  const html = copia.outerHTML.replace(/^<main/, '<div').replace(/<\/main>$/, '</div>');
  return { html, regras, conta };
}"""


class Calado(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


class Servidor(http.server.ThreadingHTTPServer):
    request_queue_size = 128   # a fila padrão (5) estoura com os módulos da página e o navegador recebe "connection reset"
    daemon_threads = True


def servir():
    s = Servidor(("127.0.0.1", 0), functools.partial(Calado, directory=str(RAIZ)))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


def gravar(pagina, copias, regras):
    arq = RAIZ / pagina
    txt = arq.read_text(encoding="utf-8")
    bloco = "<!--esqueleto-->" + re.sub(r"\s+", " ", "".join(copias)) + "<!--/esqueleto-->"   # espaços juntos: o HTML trata igual
    if "<!--esqueleto-->" in txt:
        txt = re.sub(r"<!--esqueleto-->.*?<!--/esqueleto-->", lambda m: bloco, txt, count=1, flags=re.S)
    else:   # primeira vez: troca o esqueleto feito à mão (o <div class="esq-pagina"> antes do anel)
        txt, n = re.subn(r'<div class="esq-pagina[^"]*">.*?(?=<span class="espera-anel">)', lambda m: bloco, txt, count=1, flags=re.S)
        if not n:
            raise SystemExit(f"{pagina}: não achei onde pôr o esqueleto")
    estilo = "<!--esqueleto-css--><style>" + "".join(regras) + "</style><!--/esqueleto-css-->" if regras else ""
    if "<!--esqueleto-css-->" in txt:
        txt = re.sub(r"<!--esqueleto-css-->.*?<!--/esqueleto-css-->", lambda m: estilo, txt, count=1, flags=re.S)
    elif estilo:
        txt = txt.replace("</head>", estilo + "\n</head>", 1)
    arq.write_text(txt, encoding="utf-8")


def main():
    escolhidas = sys.argv[1:] or list(PAGINAS)
    s = servir()
    base = f"http://127.0.0.1:{s.server_address[1]}/"
    with sync_playwright() as pw:
        nav = pw.chromium.launch(channel="chrome", headless=True)
        for pagina in escolhidas:
            copias, regras, partes = [], [], []
            for tela, op in TELAS.items():
                # sem animações (reduzir movimento): a página fica parada no estado final, sem títulos picados em palavras
                ctx = nav.new_context(reduced_motion="reduce", **op)
                pg = ctx.new_page()
                pg.goto(base + pagina + PAGINAS[pagina], wait_until="load")
                pg.wait_for_function("document.documentElement.classList.contains('pronto')", timeout=30000)
                pg.wait_for_timeout(1500)
                pg.evaluate(MARCAR, int(op["viewport"]["height"] * ALTURAS))
                r = pg.evaluate(COPIAR, tela)
                ctx.close()
                copias.append(r["html"]); regras += r["regras"]
                partes.append(f"{tela} {r['conta']['el']} elementos e {len(r['html']) // 1024} KB")
            regras = list(dict.fromkeys(regras))
            gravar(pagina, copias, regras)
            print(f"{pagina}: {', '.join(partes)}, {len(regras)} regras de id")
        nav.close()
    s.shutdown()


if __name__ == "__main__":
    main()
