"""Coletor de precos: abre a pagina de cada produto num navegador, informa o CEP e anota o preco que a pagina mostra.

Uso:
  python3 coletor/coletar.py                      -> todas as redes prontas, os 25 CEPs
  python3 coletor/coletar.py --ceps C06,C18       -> so esses pontos
  python3 coletor/coletar.py --zona Sul           -> so os pontos de uma zona
  python3 coletor/coletar.py --zona Distritos     -> so as lojas novas do mapa das lojas (ver lojas_dos_distritos)
  python3 coletor/coletar.py --redes nagumo --com-distritos -> uma rede so, nos 25 pontos e nas lojas novas (o que a
                                                    coleta da noite faz: uma parte por rede, todas ao mesmo tempo)
  python3 coletor/coletar.py --limite 5           -> so os 5 primeiros produtos (para testar)
  python3 coletor/coletar.py --saida pasta        -> grava precos.csv e execucoes.csv nessa pasta, em vez de data/
  python3 coletor/coletar.py --diagnostico pasta  -> guarda foto e texto da pagina quando algo falha

Regras (ver data/LEIAME.md):
- So paginas normais de produto, uma por vez, devagar. Nada de busca nem de endereco interno.
- Obedece ao robots.txt. Pagina bloqueada nao e lida.
- So fatos: preco, nome e tamanho. Fotos e fontes nem sao baixadas.
- Guarda o nome e o tamanho que a pagina mostra, nao os do endereco.
- Produto sem preco na regiao entra como disponivel = nao. E dado, nao erro.
- Se um CEP falha, registra em execucoes.csv, pula e segue.
- Se a rede bloquear o coletor (erro 403 ou 429, captcha), para a rede na hora. Nao tenta contornar.

Saida padrao: data/precos/AAAA-MM.csv (uma linha por produto, CEP e dia) e data/execucoes.csv (uma linha por rede, CEP e dia).
As linhas de execucao sao gravadas a cada CEP, para nada se perder se o tempo acabar no meio.
"""
import argparse, base64, csv, datetime, gzip, html, json, os, random, re, sys, time, traceback, urllib.error, urllib.parse, urllib.request, urllib.robotparser
from zoneinfo import ZoneInfo

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SP = ZoneInfo("America/Sao_Paulo")
COLUNAS = ["data", "rede_id", "produto_id", "cep_id", "preco_reais", "unidade_de_venda", "disponivel", "nome_na_pagina", "tamanho_na_pagina", "lido_em"]
COLUNAS_EXEC = ["data", "rede_id", "cep_id", "produtos_tentados", "produtos_lidos", "resultado", "erro", "loja"]
LINKS_QUE_ENTRAM = {"achado", "variante"}      # status de data/links.csv que o coletor le
PAUSA = (2.0, 3.5)                             # segundos entre uma pagina e a proxima
TAMANHO = re.compile(r"(\d+(?:[.,]\d+)?\s?(?:kg|g|gr|ml|l|lt|un|unid|unidades|rolos|m)\b(?:\s?pague\s?\d+\s?\w+)?)", re.I)


class SemEntrega(Exception):
    """a rede nao entrega no CEP (o Oba avisa na propria pagina): fica registrado, sem contar como falha"""


class Bloqueio(Exception):
    """A rede recusou o coletor. Para tudo nessa rede."""


