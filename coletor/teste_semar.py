"""Coleta de teste so do Semar (24/12/2026, pedido do Theo antes de decidir se o Semar entra na coleta).
Usa o proprio coletor (coletar_unico, o mesmo das redes de preco unico) com o leitor da Andorinha, que e da mesma
plataforma (osuper). Nao grava nada em data/: os links ficam em docs/teste-semar/links.csv e o resultado em
docs/teste-semar/<onde>/ (precos.csv e execucoes.csv). Le so paginas normais de produto, devagar; para se o site
recusar (403, 429 ou pagina de bloqueio), como a coleta da noite.
Uso: python coletor/teste_semar.py --onde github|computador [--limite N]"""
import argparse, csv, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coletar
from playwright.sync_api import sync_playwright


class Semar(coletar.Andorinha):
    """Semar (semarentrega.com.br), loja da internet da plataforma osuper, como a Andorinha. O site abre na loja 04,
    Sao Miguel Paulista (zona leste), e mostra o preco dela; a troca de loja depende de programas que o servidor de
    arquivos da plataforma recusa ao navegador automatico, entao o preco e o da loja de Sao Miguel."""
    rede_id = "semar"
    site = "https://www.semarentrega.com.br"
    hosts = ("semarentrega.com.br",)
    pausa = (4.0, 7.0)
    loja = "loja de Sao Miguel (preco unico do site)"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--onde", default="computador")
    ap.add_argument("--limite", type=int, default=0)
    a = ap.parse_args()
    pasta = os.path.join(coletar.RAIZ, "docs", "teste-semar", a.onde)
    os.makedirs(pasta, exist_ok=True)
    for f in ("precos.csv", "execucoes.csv"):
        if os.path.exists(os.path.join(pasta, f)): os.remove(os.path.join(pasta, f))
    links = [l for l in csv.DictReader(open(os.path.join(coletar.RAIZ, "docs", "teste-semar", "links.csv"), encoding="utf-8"))
             if l["status"] in coletar.LINKS_QUE_ENTRAM and l["url"]]
    hoje = coletar.agora().strftime("%Y-%m-%d")
    inicio = time.time()
    print(f"[semar] {len(links)} paginas de produto, teste no {a.onde}", flush=True)
    with sync_playwright() as pw:
        coletar.coletar_unico(Semar(), links, hoje, a.limite, os.path.join(pasta, "precos.csv"), os.path.join(pasta, "execucoes.csv"), pw, refazer=True)
    print(f"[semar] fim em {time.time() - inicio:.0f} s", flush=True)


if __name__ == "__main__":
    main()
