"""Coleta de teste de mercados candidatos (23/12/2026). Nao grava nada em data/: so le uma amostra de paginas de
produto de cada candidato, devagar, e escreve o que viu num CSV, para o Theo escolher quais entram.
Le so paginas normais de produto (as do sitemap publico de cada site); para na hora se o site bloquear.
Uso: python coletor/teste_mercados.py [--mercados giga,fort] [--saida arquivo.csv] [--onde github|computador]"""
import argparse, csv, json, os, random, re, time, datetime
from playwright.sync_api import sync_playwright

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LINKS = json.load(open(os.path.join(RAIZ, "docs", "teste-mercados", "links.json"), encoding="utf-8"))
BLOQUEIO = re.compile(r"just a moment|verify you are human|verifique se voc. . humano|attention required|access denied|"
                      r"acesso negado|captcha|too many requests|request blocked|403 forbidden", re.I)
FORA = re.compile(r"indispon[ií]vel|esgotado|avise-me|fora de estoque|n[ãa]o (est[áa] )?dispon[ií]vel|dispon[ií]vel em breve|sem estoque", re.I)
# Giga: o preco muda por regiao (loja que entrega); o teste usa o CEP de Jacana (C22) e depois confere 8 produtos com o
# CEP de Raposo Tavares (C08). Fort: na capital so ha a loja Interlagos. Semar e Andorinha: um preco so no site.
GIGA_CEPS = [("C22", "02265002"), ("C08", "05583030")]

def preco_de(bloco):
    """Primeiro preco do bloco do produto, sem o preco do cartao da loja e sem o preco 'De' riscado."""
    for m in re.finditer(r"(De\s*)?R\$\s*([\d.]+,\d{2})", bloco):
        depois = bloco[m.end():m.end() + 25].lower()
        if m.group(1) or "card" in depois or "cart" in depois: continue
        return float(m.group(2).replace(".", "").replace(",", "."))
    return None

def ler(pg, url):
    t0 = time.time()
    r = pg.goto(url, wait_until="domcontentloaded", timeout=60000)
    st = r.status if r else 0
    try: pg.locator("h1").first.wait_for(state="visible", timeout=20000)
    except Exception: pass
    pg.wait_for_timeout(2500)
    corpo = re.sub(r"\s+", " ", pg.locator("body").inner_text())
    if st in (403, 429) or (BLOQUEIO.search(corpo[:3000]) and not pg.locator("h1").count()):
        return {"status": st, "nome": "", "preco": "", "disponivel": "", "bloqueio": "sim", "seg": round(time.time() - t0, 1), "trecho": corpo[:200]}
    nome = pg.locator("h1").first.inner_text().strip() if pg.locator("h1").count() else ""
    i = corpo.find(nome) if nome else -1
    bloco = corpo[i + len(nome): i + len(nome) + 400] if i >= 0 else corpo[:400]
    fim = re.search(r"Adicionar ao carrinho|ADICIONAR AO CARRINHO|Avise-me|Descri[çc][ãa]o|n[ãa]o est[áa] dispon[ií]vel", bloco)
    bloco = bloco[:fim.end()] if fim else bloco
    p = preco_de(bloco)
    return {"status": st, "nome": nome, "preco": p if p is not None else "", "disponivel": "nao" if FORA.search(bloco) else ("sim" if p else ""),
            "bloqueio": "", "seg": round(time.time() - t0, 1), "trecho": bloco[:160]}

def giga_cep(pg, cep):
    pg.get_by_text("Como deseja receber").first.click(timeout=10000); pg.wait_for_timeout(1500)
    pg.get_by_text("Entrega em casa").first.click(); pg.wait_for_timeout(1500)
    pg.locator("input[placeholder='Digite seu CEP']").fill(cep)
    pg.get_by_role("button", name="Verificar").click(); pg.wait_for_timeout(5000)
    return "nao entrega" if re.search(r"ainda n[ãa]o", pg.locator("body").inner_text(), re.I) else "entrega"