def ler(caminho):
    if not os.path.exists(caminho): return []
    with open(caminho, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def acrescentar(caminho, colunas, linhas):
    if not linhas: return
    os.makedirs(os.path.dirname(caminho) or ".", exist_ok=True)
    novo = not os.path.exists(caminho) or os.path.getsize(caminho) == 0
    with open(caminho, "a", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=colunas, lineterminator="\n")
        if novo: w.writeheader()
        w.writerows(linhas)


def agora():
    return datetime.datetime.now(SP)


def reais(texto):
    """'R$ 26,39 un' -> ('26.39', 'un'). Devolve (None, '') se nao houver preco."""
    m = re.search(r"R\$\s*([\d.]+,\d{2})\s*([^\s\d]*)", texto.replace("\xa0", " "))
    if not m: return None, ""
    return m.group(1).replace(".", "").replace(",", "."), m.group(2).strip().lower()


def semacento(texto):
    import unicodedata
    return unicodedata.normalize("NFD", texto or "").encode("ascii", "ignore").decode().lower()


def tamanho_do_nome(nome):
    achados = TAMANHO.findall(nome)
    return achados[-1].strip() if achados else ""


class Tenda:
    """Tenda Atacado. Sem CEP, a pagina mostra o preco borrado e um aviso. Ao receber os 8 numeros do CEP
    (numa janela da propria pagina), ela busca o preco da regiao e tira o borrao. Nas paginas seguintes ela lembra o CEP.
    O preco vem em um de dois blocos: o comum (SimplePriceComponent) ou o de promocao (PriceDiscountComponent),
    que mostra o preco antigo riscado e o novo. O coletor guarda o novo: e o que a pessoa paga."""
    rede_id = "tenda"
    # em 23/11/2026 o site respondeu 429 (pedidos demais) num CEP: a pausa entre paginas e maior que nas outras redes.
    # Se acontecer de novo, a combinacao com o Theo e pausar o Tenda e avisar.
    pausa = (5.0, 8.0)
    site = "https://www.tendaatacado.com.br"
    hosts = ("tendaatacado.com.br",)   # enderecos que a pagina precisa para mostrar o preco; o resto e bloqueado
    loja = ""
    BLOCO = ".position-prices :is(.SimplePriceComponent, .PriceDiscountComponent)"

    def esperar_bloco(self, pg, espera):
        """Espera um bloco de preco aparecer. Devolve 'limpo', 'borrado' ou None (so o esqueleto de carregamento)."""
        try:
            pg.locator(self.BLOCO).first.wait_for(state="visible", timeout=espera)
        except Exception:
            return None
        return "borrado" if "price-blur" in (pg.locator(self.BLOCO).first.get_attribute("class") or "") else "limpo"

    def informar_cep(self, pg, cep):
        campo = pg.locator("#shipping-cep")
        if not campo.is_visible():
            aviso = pg.locator(".CepDisclaimer .open-modal")
            # a janela de fundo da propria pagina pode ficar por cima do aviso: o clique vai direto nele
            if aviso.count(): aviso.first.click(force=True)
        campo.wait_for(state="visible", timeout=15000)
        campo.click()
        pg.keyboard.press("Home")
        pg.keyboard.type(re.sub(r"\D", "", cep), delay=130)
        try:
            pg.locator(self.BLOCO + ":not(.price-blur)").first.wait_for(state="visible", timeout=25000)
        except Exception:
            # Se (C04), conferido em 20/12/2026: a janela "Modalidade de entrega" diz "Nao localizamos nenhuma loja
            # proxima ao CEP informado" e so oferece retirar na loja. Nao e falha: o Tenda nao entrega ali.
            if pg.get_by_text(re.compile(r"localizamos nenhuma loja", re.I)).count():
                raise SemEntrega("o site avisa que nenhuma loja entrega neste CEP (so retirada na loja)")
            erro = (pg.locator(".error-cep").first.inner_text() if pg.locator(".error-cep").count() else "").strip()
            raise RuntimeError("a pagina nao aceitou o CEP" + (f": {erro}" if erro else ""))

    def ler_produto(self, pg, cep, cep_dado):
        """Devolve (dict do produto, cep_dado). Produto sem preco na regiao volta com disponivel = False."""
        pg.locator("h1").first.wait_for(state="visible", timeout=25000)
        nome = pg.locator("h1").first.inner_text().strip()
        if cep_dado:
            # a pagina desenha o preco borrado por um instante e so depois aplica a regiao que ja conhece
            try:
                pg.locator(self.BLOCO + ":not(.price-blur)").first.wait_for(state="visible", timeout=15000)
                estado = "limpo"
            except Exception:
                estado = self.esperar_bloco(pg, 1000)
        else:
            estado = self.esperar_bloco(pg, 15000)
        if estado == "borrado" or (estado is None and not cep_dado and pg.locator(".CepDisclaimer").count()):
            self.informar_cep(pg, cep)
            cep_dado, estado = True, "limpo"
        if estado is None:
            # o bloco de preco nunca apareceu, mesmo com o CEP dado: a rede nao vende o produto nesta regiao hoje
            return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": None, "unidade": "", "disponivel": False}, cep_dado
        bloco = pg.locator(self.BLOCO).first
        novo = bloco.locator(".card-new-price")
        preco, unidade = reais(novo.first.inner_text() if novo.count() else bloco.inner_text())
        if preco is None:
            raise RuntimeError("bloco de preco sem valor")
        return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": preco, "unidade": unidade, "disponivel": True}, cep_dado


class Atacadao:
    """Atacadao. O preco muda por loja. Para cada CEP, o coletor abre a barra "para o CEP" da propria pagina,
    escolhe "Retirada na Loja", digita o CEP e fica com a primeira loja da lista, que o site ordena da mais perto
    para a mais longe. So algumas lojas fazem retirada pela internet (em 11/2026: Aricanduva, Penha, Vila Maria,
    Tatuape, Villa Lobos, Tambore), entao a loja usada pode ficar longe do CEP. O preco e o da loja de retirada. A loja vale para as paginas seguintes. O site mostra dois precos: o de 1 unidade e o de
    atacado ("a partir de N unidades"). O coletor guarda o de 1 unidade, que aparece no resumo da compra."""
    rede_id = "atacadao"
    site = "https://www.atacadao.com.br"
    hosts = ("atacadao.com.br", "cloud.carrefour.com.br", "vtexassets.com", "vteximg.com.br")
    por_loja = True   # varios CEPs caem na mesma loja: cada loja e lida uma vez por noite
    loja = ""
    TITULO = "[data-test=product-details-title]"

    def escolher_loja(self, pg, cep):
        pg.wait_for_timeout(2500)   # a barra da regiao so responde depois que a pagina termina de montar
        # o botao do CEP na barra do topo abre a janela "Como deseja comprar?"
        pg.locator("[data-test-id=regionalization-bar-zip-btn-desktop] >> visible=true").first.click()
        pg.locator("text=Retirada na Loja >> visible=true").first.click()
        campo = pg.locator('input[placeholder*="02170-901"] >> visible=true').first
        campo.wait_for(state="visible", timeout=15000)
        campo.click()
        pg.keyboard.type(re.sub(r"\D", "", cep), delay=120)
        pg.keyboard.press("Enter")
        primeira = pg.locator("text=/^Loja - / >> visible=true").first
        primeira.wait_for(state="visible", timeout=20000)
        primeira.click()
        pg.locator("role=button[name=/continuar/i] >> visible=true").first.click()
        barra = pg.locator("[data-test-id=regionalization-bar] >> visible=true").first
        pg.wait_for_function("t => document.body.innerText.includes(t)", arg="Retire na Loja", timeout=20000)
        m = re.search(r"Loja - ([^\n]+?)\s*(para o CEP|$)", barra.inner_text().replace("\n", " "))
        self.loja = m.group(1).strip() if m else ""

    def ler_produto(self, pg, cep, cep_dado):
        pg.locator(self.TITULO).first.wait_for(state="visible", timeout=25000)
        if not cep_dado:
            self.escolher_loja(pg, cep)
            cep_dado = True
            pg.wait_for_timeout(2500)
        nome = pg.locator(self.TITULO).first.inner_text().strip()
        # o preco carrega depois do titulo: espera o resumo da compra ou o aviso de indisponivel
        try:
            pg.wait_for_function("() => /unidade\\s*·\\s*R\\$|R\\$\\s*[\\d.]+,\\d{2}\\s*\\/\\s*kg|Produto indispon/i.test(document.body.innerText)", timeout=15000)
        except Exception:
            raise RuntimeError("preco nao apareceu")
        js = """t => { let e = document.querySelector(t); for (let i = 0; i < 8 && e && !/Resumo da compra|indispon/i.test(e.innerText); i++) e = e.parentElement; return e ? e.innerText : ''; }"""
        # a espera acima aceita o "/kg" dos produtos parecidos, la embaixo; o bloco do proprio produto pode
        # ainda estar montando. Le de novo algumas vezes antes de desistir.
        for _ in range(4):
            texto = pg.evaluate(js, self.TITULO)
            m = re.search(r"1\s*unidade\s*·\s*R\$\s*([\d.]+,\d{2})", texto)
            kg = re.search(r"R\$\s*([\d.]+,\d{2})\s*/\s*kg", texto, re.I)
            if m or kg or re.search(r"Produto indispon", texto, re.I): break
            pg.wait_for_timeout(2000)
        if not m and kg:
            # produto de peso variavel (carnes): a pagina mostra o preco da peca e o do quilo; vale o do quilo
            return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": kg.group(1).replace(".", "").replace(",", "."), "unidade": "kg", "disponivel": True}, cep_dado
        if not m:
            if re.search(r"Produto indispon", texto, re.I):
                return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": None, "unidade": "", "disponivel": False}, cep_dado
            raise RuntimeError("preco de 1 unidade nao encontrado")
        return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": m.group(1).replace(".", "").replace(",", "."), "unidade": "un", "disponivel": True}, cep_dado


class Carrefour:
    """Carrefour (mercado.carrefour.com.br). O site mostra uma tela de captcha para navegadores automaticos, e o
    projeto nao contorna bloqueios. Por isso o coletor nao informa CEP: baixa so a pagina normal do produto, como
    faz com o sitemap, e le o preco padrao que ela traz nos dados padronizados de produto (schema.org: nome, preco
    e estoque). E um preco unico para a cidade, o que o site mostra antes de alguem informar o CEP.
    Para ter preco por CEP, o caminho e pedir autorizacao ao Carrefour (docs/emails-para-as-redes.md)."""
    rede_id = "carrefour"
    site = "https://mercado.carrefour.com.br"
    preco_unico = True
    loja = ""

    def ler_pagina(self, url):
        req = urllib.request.Request(urllib.parse.quote(url, safe=":/%"), headers={"User-Agent": "Mozilla/5.0 (preco-do-dia-a-dia)"})
        with urllib.request.urlopen(req, timeout=60) as r:
            if r.status in (403, 429): raise Bloqueio(f"a rede respondeu {r.status}")
            h = r.read().decode("utf-8", "replace")
        if re.search(r"<title>\s*(captcha|just a moment|attention required)", h, re.I):
            raise Bloqueio("pagina de bloqueio (captcha)")
        nome = re.search(r'data-testid="pdp-product-name"[^>]*>([^<]+)', h)
        if not nome:
            raise RuntimeError("pagina sem nome de produto (pode nao existir mais)")
        nome = html.unescape(nome.group(1)).strip()
        oferta = re.search(r'"offers":\{[^}]*?"price":([\d.]+)[^}]*?"availability":"[^"]*/(\w+)"', h)
        if not oferta or oferta.group(2) != "InStock":
            return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": None, "unidade": "", "disponivel": False}
        return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": f"{float(oferta.group(1)):.2f}", "unidade": "un", "disponivel": True}


class Sonda:
    """Sonda (sondadelivery.com.br). O preco e unico: a pagina de produto mostra o preco sem pedir CEP. A pagina
    abre sem navegador e traz os dados padronizados de produto (schema.org: nome, preco e estoque), como no
    Carrefour. O sitemap do site e de 2023 e quase nao tem produtos, entao os links foram achados percorrendo as
    paginas de categoria."""
    rede_id = "sonda"
    # 21/12/2026: bloqueou depois de ~100 paginas (de ~190, as duas cestas); volta em 23/12 com pausa maior
    pausa = (6.0, 10.0)
    site = "https://www.sondadelivery.com.br"
    preco_unico = True
    loja = ""

    def ler_pagina(self, url):
        return ler_schema(url, "/produto/")


class SantaLuzia:
    """Casa Santa Luzia (santaluzia.com.br). Loja unica, entao o preco e unico. A pagina de produto abre sem
    navegador e traz os dados padronizados de produto (schema.org). Os links vieram do sitemap do site."""
    rede_id = "santa-luzia"
    site = "https://www.santaluzia.com.br"
    preco_unico = True
    loja = ""

    def ler_pagina(self, url):
        return ler_schema(url, "/p")


class StMarche:
    """St Marche (marche.com.br). Os termos de uso pedem autorizacao por escrito para copiar ou republicar conteudo;
    a St Marche autorizou o projeto por e-mail em 11/2026 (ver docs/emails-para-as-redes.md). Preco unico do site,
    lido sem navegador: a pagina de produto traz o nome, o preco e o estoque do produto escolhido. Os links vieram
    do sitemap."""
    rede_id = "st-marche"
    site = "https://marche.com.br"
    preco_unico = True
    loja = ""

    def ler_pagina(self, url):
        req = urllib.request.Request(urllib.parse.quote(url, safe=":/%"), headers={"User-Agent": "Mozilla/5.0 (preco-do-dia-a-dia)"})
        with urllib.request.urlopen(req, timeout=60) as r:
            final, corpo = r.geturl(), r.read()
        if corpo[:2] == b"\x1f\x8b":
            corpo = gzip.decompress(corpo)
        h = corpo.decode("utf-8", "replace")
        if "Verifying your connection" in h[:3000]:
            raise Bloqueio("pagina de verificacao de conexao")
        if "/products/" not in final:
            raise RuntimeError("pagina nao existe mais (o site mandou para outra pagina)")
        m = re.search(r'"selectedVariant":\{"availableForSale":(true|false).*?"price":\{"amount":"([\d.]+)".*?"product":\{"title":"((?:[^"\\]|\\.)*)"', h, re.S)
        if not m:
            raise RuntimeError("pagina sem dados de produto")
        nome = html.unescape(json.loads('"' + m.group(3) + '"')).strip()
        if m.group(1) != "true":
            return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": None, "unidade": "", "disponivel": False}
        preco = f"{float(m.group(2)):.2f}"
        # frutas, verduras e carnes: a pagina mostra "R$ 11,99 /kg" e o preco e o do quilo
        por_kg = re.search(r"R\$\s*" + re.escape(preco.replace(".", ",")) + r"\s*(?:<[^>]*>\s*)*/\s*kg", h, re.I)
        return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": preco, "unidade": "kg" if por_kg else "un", "disponivel": True}


class Hirota:
    """Hirota Food (lojahirota.com.br). O preco muda um pouco de loja para loja (conferido em 11/2026: a maioria igual,
    carnes e alguns itens diferentes). O site so abre em navegador e oferece 5 lojas de retirada: Nazare (Ipiranga),
    Morumbi, Santa Cecilia, Vila Formosa e Campo Belo. Para cada CEP, o coletor escolhe a loja de retirada mais perto
    do ponto, em linha reta, e le o preco dela. Sem sitemap e com a busca bloqueada pelo robots.txt, os links foram
    achados percorrendo as paginas de departamento."""
    rede_id = "hirota"
    site = "https://www.lojahirota.com.br"
    hosts = ("lojahirota.com.br", "vipcommerce.com.br")
    por_loja = True
    loja = ""
    LOJAS = {"Delivery Nazaré": (-23.5954603, -46.6097547), "Delivery Morumbi": (-23.6185630, -46.7412821),
             "Delivery S.Cecilia": (-23.5330740, -46.6571490), "Delivery H. Online V.Formosa": (-23.5647236, -46.5462619),
             "Delivery Campo Belo": (-23.6173027, -46.6778460)}
    ENDERECOS = {"Delivery Nazaré": "Nazaré (Av. Nazaré, 1299)", "Delivery Morumbi": "Morumbi (Av. Dr. Guilherme Dumont Vilares, 1450)",
                 "Delivery S.Cecilia": "Santa Cecília (Av. Gen. Olímpio da Silveira, 39)", "Delivery H. Online V.Formosa": "Vila Formosa (Av. Dr. Eduardo Cotching, 1628)",
                 "Delivery Campo Belo": "Campo Belo (R. Vieira de Morais, 263)"}

    def loja_do_cep(self, cep):
        pontos = json.load(open(os.path.join(RAIZ, "assets", "geo.json"), encoding="utf-8"))["pontos"]
        p = next((x for x in pontos if x["cep"] == cep), None)
        if p: return self.loja_perto(p["lat"], p["lon"])
        # zona Distritos: o CEP e o de um distrito (data/distritos_ceps.csv)
        d = next(x for x in ler(os.path.join(RAIZ, "data", "distritos_ceps.csv")) if cep in (x["cep"], x["cep_reserva"]))
        return self.loja_perto(float(d["lat"]), float(d["lon"]))

    def loja_perto(self, lat, lon):
        """a loja de retirada mais perto de um lugar, em linha reta (tambem usada pelo mapa das lojas)"""
        dist = lambda k: ((self.LOJAS[k][0] - lat) * 111) ** 2 + ((self.LOJAS[k][1] - lon) * 102) ** 2
        return min(self.LOJAS, key=dist)

    def escolher_loja(self, pg, cep):
        url, nome = pg.url, self.loja_do_cep(cep)
        # de madrugada o site as vezes demora a responder ao clique (20/11/2026: 7 CEPs falharam assim e
        # funcionaram de dia): tenta ate 3 vezes, abrindo a pagina de novo e esperando um pouco mais a cada vez
        for tentativa in range(3):
            try:
                pg.locator("text=Retirar na loja >> visible=true").first.click(timeout=30000)
                pg.locator(".vip-selectable-tile", has_text=nome).first.wait_for(state="visible", timeout=20000)
                pg.locator(".vip-selectable-tile", has_text=nome).first.click(force=True)
                break
            except Exception:
                if tentativa == 2: raise
                pg.wait_for_timeout(20000 * (tentativa + 1))
                pg.goto(url, wait_until="domcontentloaded", timeout=60000)
                pg.wait_for_timeout(4000)
        pg.wait_for_timeout(2500)
        self.loja = self.ENDERECOS[nome]
        pg.goto(url, wait_until="domcontentloaded", timeout=60000)

    def ler_produto(self, pg, cep, cep_dado):
        try:
            pg.wait_for_function("() => /Adicionar a lista[\\s\\S]*?(R\\$|indispon|avise-me)/i.test(document.body.innerText)", timeout=25000)
        except Exception:
            pass
        if not cep_dado:
            self.escolher_loja(pg, cep)
            cep_dado = True
            try:
                pg.wait_for_function("() => /Adicionar a lista[\\s\\S]*?(R\\$|indispon|avise-me)/i.test(document.body.innerText)", timeout=25000)
            except Exception:
                pass
        texto = pg.evaluate("() => document.body.innerText")
        nome = re.split(r"\s+-\s+Hirota", pg.title())[0].strip()
        if "Adicionar a lista" not in texto:
            if "Tabloide de Ofertas" in texto and cep_dado:
                # a loja escolhida nao vende este produto: a pagina abre so com o cabecalho e o rodape do site.
                # E um dado (indisponivel nesta loja), nao um erro. Se for sempre assim, a revisao semanal aponta.
                nome = pg.url.rstrip("/").split("/")[-1].replace("-", " ")
                return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": None, "unidade": "", "disponivel": False}, cep_dado
            raise RuntimeError("pagina sem produto (pode nao existir mais)")
        bloco = re.split(r"Adicionar ao carrinho|Compare|Avise-me", texto.split("Adicionar a lista", 1)[1])[0]
        if not re.search(r"R\$", bloco):
            if re.search(r"indispon|esgotad|avise", texto, re.I):
                return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": None, "unidade": "", "disponivel": False}, cep_dado
            raise RuntimeError("preco nao encontrado na pagina")
        por_kg = re.search(r"R\$\s*([\d.]+,\d{2})\s*/\s*kg", bloco, re.I)
        if por_kg:   # produto vendido por peso: a pagina da o preco do quilo e o da porcao; vale o do quilo
            return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": f"{float(por_kg.group(1).replace('.', '').replace(',', '.')):.2f}", "unidade": "kg", "disponivel": True}, cep_dado
        valor = re.search(r"R\$\s*([\d.]+,\d{2})", bloco).group(1)   # numa oferta o primeiro e o preco atual
        return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": f"{float(valor.replace('.', '').replace(',', '.')):.2f}", "unidade": "un", "disponivel": True}, cep_dado


class Nagumo:
    """Nagumo (nagumo.com.br). O preco muda por loja (conferido em 11/2026: cerca de 1 produto em 10 com preco
    diferente entre lojas, mais nas frutas e carnes). Para cada CEP, o coletor abre "Trocar de Loja", digita o CEP
    e o numero 100, escolhe "Retirar na loja" e fica com a primeira loja que o site oferece para o CEP. As lojas
    ficam quase todas fora da capital ou na zona leste, entao a loja usada pode ficar longe do ponto (para a
    Bela Vista, Osasco). O site nao tem robots.txt; os links foram achados pela busca do proprio site.
    O coletor guarda o preco que a pagina mostra (numa promocao, o "Por:"); nos produtos vendidos por peso, o do
    quilo ("R$ 65,98/kg"). A disponibilidade na loja vem dos dados padronizados da pagina (schema.org)."""
    rede_id = "nagumo"
    site = "https://www.nagumo.com.br"
    hosts = ("nagumo.com.br",)
    # em 19/11/2026 o site respondeu 429 (pedidos demais) com duas zonas lendo ao mesmo tempo: aqui a pausa
    # entre paginas e maior que nas outras redes
    pausa = (8.0, 12.0)
    por_loja = True
    loja = ""

    def escolher_loja(self, pg, cep):
        # de madrugada a janela da loja as vezes nao responde (20/11/2026: 3 CEPs falharam assim e funcionaram
        # de dia): tenta ate 3 vezes, abrindo a pagina de novo e esperando um pouco mais a cada vez
        url = pg.url
        for tentativa in range(3):
            try:
                return self._escolher_loja(pg, cep, url)
            except Exception:
                if tentativa == 2: raise
                pg.wait_for_timeout(20000 * (tentativa + 1))
                pg.goto(url, wait_until="domcontentloaded", timeout=60000)
                pg.locator("text=Trocar de Loja >> visible=true").first.wait_for(state="visible", timeout=25000)

    def _escolher_loja(self, pg, cep, url):
        pg.locator("text=Trocar de Loja >> visible=true").first.click(force=True)
        janela = pg.locator("#new-switch-store-modal")
        janela.locator("input[name=cep]").wait_for(state="visible", timeout=15000)
        janela.locator("input[name=cep]").fill(re.sub(r"\D", "", cep))
        janela.locator("input[name=number]").fill("100")
        pg.wait_for_timeout(800)
        janela.locator(".zipCodeBtn").click()
        janela.get_by_text("Retirar na loja").first.wait_for(state="visible", timeout=20000)
        janela.get_by_text("Retirar na loja").first.click(force=True)
        primeira = janela.locator(".pickup__instore_city:visible").first
        primeira.wait_for(state="visible", timeout=20000)
        nome = primeira.inner_text().strip()
        endereco = janela.locator(".pickup__instore_address:visible").first.inner_text().strip()
        primeira.click(force=True)
        # a pagina recarrega com a loja nova; espera a barra do topo mostrar o nome dela
        pg.wait_for_function("t => document.body.innerText.includes('Loja ' + t)", arg=nome, timeout=30000)
        partes = [p.strip() for p in endereco.split(",")]
        self.loja = f"{nome} ({', '.join(partes[:2]).title()}, {partes[-2].title() if len(partes) > 2 else ''})".replace(", )", ")")
        for _ in range(3):
            try:
                pg.goto(url, wait_until="domcontentloaded", timeout=60000); break
            except Exception:
                pg.wait_for_timeout(4000)

    # o preco que a pagina mostra para o produto principal (fora das vitrines de "produtos parecidos")
    JS = """() => { const vis = s => [...document.querySelectorAll(s)].filter(e => e.offsetParent && !e.closest('.productCard')).map(e => e.innerText.trim());
                    return {preco: vis('.productPrice__price')[0] || '', kg: vis('.price-full-kg')[0] || ''}; }"""

    def ler_produto(self, pg, cep, cep_dado):
        pg.locator("script[type='application/ld+json']").first.wait_for(state="attached", timeout=25000)
        if not cep_dado:
            pg.locator("text=Trocar de Loja >> visible=true").first.wait_for(state="visible", timeout=25000)
            self.escolher_loja(pg, cep)
            cep_dado = True
            pg.locator("script[type='application/ld+json']").first.wait_for(state="attached", timeout=25000)
        loja = re.search(r"Loja (0\d\d-[^\n]+)", pg.locator("body").inner_text())
        if loja and self.loja and not self.loja.startswith(loja.group(1).strip()):
            raise RuntimeError(f"a pagina abriu com outra loja ({loja.group(1).strip()})")
        prod = None
        for bloco in pg.locator("script[type='application/ld+json']").all_text_contents():
            try: d = json.loads(bloco)
            except ValueError: continue
            for x in (d if isinstance(d, list) else [d]):
                if isinstance(x, dict) and x.get("@type") == "Product": prod = x
        if not prod:
            raise RuntimeError("pagina sem dados de produto (pode nao existir mais)")
        nome = html.unescape(prod.get("name", "")).strip()
        oferta = prod.get("offers") or {}
        if isinstance(oferta, list): oferta = oferta[0] if oferta else {}
        if "InStock" not in str(oferta.get("availability", "")):
            return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": None, "unidade": "", "disponivel": False}, cep_dado
        # os dados padronizados trazem o preco cheio; numa promocao ("De R$ 32,90 Por: R$ 25,90") vale o que a
        # pagina mostra. Nos produtos vendidos por peso, vale o preco do quilo ("R$ 65,98/kg").
        try:
            pg.wait_for_function("() => [...document.querySelectorAll('.productPrice__price')].some(e => e.offsetParent && !e.closest('.productCard') && /R\\$/.test(e.innerText))", timeout=20000)
        except Exception:
            raise RuntimeError("preco nao apareceu")
        pg.wait_for_timeout(800)   # o preco do quilo aparece logo depois do preco da unidade
        v = pg.evaluate(self.JS)
        kg = re.search(r"R\$\s*([\d.]+(?:,\d{1,2})?)\s*/\s*kg", v["kg"], re.I)
        m = kg or re.search(r"R\$\s*([\d.]+,\d{2})", v["preco"])
        if not m:
            raise RuntimeError("preco nao encontrado na pagina")
        preco = f"{float(m.group(1).replace('.', '').replace(',', '.')):.2f}"
        return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": preco, "unidade": "kg" if kg else "un", "disponivel": True}, cep_dado


class Mambo:
    """Mambo (mambo.com.br). O preco e o mesmo em todas as lojas: conferido em 20/11/2026 em 6 produtos e 4 lojas,
    so o estoque muda. Por isso entra como preco unico, com a regiao padrao do site (Sao Paulo), lido em navegador
    (a pagina monta o preco depois de abrir). O robots.txt libera as paginas de produto; os termos de uso so tratam
    de compra e conta. Numa promocao, vale o preco atual ("por"), nao o antigo riscado; nos produtos vendidos por
    peso, vale o preco do quilo ("R$ 12,98/Kg"). Os links vieram do sitemap do site."""
    rede_id = "mambo"
    site = "https://www.mambo.com.br"
    preco_unico = True
    navegador = True
    hosts = ("mambo.com.br", "vtexassets.com", "vteximg.com.br", "vtex.com.br")
    loja = ""
    pg = None
    # o bloco de preco do produto principal: o primeiro ProductPriceContainer depois do titulo (as vitrines de
    # "compre tambem" vem mais abaixo e tem seus proprios blocos)
    JS = """() => { const h = document.querySelector('h1'); if (!h) return null;
                    const cs = [...document.querySelectorAll('[class*=ProductPriceContainer]')].filter(c => h.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING);
                    const c = cs[0]; let p = null;
                    if (c) p = [...c.querySelectorAll('[class]')].find(x => x.className.split(' ').some(k => /-x-price$/.test(k)));
                    let e = h; for (let i = 0; i < 6 && e.parentElement; i++) e = e.parentElement;
                    return {nome: h.innerText.trim(), bloco: c ? c.innerText : '', preco: p ? p.innerText : '', texto: e.innerText.split(/Compre tamb/i)[0]}; }"""

    def ler_pagina(self, url):
        pg = self.pg
        resposta = pg.goto(url, wait_until="domcontentloaded", timeout=60000)
        conferir_bloqueio(resposta, pg)
        if resposta is not None and resposta.status == 404:
            raise RuntimeError("pagina nao existe mais (404)")
        pg.locator("h1").first.wait_for(state="visible", timeout=30000)
        v = None
        for _ in range(15):   # ate ~20 s para o preco do proprio produto aparecer
            v = pg.evaluate(self.JS)
            if v and re.search(r"R\$", v["bloco"]): break
            pg.wait_for_timeout(1300)
        pg.wait_for_timeout(800)
        v = pg.evaluate(self.JS)
        if not v: raise RuntimeError("pagina sem produto")
        nome = v["nome"]
        kg = re.search(r"R\$\s*([\d.]+,\d{2})\s*/\s*kg", v["bloco"], re.I)
        m = re.search(r"R\$\s*([\d.]+,\d{2})", v["preco"])
        if not m and not kg:
            if re.search(r"indispon|avise-me|esgotad", v["texto"], re.I):
                return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": None, "unidade": "", "disponivel": False}
            raise RuntimeError("preco nao encontrado na pagina")
        valor = (kg or m).group(1)
        return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": f"{float(valor.replace('.', '').replace(',', '.')):.2f}", "unidade": "kg" if kg else "un", "disponivel": True}


class Barbosa:
    """Barbosa Supermercados (barbosasupermercados.com.br). A loja da internet vende de uma loja so (Taboao,
    Guarulhos), entao o preco e unico; o campo de CEP do site so mostra a loja fisica mais perto. A pagina de
    produto (endereco com "?produto=") abre o produto numa janela e monta o preco depois de abrir, entao a leitura
    usa o navegador automatico. O robots.txt libera tudo para todos os programas (so fecha para robos de
    inteligencia artificial, que o coletor nao e); os termos de uso nao falam de leitura automatica.
    Preco de clube: alguns produtos tem o selo "Clube Barbosa" e um preco menor so para quem e do clube. Pela regra
    do projeto (so o preco que a pagina mostra para qualquer pessoa), nesses entra o preco cheio, o riscado.
    Nas outras promocoes, que valem para todos, entra o preco atual. Nos produtos vendidos por peso, vale o preco do
    quilo. Sem sitemap, os links foram achados pela busca do site."""
    rede_id = "barbosa"
    site = "https://www.barbosasupermercados.com.br"
    preco_unico = True
    navegador = True
    hosts = ("barbosasupermercados.com.br", "applay.tech")
    loja = ""
    pg = None
    # so o bloco do produto aberto (.image-price): as sugestoes, mais abaixo, tem seus proprios precos e selos
    JS = """() => { const b = document.querySelector('.image-price'); if (!b) return null;
                    const n = b.querySelector('p.name'), pc = b.querySelector('.prices-container');
                    const t = s => (pc && pc.querySelector(s) ? pc.querySelector(s).innerText.trim() : '');
                    return {nome: n ? n.textContent.trim() : '', preco: t('p.price'), antigo: t('p.old-price'),
                            unidade: t('.product-unity'), clube: !!b.querySelector('.clube img[alt*="clube" i]'),
                            texto: b.innerText}; }"""

    def ler_pagina(self, url):
        pg = self.pg
        resposta = pg.goto(url, wait_until="domcontentloaded", timeout=60000)
        conferir_bloqueio(resposta, pg)
        v = None
        for _ in range(20):   # ate ~25 s para a janela do produto abrir com o preco
            if "produto=" not in pg.url:
                raise RuntimeError("pagina nao existe mais (o site mandou para a pagina inicial)")
            v = pg.evaluate(self.JS)
            if v and v["nome"] and re.search(r"R\$", v["preco"]): break
            pg.wait_for_timeout(1300)
        if not v or not v["nome"]:
            # em 20/12/2026 todas as paginas falharam assim no GitHub e abriram normais no computador de teste:
            # o erro leva o titulo e o comeco do texto da pagina, para saber o que o site mostrou
            texto = re.sub(r"\s+", " ", pg.evaluate("() => document.body ? document.body.innerText : ''") or "")
            if re.search(r"captcha|acesso negado|access denied|bloque|verifica.{0,20}(humano|seguran)", texto, re.I):
                raise Bloqueio(f"pagina de bloqueio: {texto[:80]}")
            raise RuntimeError(f"pagina sem produto (titulo: {pg.title()[:40]}; texto: {texto[:60]})")
        nome = v["nome"]
        m = re.search(r"R\$\s*([\d.]+,\d{2})", v["antigo"] if v["clube"] and v["antigo"] else v["preco"])
        if not m:
            if re.search(r"indispon|avise-me|esgotad", v["texto"], re.I):
                return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": None, "unidade": "", "disponivel": False}
            raise RuntimeError("preco nao encontrado na pagina")
        return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": f"{float(m.group(1).replace('.', '').replace(',', '.')):.2f}",
                "unidade": "kg" if v["unidade"].lower() == "kg" else "un", "disponivel": True}


