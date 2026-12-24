"""Junta o que cada parte da coleta gravou (uma pasta por zona) nas tabelas do repositorio.

Uso: python3 coletor/juntar.py pasta1 pasta2 ...
Cada pasta pode ter precos.csv e execucoes.csv, escritos por coletar.py --saida.
- precos: vao para data/precos/AAAA-MM.csv. Se o mesmo produto, rede, CEP e dia ja existir, fica a leitura mais nova.
- execucoes: vao para data/execucoes.csv. Para a mesma rede, CEP e dia, fica a mais nova.
- 24/12/2026 (pedido do Theo: uma rede com problema nao pode parar as outras): uma parte com arquivo estragado
  (cortado no meio, linha torta) nao derruba a juntada. A linha ruim fica de fora com um aviso, e o resto entra.
  Antes, uma linha torta fazia o programa parar e a noite inteira, de todas as redes, nao era gravada.
"""
import csv, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from coletar import COLUNAS, COLUNAS_EXEC, RAIZ, ler


def gravar(caminho, colunas, linhas):
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    with open(caminho, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=colunas, lineterminator="\n")
        w.writeheader(); w.writerows(linhas)


def ler_parte(pasta, nome, colunas, chaves):
    """As linhas boas do arquivo de uma parte. Linha boa: nem coluna a mais, nem cortada no meio (o coletor sempre
    grava todas as colunas, mesmo vazias) e com as colunas-chave preenchidas. Se o arquivo nem abre, a parte fica de
    fora e as outras seguem."""
    caminho = os.path.join(pasta, nome)
    try:
        linhas = ler(caminho)
    except Exception as e:
        print(f"::warning::{caminho} nao foi lido ({e}); esta parte fica de fora", flush=True)
        return []
    boas = []
    for l in linhas:
        if None in l or None in l.values() or any(not l.get(c) for c in chaves):
            continue
        boas.append({c: l.get(c) or "" for c in colunas})
    if len(boas) < len(linhas):
        print(f"::warning::{caminho}: {len(linhas) - len(boas)} linha(s) estragada(s) ficaram de fora", flush=True)
    return boas


def main(pastas):
    novos_precos = [l for p in pastas for l in ler_parte(p, "precos.csv", COLUNAS, ("data", "rede_id", "produto_id"))]
    novas_exec = [l for p in pastas for l in ler_parte(p, "execucoes.csv", COLUNAS_EXEC, ("data", "rede_id", "resultado"))]
    por_mes = {}
    for l in novos_precos: por_mes.setdefault(l["data"][:7], []).append(l)
    for mes, linhas in por_mes.items():
        caminho = os.path.join(RAIZ, "data", "precos", f"{mes}.csv")
        tudo = {}
        for l in ler(caminho) + linhas:
            tudo[(l["data"], l["rede_id"], l["produto_id"], l["cep_id"])] = l
        gravar(caminho, COLUNAS, sorted(tudo.values(), key=lambda l: (l["data"], l["rede_id"], l["cep_id"], l["produto_id"])))
    caminho = os.path.join(RAIZ, "data", "execucoes.csv")
    tudo = {}
    for l in ler(caminho) + novas_exec:
        tudo[(l["data"], l["rede_id"], l["cep_id"])] = l
    gravar(caminho, COLUNAS_EXEC, sorted(tudo.values(), key=lambda l: (l["data"], l["rede_id"], l["cep_id"])))
    print(f"juntado: {len(novos_precos)} precos e {len(novas_exec)} execucoes de {len(pastas)} pastas")


if __name__ == "__main__":
    main(sys.argv[1:])