def fort_loja(pg, loja):
    pg.locator("button").filter(has_text=re.compile(r" - \d+$")).first.click(timeout=10000); pg.wait_for_timeout(2000)
    pg.get_by_text(loja, exact=True).first.click(); pg.wait_for_timeout(800)
    pg.get_by_role("button", name="Confirmar").click(); pg.wait_for_timeout(4000)
    return pg.locator("button").filter(has_text=re.compile(r" - \d+$")).first.inner_text().strip()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--mercados", default="giga,semar,andorinha,fort")
    ap.add_argument("--saida", default=os.path.join(RAIZ, "docs", "teste-mercados", "resultado.csv"))
    ap.add_argument("--onde", default="computador")
    a = ap.parse_args()
    linhas = []
    with sync_playwright() as pw:
        opcoes = {"executable_path": os.environ["COLETOR_NAVEGADOR"]} if os.environ.get("COLETOR_NAVEGADOR") else {}
        nav = pw.chromium.launch(**opcoes)
        for m in a.mercados.split(","):
            ctx = nav.new_context(locale="pt-BR", viewport={"width": 1280, "height": 900}); pg = ctx.new_page()
            itens = list(LINKS[m].items()); onde = ""; parou = False
            passes = [("C22", itens), ("C08", itens[:8])] if m == "giga" else [("", itens)]
            for k, (ponto, lista) in enumerate(passes):
                if k > 0:   # cada CEP num navegador limpo, como na coleta
                    ctx.close(); ctx = nav.new_context(locale="pt-BR", viewport={"width": 1280, "height": 900}); pg = ctx.new_page()
                for j, (pid, url) in enumerate(lista):
                    if parou: break
                    try:
                        if j == 0 and m == "giga":
                            pg.goto(url, wait_until="domcontentloaded", timeout=60000); pg.wait_for_timeout(4000)
                            onde = f"CEP {ponto}: " + giga_cep(pg, dict(GIGA_CEPS)[ponto])
                        if j == 0 and m == "fort":
                            pg.goto(url, wait_until="domcontentloaded", timeout=60000); pg.wait_for_timeout(4000)
                            try: onde = "loja " + fort_loja(pg, "Interlagos - 154")
                            except Exception:   # a janela de lojas depende de scripts que o site nao entrega ao navegador automatico
                                linhas.append({"quando": datetime.datetime.now().strftime("%Y-%m-%d %H:%M"), "onde": a.onde, "mercado": m,
                                               "loja_ou_cep": "nao deu para escolher a loja Interlagos", "produto_id": "", "url": url,
                                               "status": "", "nome": "", "preco": "", "disponivel": "", "bloqueio": "", "seg": "", "trecho": ""})
                                print("[fort] nao deu para escolher a loja; parando", flush=True); parou = True; break
                        r = ler(pg, url)
                    except Exception as e:
                        r = {"status": "", "nome": "", "preco": "", "disponivel": "", "bloqueio": "", "seg": "", "trecho": "erro: " + str(e)[:150]}
                    linhas.append({"quando": datetime.datetime.now().strftime("%Y-%m-%d %H:%M"), "onde": a.onde, "mercado": m,
                                   "loja_ou_cep": onde, "produto_id": pid, "url": url, **r})
                    print(m, ponto, pid, r["status"], r["preco"], r["disponivel"], r["bloqueio"], "|", r["nome"][:50], flush=True)
                    if r["bloqueio"]: print(f"[{m}] bloqueio: parando este mercado", flush=True); parou = True
                    time.sleep(random.uniform(4, 7))
            ctx.close()
        nav.close()
    with open(a.saida, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(linhas[0].keys())); w.writeheader(); w.writerows(linhas)
    for m in a.mercados.split(","):
        ls = [l for l in linhas if l["mercado"] == m]
        print(f"RESUMO {m}: {len(ls)} paginas, {sum(1 for l in ls if l['preco'] != '')} com preco, "
              f"{sum(1 for l in ls if l['disponivel'] == 'nao')} indisponiveis, {sum(1 for l in ls if l['bloqueio'])} bloqueios", flush=True)

if __name__ == "__main__":
    main()