class Oba:
    """Oba Hortifruti (obahortifruti.com.br). O preco muda por regiao de entrega: em 18/12/2026, nos 25 pontos, a
    cebola custava R$ 18,99/kg na Paulista e R$ 15,99/kg em Cidade Tiradentes, e alguns produtos so aparecem em
    algumas regioes. Para cada CEP, o coletor abre a janela "Adicionar localizacao" da propria pagina, digita o CEP,
    escolhe "Receber em casa" e "Entrega agendada" e continua. Em alguns CEPs o site avisa que ainda nao entrega
    ali (em 18/12/2026: Capao Redondo, Grajau, Jardim Angela, Itaquera e Perus); o CEP fica registrado como
    "sem_entrega", sem preco. O site nao tem robots.txt (nada proibido) nem termos de uso. Numa promocao vale o preco
    atual, nao o antigo riscado; nos produtos vendidos por peso, o preco do quilo ("R$ 15,99/kg"). Os links vieram
    da busca do proprio site. O Oba vende pouco fora de frutas, verduras, carnes e frios: 53 dos 100 produtos."""
    rede_id = "oba"
    site = "https://www.obahortifruti.com.br"
    hosts = ("obahortifruti.com.br",)
    pausa = (3.0, 5.0)
    loja = ""
    # o bloco do produto: sobe a partir do titulo ate o primeiro bloco que tem preco ou o aviso de indisponivel
    JS = """() => { const h = document.querySelector('h1'); if (!h) return null;
      let c = h; while (c && !c.querySelector('[data-fixed-price],[data-price-per-measurement],[data-discount-price]') && !/Indispon/.test(c.innerText)) c = c.parentElement;
      if (!c) return {nome: h.innerText.trim(), kg: '', promo: '', fixo: '', texto: ''};
      const kg = c.querySelector('[data-price-per-measurement]'), cheio = kg && kg.querySelector('[data-full-price]');
      const t = e => (e ? e.textContent.trim() : '');
      return {nome: h.innerText.trim(), kg: kg ? t(kg).replace(t(cheio), '') : '', promo: t(c.querySelector('[data-discount-price]')),
              fixo: t(c.querySelector('[data-fixed-price]')), texto: c.innerText}; }"""

    def escolher_cep(self, pg, cep):
        pg.wait_for_timeout(2500)   # o botao do topo so responde depois que a pagina termina de montar
        pg.locator("header button:has-text('localiza'), header button:has-text('Bairro')").first.click(timeout=20000)
        campo = pg.locator("input[placeholder='99999-999']")
        try:
            campo.wait_for(state="visible", timeout=8000)
        except Exception:
            # ja havia um CEP: a janela abre no "Como deseja receber"; o lapis ao lado do CEP volta ao campo
            pg.locator("text=/^\\d{5}-\\d{3}$/ >> visible=true").last.click()
            campo.wait_for(state="visible", timeout=10000)
        campo.fill("")
        campo.type(re.sub(r"\D", "", cep), delay=100)
        pg.locator("button[data-submit-btn]").click()
        pg.locator("text=Como deseja receber sua compra?").wait_for(state="visible", timeout=20000)
        pg.wait_for_timeout(1000)
        if pg.locator("text=/ainda n.o conseguimos entregar/i").count():
            raise SemEntrega("o site avisa que ainda nao entrega neste CEP")
        pg.locator("text=Receber em casa >> visible=true").first.click()
        pg.locator("text=Entrega agendada >> visible=true").first.click()
        pg.wait_for_timeout(800)
        pg.locator("button:has-text('Continuar') >> visible=true").first.click()
        pg.wait_for_function("c => document.querySelector('header') && document.querySelector('header').innerText.includes(c)", arg=cep, timeout=20000)
        pg.wait_for_timeout(2500)

    def ler_produto(self, pg, cep, cep_dado):
        pg.locator("h1").first.wait_for(state="visible", timeout=30000)
        if not cep_dado:
            url = pg.url
            self.escolher_cep(pg, cep)
            cep_dado = True
            pg.goto(url, wait_until="domcontentloaded", timeout=60000)
            pg.locator("h1").first.wait_for(state="visible", timeout=30000)
        # o preco chega depois do titulo
        try:
            pg.wait_for_function(self.JS.replace("() =>", "() => { const v = (") + ")(); return v && (v.kg || v.promo || v.fixo || /Indispon/.test(v.texto)); }", timeout=20000)
        except Exception:
            pass
        v = pg.evaluate(self.JS)
        if not v: raise RuntimeError("pagina sem produto (pode nao existir mais)")
        nome = v["nome"]
        if re.search(r"Indispon", v["texto"]) and not (v["kg"] or v["promo"] or v["fixo"]):
            return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": None, "unidade": "", "disponivel": False}, cep_dado
        kg = re.search(r"R\$\s*([\d.]+,\d{2})\s*/\s*kg", v["kg"], re.I)
        m = kg or re.search(r"R\$\s*([\d.]+,\d{2})", v["promo"] or v["fixo"])
        if not m: raise RuntimeError("preco nao encontrado na pagina")
        preco = f"{float(m.group(1).replace('.', '').replace(',', '.')):.2f}"
        return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": preco, "unidade": "kg" if kg else "un", "disponivel": True}, cep_dado


class Hortifruti:
    """Hortifruti Natural da Terra: um grupo com dois sites iguais, naturaldaterra.com.br e hortifruti.com.br (mesmas
    paginas de produto, so muda o endereco). O preco muda conforme a regiao de entrega e o site: em 23/12/2026 o creme
    de leite Piracanjuba custava R$ 3,99 no Natural da Terra e R$ 5,49 no Hortifruti. Os dados padronizados da pagina
    (schema.org) trazem sempre o preco padrao, entao o coletor le o preco que a pagina mostra depois do CEP.
    Para cada CEP, o coletor abre a janela de localizacao do Natural da Terra e digita o CEP, como uma pessoa faria:
    - o site aceita: o ponto e lido no Natural da Terra (em 23/12/2026: Planalto Paulista, Santo Amaro, Capao Redondo);
    - o site diz que a regiao e atendida por outra loja do grupo: o coletor abre a mesma pagina no Hortifruti e digita o
      CEP de novo la (15 pontos);
    - o site diz que nao atende: o CEP fica "sem_entrega" (centro e zona norte, 7 pontos).
    O robots.txt dos dois sites libera as paginas de produto e proibe enderecos com "?" e a busca; nenhum dos dois tem
    termos de uso. Produtos vendidos por peso mostram o preco do quilo ("R$ 69,9/Kg"), e e esse que vale. Os links
    vieram da lista publica de produtos (sitemap) do Natural da Terra e foram conferidos pelo nome da pagina."""
    rede_id = "hortifruti"
    site = "https://www.naturaldaterra.com.br"
    hosts = ("naturaldaterra.com.br", "hortifruti.com.br", "vtexassets.com", "vtex.com")
    pausa = (4.0, 7.0)
    por_loja = True   # varios CEPs caem na mesma regiao do site: cada regiao e lida uma vez por noite
    loja = ""
    host = "www.naturaldaterra.com.br"
    cep_feito = None
    JS = """() => { const h = document.querySelector('h1'); if (!h) return null;
      const c = [...document.querySelectorAll('[class*=PdpProductPrice_priceContainer]')].find(x => h.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING);
      const p = c && c.querySelector('[class*=PdpProductPrice_price__]');
      // produto que a loja da regiao nao vende: sem bloco de preco e com o botao de compra desligado ("Not Available")
      const fora = !c && [...document.querySelectorAll('button[data-testid=addItem]')].some(b => b.disabled && /not available|indispon/i.test(b.innerText));
      return {nome: h.innerText.trim(), bloco: c ? c.innerText : '', preco: p ? p.innerText : '', indisp: !!(c && c.querySelector('[class*=unavailablePrice]')) || fora}; }"""

    def endereco(self, url, cep_dado):
        # antes do CEP, sempre o Natural da Terra (e la que o CEP e digitado); depois, o site que atende o CEP
        if not cep_dado: return url
        return url.replace("www.naturaldaterra.com.br", self.host, 1)

    def digitar_cep(self, pg, cep):
        pg.wait_for_timeout(2500)   # a janela de localizacao so responde depois que a pagina termina de montar
        campo = pg.locator("input[placeholder*='CEP']").first
        try:
            campo.wait_for(state="visible", timeout=6000)   # na primeira visita a janela abre sozinha
        except Exception:
            # o topo tem dois botoes de localizacao (o do celular fica escondido): vale o que aparece
            pg.locator("button[class*=RegionButton] >> visible=true").first.click(timeout=20000)
            campo.wait_for(state="visible", timeout=10000)
        campo.fill("")
        campo.type(re.sub(r"\D", "", cep), delay=100)
        pg.get_by_role("button", name=re.compile("Confirmar", re.I)).first.click()
        pg.wait_for_timeout(4000)
        return semacento(pg.locator("body").inner_text())

    def escolher_cep(self, pg, cep, url):
        self.host, self.loja = "www.naturaldaterra.com.br", ""
        texto = self.digitar_cep(pg, cep)
        if "nao atendemos" in texto:
            raise SemEntrega("o site avisa que nao atende este CEP")
        if "loja ideal" in texto:
            # a regiao e do Hortifruti: abre a mesma pagina la (sem o "?cep=" do botao, que o robots.txt nao libera)
            self.host = "www.hortifruti.com.br"
            pg.goto(url.replace("www.naturaldaterra.com.br", self.host, 1), wait_until="domcontentloaded", timeout=60000)
            pg.locator("h1").first.wait_for(state="visible", timeout=30000)
            texto = self.digitar_cep(pg, cep)
            if "nao atendemos" in texto:
                raise SemEntrega("o Hortifruti avisa que nao atende este CEP")
        # a loja que atende o CEP: o site guarda no navegador a "regiao" escolhida (cookie vtex_segment). CEPs com a
        # mesma regiao recebem os mesmos precos (23/12/2026: Pinheiros e Cidade Tiradentes, mesma regiao do
        # Hortifruti), entao cada regiao e lida uma vez por noite e o preco e repetido nos outros pontos dela
        regiao = ""
        for c in pg.context.cookies():
            if c["name"] == "vtex_segment" and self.host.split("www.")[1] in c["domain"]:
                try:
                    v = c["value"].split(".")[1] if c["value"].count(".") == 2 else c["value"]
                    regiao = (json.loads(base64.urlsafe_b64decode(v + "=" * (-len(v) % 4))).get("regionId") or "")[3:9]
                except Exception: pass
        self.loja = ("Hortifruti" if "hortifruti" in self.host else "Natural da Terra") + (f" regiao {regiao}" if regiao else "")

    def ler_produto(self, pg, cep, cep_dado):
        pg.locator("h1").first.wait_for(state="visible", timeout=30000)
        if not cep_dado and self.cep_feito == (cep, id(pg)):
            cep_dado = True   # o CEP ja foi aceito neste navegador; so a leitura da pagina anterior falhou
            if self.host not in pg.url:
                pg.goto(self.endereco(pg.url, True), wait_until="domcontentloaded", timeout=60000)
                pg.locator("h1").first.wait_for(state="visible", timeout=30000)
        if not cep_dado:
            url = pg.url
            self.escolher_cep(pg, cep, url)
            self.cep_feito, cep_dado = (cep, id(pg)), True
            pg.goto(url.replace("www.naturaldaterra.com.br", self.host, 1), wait_until="domcontentloaded", timeout=60000)
            pg.locator("h1").first.wait_for(state="visible", timeout=30000)
        # o preco da regiao chega depois do titulo
        try:
            pg.wait_for_function("() => { const v = (" + self.JS + ")(); return v && (/R\\$/.test(v.preco) || v.indisp); }", timeout=25000)
        except Exception:
            pass
        v = pg.evaluate(self.JS)
        if not v: raise RuntimeError("pagina sem produto (pode nao existir mais)")
        nome = v["nome"]
        kg = re.search(r"R\$\s*([\d.]+(?:,\d{1,2})?)\s*/\s*kg", v["bloco"], re.I)
        m = kg or re.search(r"R\$\s*([\d.]+(?:,\d{1,2})?)", v["preco"])
        if not m:
            if v["indisp"]:
                return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": None, "unidade": "", "disponivel": False}, cep_dado
            raise RuntimeError("preco nao encontrado na pagina")
        preco = f"{float(m.group(1).replace('.', '').replace(',', '.')):.2f}"
        return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": preco, "unidade": "kg" if kg else "un", "disponivel": True}, cep_dado


class Giga:
    """Giga Atacado (giga.com.vc), atacarejo do grupo Cencosud. O preco muda conforme a regiao de entrega: em
    23/12/2026 a manteiga Aviacao 200 g custava R$ 13,90 em Jacana e R$ 14,79 em Raposo Tavares. Para cada CEP, o
    coletor abre a janela "Como deseja receber suas compras?" da pagina, escolhe "Entrega em casa", digita o CEP e
    clica em "Verificar", como uma pessoa faria. "Ainda nao estamos atendendo sua regiao" = sem entrega (em 23/12/2026,
    14 dos 25 pontos). O site guarda a regiao escolhida no navegador (cookie vtex_segment): CEPs com a mesma regiao
    recebem o mesmo preco, entao cada regiao e lida uma vez por noite (4 regioes em 23/12/2026). O robots.txt libera as
    paginas de produto e proibe a busca; as paginas de termos do site estao vazias. Vale o preco de uma unidade (o
    preco "a partir da 2a un." fica de fora); nos produtos vendidos por peso, o preco do quilo ("R$ 9,98/kg").
    "Disponivel em breve" = indisponivel na regiao. Os links vieram do sitemap do site, conferidos pelo nome."""
    rede_id = "giga"
    site = "https://www.giga.com.vc"
    hosts = ("giga.com.vc", "vtexassets.com", "io.vtex.com.br")
    pausa = (4.0, 7.0)
    por_loja = True   # varios CEPs caem na mesma regiao do site: cada regiao e lida uma vez por noite
    loja = ""
    cep_feito = None
    FORA = r"n[aã]o est[aá] dispon[ií]vel|Dispon[ií]vel em breve"
    # o bloco do produto principal: o primeiro ancestral do titulo que tem o preco ou o aviso de indisponivel
    # (as vitrines de "compre tambem", mais abaixo, tem os seus proprios precos)
    JS = """() => { const h = document.querySelector('h1'); if (!h) return null;
      const fora = /n[aã]o est[aá] dispon[ií]vel|Dispon[ií]vel em breve/i;
      let e = h, b = null;
      for (let i = 0; i < 10 && e.parentElement; i++) { e = e.parentElement;
        if (e.querySelector('[class*=priceContainer]') || fora.test(e.innerText)) { b = e; break; } }
      const c = b && b.querySelector('[class*=priceContainer]');
      const v = c && c.querySelector('[class*=sellingPrice]');
      return {nome: h.innerText.trim(), bloco: c ? c.innerText : '', venda: v ? v.innerText : '', indisp: !!b && !c && fora.test(b.innerText)}; }"""

    def regiao(self, pg):
        for c in pg.context.cookies():
            if c["name"] == "vtex_segment" and "giga" in c["domain"]:
                try:
                    v = c["value"]
                    r = json.loads(base64.urlsafe_b64decode(v + "=" * (-len(v) % 4))).get("regionId") or ""
                    return base64.b64decode(r + "=" * (-len(r) % 4)).decode().split("#")[-1]   # "SW#gigavc901" -> gigavc901
                except Exception:
                    return ""
        return ""

    def escolher_cep(self, pg, cep):
        pg.get_by_text("Como deseja receber").first.click(timeout=20000)
        pg.get_by_text("Entrega em casa").first.click(timeout=10000)
        campo = pg.locator("input[placeholder='Digite seu CEP']")
        campo.wait_for(state="visible", timeout=10000)
        campo.fill("")
        campo.type(re.sub(r"\D", "", cep), delay=80)
        pg.get_by_role("button", name="Verificar").click()
        pg.wait_for_timeout(5000)
        if re.search(r"ainda nao estamos\s+atendendo", semacento(pg.locator("body").inner_text())):
            raise SemEntrega("o site avisa que ainda nao atende esta regiao")
        r = self.regiao(pg)
        if not r:
            raise RuntimeError("o site nao aceitou o CEP (regiao nao escolhida)")
        self.loja = f"Giga regiao {r}"

    def ler_produto(self, pg, cep, cep_dado):
        pg.locator("h1").first.wait_for(state="visible", timeout=30000)
        if not cep_dado and self.cep_feito == (cep, id(pg)):
            cep_dado = True   # o CEP ja foi aceito neste navegador; so a leitura da pagina anterior falhou
        if not cep_dado:
            url = pg.url
            pg.wait_for_timeout(2000)   # a janela de entrega so responde depois que a pagina termina de montar
            self.escolher_cep(pg, cep)
            self.cep_feito, cep_dado = (cep, id(pg)), True
            pg.goto(url, wait_until="domcontentloaded", timeout=60000)
            pg.locator("h1").first.wait_for(state="visible", timeout=30000)
        try:   # o preco da regiao chega depois do titulo
            pg.wait_for_function("() => { const v = (" + self.JS + ")(); return v && (/R\\$/.test(v.bloco) || v.indisp); }", timeout=25000)
        except Exception:
            pass
        v = pg.evaluate(self.JS)
        if not v: raise RuntimeError("pagina sem produto (pode nao existir mais)")
        nome = v["nome"]
        kg = re.search(r"R\$\s*([\d.]+,\d{2})\s*/\s*kg", v["bloco"], re.I)
        m = kg or re.search(r"R\$\s*([\d.]+,\d{2})", v["venda"] or v["bloco"])
        if not m:
            if v["indisp"]:
                return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": None, "unidade": "", "disponivel": False}, cep_dado
            raise RuntimeError("preco nao encontrado na pagina")
        preco = f"{float(m.group(1).replace('.', '').replace(',', '.')):.2f}"
        return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": preco, "unidade": "kg" if kg else "un", "disponivel": True}, cep_dado


class Andorinha:
    """Andorinha Hiper Center (andorinhaonline.com.br), hipermercado com uma loja so, no Mandaqui (zona norte), que
    entrega ate uns 10 km. Como a loja e uma so, o preco e unico. A loja da internet e da plataforma osuper: a pagina
    de produto ja chega com o nome e o preco. O servidor de arquivos da plataforma (fotos e programas da pagina) recusa
    o navegador automatico; o coletor nao pede nada a ele (so a propria pagina) e nao contorna essa recusa.
    O robots.txt libera as paginas de produto e proibe a busca, as lojas e enderecos com "?"; os termos de uso nao
    tratam de programas automaticos. Numa promocao vale o preco atual (o primeiro), nao o antigo riscado; preco so
    para quem tem o cartao da loja fica de fora; nos produtos vendidos por peso, o preco do quilo ("R$ 16,99 kg").
    "Sem estoque" = indisponivel. Os links vieram do sitemap do site, conferidos pelo nome."""
    rede_id = "andorinha"
    site = "https://andorinhaonline.com.br"
    preco_unico = True
    navegador = True
    hosts = ("andorinhaonline.com.br",)
    pausa = (4.0, 7.0)
    loja = "loja do Mandaqui (preco unico do site)"
    pg = None
    # Semar (24/12/2026): as etiquetas antes do titulo ("Clube", "Oferta")
    preco_cheio_no_clube = False   # com a etiqueta "Clube" o preco do bloco e so para quem e do clube (ver preco_sem_clube)
    kg_pelo_estoque = False        # "400,35 kg em estoque" = vendido por quilo, mesmo sem "kg" ao lado do preco
    # o bloco do produto: o primeiro ancestral do titulo que tem um preco ou o aviso de sem estoque
    JS = """() => { const h = document.querySelector('h1'); if (!h) return null;
      let e = h, b = null;
      for (let i = 0; i < 8 && e.parentElement; i++) { e = e.parentElement;
        if (/R\\$|sem estoque|indispon/i.test(e.innerText)) { b = e; break; } }
      const filhos = b ? [...b.querySelectorAll('*')] : [];
      const etiquetas = filhos.filter(x => !x.children.length && (x.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING))
        .map(x => (x.textContent || '').trim()).filter(t => t && t.length < 25);
      return {nome: h.innerText.trim(), bloco: b ? b.innerText.replace(/\\s+/g, ' ') : '', etiquetas}; }"""

    def ler_pagina(self, url):
        pg = self.pg
        resposta = pg.goto(url, wait_until="domcontentloaded", timeout=60000)
        conferir_bloqueio(resposta, pg)
        if resposta is not None and resposta.status == 404:
            raise RuntimeError("pagina nao existe mais (404)")
        try:
            pg.locator("h1").first.wait_for(state="visible", timeout=30000)
        except Exception:
            if re.search(r"nao encontramos", semacento(pg.locator("body").inner_text())):
                raise RuntimeError("pagina nao existe mais (o site diz que nao encontrou)")
            raise
        v = pg.evaluate(self.JS)
        if not v or not v["nome"]: raise RuntimeError("pagina sem produto")
        nome, bloco = v["nome"], v["bloco"]
        if re.search(r"sem estoque|indispon[ií]vel|avise-me", bloco, re.I):
            return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": None, "unidade": "", "disponivel": False}
        valor = None
        for m in re.finditer(r"(De\s*)?R\$\s*([\d.]+,\d{2})", bloco):
            perto = bloco[max(0, m.start() - 25):m.end() + 30]
            # preco so para quem tem o cartao ou e do clube da loja (cuidado: "Descartaveis!" tambem tem "cart")
            if m.group(1) or re.search(r"\bcart[aã]o\b|\bclube\b", perto, re.I): continue
            valor = m.group(2); break
        if not valor: raise RuntimeError("preco nao encontrado na pagina")
        if self.preco_cheio_no_clube and "Clube" in v.get("etiquetas", []):
            valor = self.preco_sem_clube(url, pg.content())
        kg = re.search(r"R\$\s*[\d.]+,\d{2}\s*/?\s*kg\b", bloco, re.I) or (self.kg_pelo_estoque and re.search(r"\d\s*kg em estoque", bloco, re.I))
        return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": f"{float(valor.replace('.', '').replace(',', '.')):.2f}", "unidade": "kg" if kg else "un", "disponivel": True}

    @staticmethod
    def preco_sem_clube(url, pagina):
        """Preco para quem nao e do clube, nos dados que a propria pagina do produto traz (o bloco "pricing" da loja):
        o preco promocional quando ha promocao para todos, senao o preco normal. O preco do clube fica num bloco a parte
        ("productPromotion", ligado a promocao do clube). Ex. (24/12/2026): leite Hercules, R$ 4,79 no clube e R$ 5,19
        para os outros; Ancho Friboi, R$ 53,90 no clube e R$ 59,90 (promocao para todos, antes R$ 62,99)."""
        pid = re.search(r"/produtos/(\d+)", url).group(1)
        achados = sorted(re.findall(r'"StorefrontProductPricing:(%s\d+)":(\{[^{}]*\})' % pid, pagina), key=lambda a: len(a[0]))
        if not achados: raise RuntimeError("produto do clube sem o preco para quem nao e do clube")
        d = json.loads(achados[0][1])
        preco = d.get("promotionalPrice") if d.get("promotion") and d.get("promotionalPrice") else d.get("price")
        if not preco: raise RuntimeError("produto do clube sem o preco para quem nao e do clube")
        return f"{float(preco):.2f}".replace(".", ",")


class Semar(Andorinha):
    """Semar (semarentrega.com.br), rede da zona leste e do interior. A loja da internet e da mesma plataforma da
    Andorinha (osuper) e usa o mesmo leitor. O site abre na loja 04, Sao Miguel Paulista (zona leste), e mostra o preco
    dela; a troca de loja depende de programas que o servidor de arquivos da plataforma recusa ao navegador automatico
    (o coletor nao contorna), entao o preco e o da loja de Sao Miguel, um so para a cidade. O robots.txt (feito pela
    Cloudflare) libera /produtos/. Diferencas da Andorinha: produto com a etiqueta "Clube" tem desconto so para quem e
    do Clube Semar ("descontos exclusivos", diz a pagina de duvidas), e nele entra o preco para quem nao e do clube
    (preco_sem_clube; no navegador automatico a pagina nao mostra o preco riscado); alguns produtos por peso mostram o
    preco sem "kg" ao lado, mas o estoque em kg ("400,35 kg em estoque"), e nesses vale o preco do quilo. Teste no GitHub em 24/12/2026: 193 de 193 paginas,
    sem bloqueio, 20 min. Na coleta desde 25/12/2026 (escolha do Theo)."""
    rede_id = "semar"
    site = "https://www.semarentrega.com.br"
    hosts = ("semarentrega.com.br",)
    loja = "loja de Sao Miguel (preco unico do site)"
    preco_cheio_no_clube = True
    kg_pelo_estoque = True

def ler_schema(url, marca_de_produto):
    """Le uma pagina de produto sem navegador e pega nome, preco e estoque nos dados padronizados (schema.org)."""
    req = urllib.request.Request(urllib.parse.quote(url, safe=":/%"), headers={"User-Agent": "Mozilla/5.0 (preco-do-dia-a-dia)"})
    with urllib.request.urlopen(req, timeout=60) as r:
        if r.status in (403, 429): raise Bloqueio(f"a rede respondeu {r.status}")
        final, corpo = r.geturl(), r.read()
    if corpo[:2] == b"\x1f\x8b":   # alguns sites mandam a pagina comprimida mesmo sem pedir
        corpo = gzip.decompress(corpo)
    h = corpo.decode("utf-8", "replace")
    if re.search(r"<title>\s*(captcha|just a moment|attention required)", h, re.I) or "Unauthorized Request Blocked" in h:
        raise Bloqueio("pagina de bloqueio")
    if marca_de_produto not in urllib.parse.urlparse(final).path:
        raise RuntimeError("pagina nao existe mais (o site mandou para outra pagina)")
    dados = None
    for bloco in re.findall(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', h, re.S):
        try: d = json.loads(bloco)
        except ValueError: continue
        if isinstance(d, dict) and d.get("@type") == "Product": dados = d
    if not dados:
        raise RuntimeError("pagina sem dados de produto")
    nome = html.unescape(dados.get("name", "")).strip()
    oferta = dados.get("offers") or {}
    if isinstance(oferta.get("offers"), list) and oferta["offers"]:   # AggregateOffer: vale a primeira oferta
        oferta = oferta["offers"][0]
    preco = oferta.get("price")
    estoque = str(oferta.get("availability") or dados.get("availability") or "")
    if "InStock" not in estoque or not preco:
        return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": None, "unidade": "", "disponivel": False}
    return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": f"{float(preco):.2f}", "unidade": "un", "disponivel": True}


class PaoDeAcucar:
    """Pao de Acucar. O preco e unico: a pagina de produto mostra o preco sem pedir CEP. O site so abre em
    navegador (pedidos sem navegador recebem uma pagina de verificacao), entao a leitura usa o navegador automatico,
    como no Tenda e no Atacadao. Sem sitemap e com a busca bloqueada pelo robots.txt, os links foram achados
    percorrendo as paginas de categoria."""
    rede_id = "pao-de-acucar"
    # 21/12/2026: bloqueou depois de ~100 paginas (de ~190, as duas cestas); volta em 23/12 com pausa maior
    pausa = (6.0, 10.0)
    site = "https://www.paodeacucar.com"
    preco_unico = True
    navegador = True
    sem_filtro = True   # ver coletar_unico: o site recusa o navegador com pedidos interceptados
    hosts = ("paodeacucar.com", "gpa.digital")
    loja = ""
    pg = None

    def ler_pagina(self, url):
        pg = self.pg
        resposta = pg.goto(url, wait_until="domcontentloaded", timeout=60000)
        conferir_bloqueio(resposta, pg)
        if (resposta is not None and resposta.status == 404) or "nao encontrad" in semacento(pg.title()):
            raise RuntimeError("pagina nao existe mais (404)")
        pg.locator("h1").first.wait_for(state="visible", timeout=25000)
        nome = pg.locator("h1").first.inner_text().strip()
        # o bloco do preco vai do titulo ao botao Comprar. Depois vem a vitrine "Veja tambem", com os precos de
        # outros produtos: ela fica de fora. Em 18/11/2026, com a pagina ainda montando, o coletor chegou a ler o
        # preco do primeiro produto da vitrine (um condicionador de R$ 19,99 saiu como R$ 79,90).
        js = """() => { const h = document.querySelector('h1'); if (!h) return '';
                        const t = document.body.innerText, i = t.indexOf(h.innerText.trim());
                        if (i < 0) return '';
                        return t.slice(i).split(/\\bComprar\\b|Calcular o frete|Veja tamb[eé]m/i)[0]; }"""
        bloco = lambda s: re.search(r"R\$\s*[\d.]+,\d{2}|indispon|avise-me|esgotad", s, re.I)
        texto = ""
        for _ in range(12):   # ate ~15 s para o preco do proprio produto aparecer
            texto = pg.evaluate(js)
            if bloco(texto): break
            pg.wait_for_timeout(1200)
        # o bloco do preco pode mostrar um valor de passagem enquanto a pagina termina de montar:
        # le de novo ate duas leituras seguidas darem o mesmo texto
        for _ in range(4):
            pg.wait_for_timeout(1200)
            de_novo = pg.evaluate(js)
            if de_novo == texto: break
            texto = de_novo
        # o bloco do preco vai do titulo ao botao Comprar; o cupom e o frete ficam depois
        variavel = bool(re.search(r"peso vari[aá]vel", pg.evaluate("() => document.body.innerText.split(/Veja tamb[eé]m/i)[0]"), re.I))
        texto = texto + ("\npeso variavel" if variavel else "")
        # produto de peso variavel (frutas, verduras, carnes): vale o preco do quilo, que a pagina mostra como
        # "Preco por 1kg - R$ X". Nos outros, essa linha e so a conta da pagina e fica de fora.
        por_kg = re.search(r"Pre[cç]o por 1\s*kg\s*-\s*R\$\s*([\d.]+,\d{2})", texto, re.I)
        if por_kg and re.search(r"peso vari[aá]vel|/\s*kg", texto, re.I):
            preco = float(por_kg.group(1).replace(".", "").replace(",", "."))
            return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": f"{preco:.2f}", "unidade": "kg", "disponivel": True}
        texto = re.sub(r"Pre[cç]o por [^\n]*", "", texto)
        m = re.search(r"R\$\s*([\d.]+,\d{2})\s*(/\s*kg)?", texto, re.I)
        peso = re.search(r"(\d+(?:,\d+)?)\s*(kg|g)\b", nome, re.I)
        if m and not m.group(2) and peso and re.search(r"peso vari[aá]vel", texto, re.I):
            # em promocao a pagina nao mostra "Preco por 1kg"; a conta e a mesma que ela faz: preco / peso do nome
            kg = float(peso.group(1).replace(",", ".")) / (1000 if peso.group(2).lower() == "g" else 1)
            preco = float(m.group(1).replace(".", "").replace(",", ".")) / kg
            return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": f"{preco:.2f}", "unidade": "kg", "disponivel": True}
        if not m:
            if re.search(r"indispon|avise-me|esgotad", texto, re.I):
                return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": None, "unidade": "", "disponivel": False}
            raise RuntimeError("preco nao encontrado na pagina")
        # o primeiro valor e o preco atual; numa promocao o segundo e o preco antigo, riscado.
        # "-50% na 2a unidade" nao conta: o preco de uma unidade e o primeiro.
        preco = float(m.group(1).replace(".", "").replace(",", "."))
        return {"nome": nome, "tamanho": tamanho_do_nome(nome), "preco": f"{preco:.2f}", "unidade": "kg" if m.group(2) else "un", "disponivel": True}


def terminou_bem(e):
    """A leitura do dia conta como feita (a coleta de reserva nao le de novo): ok, sem entrega, ou parcial com 95% ou
    mais dos produtos lidos. Antes de 20/12/2026 o parcial era lido de novo em toda reserva: o arroz do Nagumo saiu
    do site e as 21 lojas foram relidas inteiras 3 vezes no dia, por um produto que nao ia voltar."""
    if e["resultado"] in ("ok", "sem_entrega"):
        return True
    try:
        return e["resultado"] == "parcial" and int(e["produtos_lidos"]) >= 0.95 * int(e["produtos_tentados"])
    except (KeyError, ValueError):
        return False


def bloqueou_hoje(rede_id, hoje, arq_exec):
    """A rede ja bloqueou hoje (em qualquer CEP): a coleta de reserva nao volta nela no mesmo dia. Em 21/12/2026 a
    reserva da manha voltou ao Pao de Acucar depois do 403 da noite e levou outro 403."""
    return any(e["rede_id"] == rede_id and e["data"] == hoje and e["resultado"] == "bloqueado"
               for e in ler(arq_exec) + ler(os.path.join(RAIZ, "data", "execucoes.csv")))


def coletar_unico(rede, links, hoje, limite, arq_precos, arq_exec, pw=None, refazer=False):
    """Redes de preco unico: uma leitura por noite, sem CEP (cep_id vazio), sem navegador."""
    ja = not refazer and any(e["rede_id"] == rede.rede_id and e["data"] == hoje and terminou_bem(e) for e in ler(arq_exec) + ler(os.path.join(RAIZ, "data", "execucoes.csv")))
    if ja:
        print(f"[{rede.rede_id}] ja lido hoje, pulando", flush=True); return
    if not refazer and bloqueou_hoje(rede.rede_id, hoje, arq_exec):
        print(f"[{rede.rede_id}] bloqueou hoje, nao volta antes de amanha", flush=True); return
    rp = ler_robots(rede, hoje, arq_exec)
    if rp is None: return
    paginas = [l for l in links if rp.can_fetch("*", l["url"])]
    if limite: paginas = paginas[:limite]
    linhas, erros, sem_preco, inicio, resultado = [], [], 0, time.time(), ""
    navegador = None
    if getattr(rede, "navegador", False):
        opcoes = {}
        if os.environ.get("COLETOR_NAVEGADOR"): opcoes["executable_path"] = os.environ["COLETOR_NAVEGADOR"]
        if os.environ.get("COLETOR_PROXY"): opcoes["proxy"] = {"server": os.environ["COLETOR_PROXY"]}
        if getattr(rede, "sem_filtro", False):
            # a verificacao de seguranca do site recusa o navegador quando o coletor intercepta os pedidos
            # (o filtro de imagens). Aqui as imagens sao desligadas no proprio navegador, sem interceptar nada.
            opcoes["args"] = ["--blink-settings=imagesEnabled=false"]
        navegador = pw.chromium.launch(**opcoes)
        rede.pg = navegador.new_context(locale="pt-BR", viewport={"width": 1280, "height": 900}).new_page()
        hosts = rede.hosts
        if not getattr(rede, "sem_filtro", False):
            rede.pg.route("**/*", lambda rota: rota.abort() if rota.request.resource_type in ("image", "media", "font") or not any(h in rota.request.url.split("/")[2] for h in hosts) else rota.continue_())
    try:
        for link in paginas:
            for tentativa in (1, 2):
                try:
                    p = rede.ler_pagina(link["url"])
                    linhas.append({"data": hoje, "rede_id": rede.rede_id, "produto_id": link["produto_id"], "cep_id": "",
                                   "preco_reais": p["preco"] or "", "unidade_de_venda": p["unidade"], "disponivel": "sim" if p["disponivel"] else "nao",
                                   "nome_na_pagina": p["nome"], "tamanho_na_pagina": p["tamanho"], "lido_em": agora().strftime("%Y-%m-%dT%H:%M:%S%z")})
                    sem_preco += 0 if p["disponivel"] else 1
                    break
                except Bloqueio:
                    raise
                except Exception as e:
                    if tentativa == 2: erros.append(f"{link['produto_id']}: {str(e).splitlines()[0][:150]}")
                    else: time.sleep(5)
            if not linhas and len(erros) >= 5:
                # 5 paginas seguidas sem nada lido: o problema e o site, nao a pagina. Para ali e nao insiste
                # (em 20/12/2026 o Barbosa falhou nas 110 paginas, cada uma tentada 2 vezes)
                erros.insert(0, "as 5 primeiras paginas falharam; a rede parou")
                break
            time.sleep(random.uniform(*getattr(rede, "pausa", PAUSA)))
        resultado = "ok" if len(linhas) == len(paginas) else "parcial" if linhas else "falha"
    except Bloqueio as e:
        resultado, erros = "bloqueado", [str(e)] + erros
    finally:
        if navegador: navegador.close()
    acrescentar(arq_precos, COLUNAS, linhas)
    nota = "; ".join(erros[:6]) + (f"; e mais {len(erros) - 6}" if len(erros) > 6 else "")
    acrescentar(arq_exec, COLUNAS_EXEC, [{"data": hoje, "rede_id": rede.rede_id, "cep_id": "", "produtos_tentados": len(paginas), "produtos_lidos": len(linhas), "resultado": resultado, "erro": limpar(nota), "loja": rede.loja or "preco unico do site"}])
    print(f"[{rede.rede_id}] {resultado}: {len(linhas)}/{len(paginas)} lidos, {sem_preco} sem estoque, {time.time() - inicio:.0f} s" + (f" | {nota}" if nota else ""), flush=True)


# Parte das lojas dos distritos (17/12/2026): lojas que o mapa das lojas (coletor/mapa_lojas.py) achou para algum
# distrito e que nenhum dos 25 pontos le. Entram na parte da propria rede (--com-distritos), depois dos pontos.
# O Atacadao fica de fora ate o mapa dele ficar pronto (e ate o Theo decidir).
REDES_DISTRITOS = ("hirota", "nagumo", "tenda")
# Plano 1 (escolhido pelo Theo em 17/12/2026): o Nagumo e lento (pausa longa para nao ser bloqueado), entao cada loja
# dele e lida a cada REVEZAR noites. O site usa a leitura mais nova de ate DIAS_ATRAS dias (tools/montar_site.py).
REVEZAR = {"nagumo": 4}   # 20/12/2026: de 2 para 3 noites (a parte levou 4 h 30 com 2); 22/12/2026: de 3 para 4 (429 na 10a loja, com 190 paginas por loja)
# Tenda: o preco muda por regiao, e cada regiao tem varios pontos. A regiao e lida inteira num ponto; nos outros, o
# coletor confere estes produtos (os que mais separam as regioes) e, se forem iguais, repete os precos.
MARCADORES_TENDA = 5


def grupos_dos_distritos():
    """rede -> {loja nova (no Tenda, os precos da regiao nova): [linhas de distritos_lojas.csv]}. Tambem usado pelo
    site (tools/montar_site.py), para saber de que leitura vem o preco de cada distrito."""
    grupos = {}
    for l in ler(os.path.join(RAIZ, "data", "distritos_lojas.csv")):
        if l["rede_id"] not in REDES_DISTRITOS or l["igual_ao_ponto"]: continue
        if l["rede_id"] == "tenda":
            # regiao que nao bate com nenhuma regiao dos pontos: o erro guarda os precos dos produtos marcadores
            if l["loja"] != "regiao nova" or not l["erro"].startswith("precos "): continue
            chave = l["erro"]
        else:
            if not l["loja"] or l["erro"]: continue
            chave = l["loja"]
        grupos.setdefault(l["rede_id"], {}).setdefault(chave, []).append(l)
    return grupos


def cep_id_do_grupo(linhas):
    """o distrito cujo CEP a coleta usa para ler a loja do grupo (o primeiro em ordem alfabetica)"""
    return min(linhas, key=lambda l: l["distrito"])


def lojas_dos_distritos():
    """rede -> "CEPs" a ler alem dos pontos: um por loja nova (no Tenda, uma por regiao nova), com o CEP de um
    distrito que ela atende. O cep_id e o nome do distrito (ex.: SAUDE), para nao confundir com os pontos C01 a C25.
    "chave" e a loja (ou a regiao) esperada, usada no revezamento e para nao ler a mesma loja duas vezes."""
    saida = {}
    for rede_id, por in grupos_dos_distritos().items():
        saida[rede_id] = []
        for chave in sorted(por):
            d = cep_id_do_grupo(por[chave])
            saida[rede_id].append({"cep_id": d["distrito"], "cep": d["cep"], "zona": "Distritos", "bairro": d["distrito"], "chave": limpar(chave)})
    return saida


def chaves_dos_pontos(rede, links, hoje):
    """cep_id -> a loja (no Tenda, a regiao) que deve atender cada ponto, sem abrir o site. Vazio = nao se sabe.
    Hirota: a loja de retirada mais perto (conta fixa). Tenda: as regioes das ultimas noites (as mesmas do mapa das
    lojas). Nagumo e Atacadao: a loja que o site deu para o ponto na ultima noite em que ele foi lido (ate 7 dias)."""
    ceps = ler(os.path.join(RAIZ, "data", "ceps.csv"))
    if rede.rede_id == "hirota":
        return {c["cep_id"]: limpar(rede.ENDERECOS[rede.loja_do_cep(c["cep"])]) for c in ceps}
    if rede.rede_id == "tenda":
        try:
            from mapa_lojas import regioes_tenda
            regioes, _, _ = regioes_tenda(links)
            return {c: "regiao " + "+".join(g) for g in regioes for c in g}
        except Exception as e:
            print(f"[tenda] regioes nao calculadas ({e}); cada ponto e lido inteiro", flush=True)
            return {}
    if getattr(rede, "por_loja", False):
        desde = (datetime.date.fromisoformat(hoje) - datetime.timedelta(days=7)).isoformat()
        saida = {}
        for e in ler(os.path.join(RAIZ, "data", "execucoes.csv")):   # em ordem de data: a mais nova fica
            if e["rede_id"] == rede.rede_id and desde <= e["data"] < hoje and e["loja"] and e["resultado"] in ("ok", "parcial"):
                saida[e["cep_id"]] = e["loja"]
        return saida
    return {}


def marcadores_tenda(links, paginas):
    try:
        from mapa_lojas import regioes_tenda
        _, candidatos, _ = regioes_tenda(links)
    except Exception as e:
        print(f"[tenda] sem marcadores ({e}); cada ponto e lido inteiro", flush=True)
        return []
    ids = {p["produto_id"] for p in paginas}
    return [p for p in paginas if p["produto_id"] in [c["produto_id"] for c in candidatos if c["produto_id"] in ids][:MARCADORES_TENDA]]


# Redes pausadas: a coleta da noite pula. So entram com --mesmo-pausada, para um teste combinado com o Theo. Ate
# 23/12/2026 bastava pedir a rede pelo nome (--redes), mas as partes da coleta (tenda, nagumo, oba, hortifruti) sempre
# passam --redes, e por isso a pausa do Nagumo nao valeu na noite de 23/12. Pela regra do projeto, rede que bloqueia para e o Theo e avisado.
# Valor: (data em que volta, ou None para ficar fora; motivo).
PAUSADAS = {
    "pao-de-acucar": ("2026-12-23", "21/12/2026: respondeu 403 depois de ~100 paginas, na noite e de novo na reserva da manha"),
    "sonda": (None, "fora da coleta desde 23/12/2026 (escolha do Theo): mostrou a pagina de bloqueio depois de 100 "
                    "paginas em 21/12 e de novo em 23/12, mesmo com 6 a 10 s entre paginas"),
    "nagumo": (None, "fora da coleta desde 23/12/2026 (escolha do Theo): respondeu 429 (pedidos demais) em 22/12, na 10a "
                     "loja da noite, e de novo em 23/12, ja na 2a loja (C22, pagina 137)"),
    "barbosa": (None, "fora da coleta desde 21/12/2026 (escolha do Theo): desde 20/12 a pagina nao abre o produto nos "
                      "servidores do GitHub (no Brasil abre normal); o site passou a usar a verificacao da Cloudflare"),
    "carrefour": (None, "fora da coleta desde 24/12/2026 (escolha do Theo): desde a noite de 23/12 o site responde com "
                        "captcha (403) ao computador de teste e ao GitHub (teste de 24/12, 15h56: o robots.txt ja volta "
                        "como a pagina 'Captcha')"),
}

REDES = [Tenda(), Atacadao(), Carrefour(), PaoDeAcucar(), Sonda(), SantaLuzia(), StMarche(), Hirota(), Nagumo(), Mambo(), Barbosa(), Oba(), Hortifruti(), Giga(), Andorinha(), Semar()]


def robots(rede):
    rp = urllib.robotparser.RobotFileParser()
    req = urllib.request.Request(rede.site + "/robots.txt", headers={"User-Agent": "coletor-de-precos"})
    try:
        with urllib.request.urlopen(req, timeout=40) as r:
            rp.parse(r.read().decode("utf-8", "replace").splitlines())
    except urllib.error.HTTPError as e:
        if e.code != 404: raise
        rp.parse([])   # o site nao tem robots.txt (o Nagumo, por exemplo): pela regra do arquivo, nada e proibido
    return rp


def ler_robots(rede, hoje, arq_exec):
    """O robots.txt da rede, ou None quando ele nao abre: a linha do dia fica registrada e a rede para ali, sem ler
    nenhuma pagina. 403 ou 429 = a rede recusou o coletor ("bloqueado": a reserva nao volta nela no mesmo dia, e o
    aviso da manha manda e-mail). Antes de 24/12/2026, na parte Unico, esse erro derrubava a parte inteira: o
    robots.txt do Carrefour nao abriu no GitHub e o Pao de Acucar, o Santa Luzia, a St Marche, o Mambo e a Andorinha
    nem comecaram, nas 4 coletas do dia."""
    try:
        return robots(rede)
    except Exception as e:
        resultado = "bloqueado" if getattr(e, "code", None) in (403, 429) else "falha"
        acrescentar(arq_exec, COLUNAS_EXEC, [{"data": hoje, "rede_id": rede.rede_id, "cep_id": "", "produtos_tentados": 0, "produtos_lidos": 0, "resultado": resultado, "erro": limpar(f"robots.txt inacessivel: {e}")}])
        print(f"[{rede.rede_id}] {resultado}: o robots.txt nao abriu ({e}); a rede para aqui", flush=True)
        return None


def conferir_bloqueio(resposta, pg):
    if resposta is not None and resposta.status in (403, 429):
        raise Bloqueio(f"a rede respondeu {resposta.status}")
    titulo = (pg.title() or "").lower()
    if any(t in titulo for t in ("access denied", "acesso negado", "captcha", "attention required", "just a moment")):
        raise Bloqueio(f"pagina de bloqueio: {pg.title()}")


def limpar(texto):
    return re.sub(r'[,"\n]', ";", texto)[:300]   # a tabela usa virgula como separador


def ler_paginas(pg, rede, cep, paginas, hoje, diag, cep_dado, parar=None):
    """Le as paginas num CEP, uma por vez, com a pausa da rede. Devolve (linhas, lidos, sem_preco, erros, cep_dado,
    parou). parar(): chamada depois da primeira pagina lida; se der True, para ali (a loja deste CEP ja foi lida).
    O CEP so cai (RuntimeError) se as 3 primeiras paginas falharem, ou se a falha for no CEP (a pagina nao aceitou o
    CEP: tentar de novo so repetiria o mesmo pedido). Antes de 19/12/2026 bastava a primeira: uma unica pagina do
    Nagumo fora do ar (o arroz, erro 500) derrubou 3 lojas. Bloqueio sobe com o que ja foi lido em e.linhas."""
    linhas, lidos, sem_preco, erros, conferiu = [], 0, 0, [], False
    for n, link in enumerate(paginas):
        for tentativa in (1, 2):
            try:
                # Hortifruti: depois do CEP, a pagina e aberta no site do grupo que atende o CEP
                url = rede.endereco(link["url"], cep_dado) if hasattr(rede, "endereco") else link["url"]
                resposta = pg.goto(url, wait_until="domcontentloaded", timeout=60000)
                conferir_bloqueio(resposta, pg)
                if (resposta is not None and resposta.status == 404) or "nao encontrada" in semacento(pg.title()):
                    raise RuntimeError("pagina nao existe mais (404)")
                p, cep_dado = rede.ler_produto(pg, cep["cep"], cep_dado)
                linhas.append({"data": hoje, "rede_id": rede.rede_id, "produto_id": link["produto_id"], "cep_id": cep["cep_id"],
                               "preco_reais": p["preco"] or "", "unidade_de_venda": p["unidade"], "disponivel": "sim" if p["disponivel"] else "nao",
                               "nome_na_pagina": p["nome"], "tamanho_na_pagina": p["tamanho"], "lido_em": agora().strftime("%Y-%m-%dT%H:%M:%S%z")})
                lidos += 1
                sem_preco += 0 if p["disponivel"] else 1
                break
            except Bloqueio as e:
                e.linhas, e.lidos = linhas, lidos
                raise
            except SemEntrega:
                raise
            except Exception as e:
                if tentativa == 2:
                    erros.append(f"{link['produto_id']}: {str(e).splitlines()[0][:90]}")
                    if diag:
                        os.makedirs(diag, exist_ok=True)
                        base = os.path.join(diag, f"{rede.rede_id}-{cep['cep_id']}-{link['produto_id']}")
                        try:
                            pg.screenshot(path=base + ".png")
                            open(base + ".txt", "w", encoding="utf-8").write(pg.url + "\n" + pg.locator("body").inner_text()[:4000])
                        except Exception: pass
                else:
                    time.sleep(5)
        if not lidos:
            if n >= 2 or n == len(paginas) - 1 or (erros and "cep" in erros[-1].lower()):
                raise RuntimeError(("a primeira pagina falhou: " if n == 0 else f"as {n + 1} primeiras paginas falharam: ") + (erros[-1] if erros else ""))
        elif not conferiu:
            conferiu = True
            if parar and parar():
                return linhas, lidos, sem_preco, erros, cep_dado, True
        time.sleep(random.uniform(*getattr(rede, "pausa", PAUSA)))
    return linhas, lidos, sem_preco, erros, cep_dado, False


def coletar_rede(pw, rede, links, ceps, hoje, limite, diag, arq_precos, arq_exec, refazer=False):
    """Le uma rede em todos os CEPs, sem ler a mesma loja (ou, no Tenda, a mesma regiao) duas vezes na noite:
    - Nagumo, Hirota e Atacadao: quando a loja do CEP ja foi lida esta noite, os precos sao repetidos. A loja esperada
      (chaves_dos_pontos) evita ate abrir o site; se nao se sabe, o coletor abre a primeira pagina e ve a loja.
    - Tenda: o primeiro ponto de cada regiao e lido inteiro; nos outros, os produtos marcadores sao conferidos e, se
      baterem, os precos sao repetidos. Se nao baterem, o ponto e lido inteiro.
    - Redes em REVEZAR: cada loja e lida a cada N noites; a loja que nao e da vez fica para outra noite."""
    falhas_seguidas = 0
    # so pula o CEP que ja terminou bem hoje (uma coleta interrompida no meio e refeita)
    if not refazer and bloqueou_hoje(rede.rede_id, hoje, arq_exec):
        print(f"[{rede.rede_id}] bloqueou hoje, nao volta antes de amanha", flush=True); return
    ja = set() if refazer else {(e["rede_id"], e["cep_id"]) for e in ler(arq_exec) + ler(os.path.join(RAIZ, "data", "execucoes.csv")) if e["data"] == hoje and terminou_bem(e)}
    rp = ler_robots(rede, hoje, arq_exec)
    if rp is None: return
    paginas = [l for l in links if rp.can_fetch("*", l["url"])]
    if limite: paginas = paginas[:limite]
    por_loja = getattr(rede, "por_loja", False)
    pontos = chaves_dos_pontos(rede, links, hoje)
    chave = lambda c: c.get("chave") or pontos.get(c["cep_id"], "")
    marcadores = marcadores_tenda(links, paginas) if rede.rede_id == "tenda" else []
    da_vez = None
    if rede.rede_id in REVEZAR:
        n = REVEZAR[rede.rede_id]
        todas = sorted({chave(c) for c in ceps if chave(c)})
        k = datetime.date.fromisoformat(hoje).toordinal() % n
        da_vez = {l for i, l in enumerate(todas) if i % n == k}
        print(f"[{rede.rede_id}] revezamento: {len(da_vez)} de {len(todas)} lojas esta noite (cada loja a cada {n} noites)", flush=True)

    # no computador de teste da para apontar outro navegador e um proxy; no GitHub nao precisa
    opcoes = {}
    if os.environ.get("COLETOR_NAVEGADOR"): opcoes["executable_path"] = os.environ["COLETOR_NAVEGADOR"]
    if os.environ.get("COLETOR_PROXY"): opcoes["proxy"] = {"server": os.environ["COLETOR_PROXY"]}
    navegador = pw.chromium.launch(**opcoes)
    hosts = rede.hosts
    feitas = {}   # loja -> o que foi lido nela nesta noite (redes com preco por loja)
    regioes = {}  # Tenda: regiao -> leituras inteiras desta noite (uma regiao das ultimas noites pode ter se dividido)

    def gravar(cep, linhas, lidos, sem_preco, erros, resultado, loja, nota_extra, inicio):
        acrescentar(arq_precos, COLUNAS, linhas)
        nota = "; ".join(erros[:6]) + (f"; e mais {len(erros) - 6}" if len(erros) > 6 else "")
        if nota_extra: nota = nota_extra + (f"; {nota}" if nota else "")
        acrescentar(arq_exec, COLUNAS_EXEC, [{"data": hoje, "rede_id": rede.rede_id, "cep_id": cep["cep_id"], "produtos_tentados": len(paginas), "produtos_lidos": lidos, "resultado": resultado, "erro": limpar(nota), "loja": limpar(loja)}])
        print(f"[{rede.rede_id} {cep['cep_id']}] {resultado}: {lidos}/{len(paginas)} lidos, {sem_preco} sem preco na regiao, {time.time() - inicio:.0f} s" + (f" | loja {loja}" if loja else "") + (f" | {nota}" if nota else ""), flush=True)

    def copiar(cep, o, nota, inicio):
        linhas = [{**l, "cep_id": cep["cep_id"]} for l in o["linhas"]]
        gravar(cep, linhas, o["lidos"], o["sem_preco"], list(o["erros"]), o["resultado"], o["loja"], nota, inicio)

    try:
        for cep in ceps:
            if (rede.rede_id, cep["cep_id"]) in ja:
                print(f"[{rede.rede_id} {cep['cep_id']}] ja lido hoje, pulando", flush=True); continue
            inicio, ch = time.time(), chave(cep)
            # a loja esperada ja foi lida esta noite: repete sem abrir o site
            if por_loja and ch and ch in feitas:
                copiar(cep, feitas[ch], f"mesma loja do {feitas[ch]['cep']}: precos repetidos", inicio); continue
            if da_vez is not None and ch and ch not in da_vez:
                print(f"[{rede.rede_id} {cep['cep_id']}] loja {ch} fica para a outra noite (revezamento)", flush=True); continue
            ctx = navegador.new_context(locale="pt-BR", viewport={"width": 1280, "height": 900})
            pg = ctx.new_page()
            # so o que a pagina precisa para mostrar o preco: nada de fotos, fontes ou rastreadores
            pg.route("**/*", lambda rota: rota.abort() if rota.request.resource_type in ("image", "media", "font") or not any(h in rota.request.url.split("/")[2] for h in hosts) else rota.continue_())
            rede.loja = ""
            linhas, lidos, sem_preco, erros, nota_extra, copia = [], 0, 0, [], "", None
            try:
                if marcadores and ch and regioes.get(ch):
                    # Tenda, regiao ja lida esta noite: confere os marcadores contra cada leitura inteira da regiao
                    linhas, lidos, sem_preco, erros, cep_dado, _ = ler_paginas(pg, rede, cep, marcadores, hoje, diag, False)
                    def bate(o):
                        base = {l["produto_id"]: l["preco_reais"] for l in o["linhas"]}
                        return lidos == len(marcadores) and all(l["preco_reais"] == base.get(l["produto_id"]) for l in linhas)
                    igual = next((o for o in regioes[ch] if bate(o)), None)
                    if igual:
                        copia = (igual, f"mesma regiao do {igual['cep']} ({len(marcadores)} produtos conferidos): precos repetidos")
                    else:
                        resto = [p for p in paginas if p not in marcadores]
                        l2, li2, s2, e2, _, _ = ler_paginas(pg, rede, cep, resto, hoje, diag, cep_dado)
                        linhas, lidos, sem_preco, erros = linhas + l2, lidos + li2, sem_preco + s2, erros + e2
                        nota_extra = f"precos diferentes de {', '.join(o['cep'] for o in regioes[ch])}: lido inteiro"
                else:
                    parar = (lambda: limpar(rede.loja) in feitas) if por_loja else None
                    linhas, lidos, sem_preco, erros, _, parou = ler_paginas(pg, rede, cep, paginas, hoje, diag, False, parar)
                    if parou:
                        o = feitas[limpar(rede.loja)]
                        copia = (o, f"mesma loja do {o['cep']}: precos repetidos")
                resultado = "ok" if lidos == len(paginas) else "parcial" if lidos else "falha"
            except SemEntrega as e:
                ctx.close()
                acrescentar(arq_exec, COLUNAS_EXEC, [{"data": hoje, "rede_id": rede.rede_id, "cep_id": cep["cep_id"], "produtos_tentados": 0, "produtos_lidos": 0, "resultado": "sem_entrega", "erro": limpar(str(e)), "loja": ""}])
                print(f"[{rede.rede_id} {cep['cep_id']}] sem entrega: {e}", flush=True)
                falhas_seguidas = 0; continue
            except Bloqueio as e:
                acrescentar(arq_precos, COLUNAS, getattr(e, "linhas", []))
                acrescentar(arq_exec, COLUNAS_EXEC, [{"data": hoje, "rede_id": rede.rede_id, "cep_id": cep["cep_id"], "produtos_tentados": len(paginas), "produtos_lidos": getattr(e, "lidos", 0), "resultado": "bloqueado", "erro": limpar(str(e)), "loja": limpar(rede.loja)}])
                print(f"[{rede.rede_id} {cep['cep_id']}] BLOQUEADO: {e}. Parando a rede.", flush=True)
                ctx.close(); return
            except Exception as e:
                resultado, erros, linhas, lidos = "falha", [str(e).splitlines()[0][:160]], [], 0
            ctx.close()
            if copia:
                copiar(cep, copia[0], copia[1], inicio); falhas_seguidas = 0; continue
            loja = rede.loja
            gravar(cep, linhas, lidos, sem_preco, erros, resultado, loja, nota_extra, inicio)
            if resultado != "falha":
                o = {"linhas": linhas, "lidos": lidos, "sem_preco": sem_preco, "erros": erros, "cep": cep["cep_id"], "resultado": resultado, "loja": loja}
                if por_loja and loja: feitas[limpar(loja)] = o
                elif rede.rede_id == "tenda": regioes.setdefault(ch or cep["cep_id"], []).append(o)
            falhas_seguidas = falhas_seguidas + 1 if resultado == "falha" else 0
            if falhas_seguidas >= 3:
                print(f"[{rede.rede_id}] 3 CEPs seguidos falharam. Parando a rede.", flush=True); break
    finally:
        navegador.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ceps", default="", help="ids separados por virgula (padrao: todos)")
    ap.add_argument("--zona", default="", help="so os pontos desta zona (Centro, Oeste, Sul, Leste, Norte), Unico para so as redes de preco unico ou Distritos para so as lojas novas do mapa das lojas")
    ap.add_argument("--limite", type=int, default=0, help="le so os N primeiros produtos")
    ap.add_argument("--saida", default="", help="pasta para precos.csv e execucoes.csv (padrao: data/)")
    ap.add_argument("--mesmo-pausada", action="store_true", help="le tambem as redes em PAUSADAS (so para teste combinado)")
    ap.add_argument("--redes", default="", help="so estas redes (padrao: todas as prontas)")
    ap.add_argument("--diagnostico", default="", help="pasta para guardar foto e texto das paginas que falharem")
    ap.add_argument("--refazer", action="store_true", help="le de novo mesmo o que ja terminou bem hoje (a leitura nova substitui a antiga)")
    ap.add_argument("--com-distritos", action="store_true", help="depois dos pontos, le tambem as lojas novas do mapa das lojas (lojas_dos_distritos)")
    a = ap.parse_args()
    from playwright.sync_api import sync_playwright
    hoje = agora().strftime("%Y-%m-%d")
    ceps = ler(os.path.join(RAIZ, "data", "ceps.csv"))
    if a.ceps: ceps = [c for c in ceps if c["cep_id"] in a.ceps.split(",")]
    if a.zona: ceps = [c for c in ceps if c["zona"].lower() == a.zona.lower()]
    extras = lojas_dos_distritos() if a.com_distritos or a.zona.lower() == "distritos" else {}
    distritos = extras if a.zona.lower() == "distritos" else None
    if extras:
        print("[distritos] " + "; ".join(f"{r}: {', '.join(c['cep_id'] for c in cs)}" for r, cs in extras.items()), flush=True)
    if a.saida:
        arq_precos, arq_exec = os.path.join(a.saida, "precos.csv"), os.path.join(a.saida, "execucoes.csv")
    else:
        arq_precos, arq_exec = os.path.join(RAIZ, "data", "precos", f"{hoje[:7]}.csv"), os.path.join(RAIZ, "data", "execucoes.csv")
    links = ler(os.path.join(RAIZ, "data", "links.csv"))
    erro_inesperado = False
    with sync_playwright() as pw:
        for rede in [r for r in REDES if not a.redes or r.rede_id in a.redes.split(",")]:
            volta, motivo = PAUSADAS.get(rede.rede_id, ("", ""))
            if motivo and not a.mesmo_pausada and (volta is None or hoje < volta):
                print(f"[{rede.rede_id}] pausada ({motivo})" + (f"; volta em {volta}" if volta else ""), flush=True); continue
            da_rede = [l for l in links if l["rede_id"] == rede.rede_id and l["status"] in LINKS_QUE_ENTRAM and l["url"]]
            print(f"[{rede.rede_id}] {len(da_rede)} paginas de produto, {len(ceps)} CEPs", flush=True)
            if not da_rede: continue   # rede ainda sem links conferidos
            # um erro inesperado numa rede fica registrado e a coleta segue para a proxima (na parte Unico as redes
            # rodam uma depois da outra; em 24/12/2026 o erro do Carrefour parou as outras 5)
            try:
                if distritos is not None:
                    if distritos.get(rede.rede_id):
                        coletar_rede(pw, rede, da_rede, distritos[rede.rede_id], hoje, a.limite, a.diagnostico, arq_precos, arq_exec, a.refazer)
                    continue
                so_unico = a.zona.lower() == "unico"
                if getattr(rede, "preco_unico", False):
                    # preco unico: uma vez por noite. Na coleta por zona, estas redes ficam numa parte so delas ("Unico")
                    if not a.zona or so_unico:
                        coletar_unico(rede, da_rede, hoje, a.limite, arq_precos, arq_exec, pw, a.refazer)
                    continue
                if so_unico: continue
                coletar_rede(pw, rede, da_rede, ceps + (extras.get(rede.rede_id, []) if a.com_distritos else []), hoje, a.limite, a.diagnostico, arq_precos, arq_exec, a.refazer)
            except Exception as e:
                traceback.print_exc()
                erro_inesperado = True
                acrescentar(arq_exec, COLUNAS_EXEC, [{"data": hoje, "rede_id": rede.rede_id, "cep_id": "", "produtos_tentados": 0, "produtos_lidos": 0, "resultado": "falha", "erro": limpar(f"erro do coletor: {type(e).__name__}: {e}")}])
    print("fim", flush=True)
    # o erro fica em execucoes.csv como "falha" e o aviso da manha (coletor/alerta.py) decide se vale e-mail. O passo
    # nao sai com erro: antes de 26/12/2026 cada erro de uma rede deixava a coleta vermelha e o GitHub mandava um e-mail
    # "Run failed" ao Theo, alem do aviso
    if erro_inesperado: print("::warning::erro do coletor em alguma rede; ver execucoes.csv e o aviso da manha", flush=True)


if __name__ == "__main__":
    main()
