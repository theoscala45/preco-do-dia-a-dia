"""Le as tabelas CSV e grava assets/dados.json, o arquivo que o site carrega.

Uso:
  python3 tools/montar_site.py exemplo   -> le data/exemplo/ (precos inventados; o site mostra a faixa de aviso)
  python3 tools/montar_site.py real      -> le data/precos/ (quando o coletor estiver rodando)
  python3 tools/montar_site.py real --saida previa.json   -> grava em outro arquivo, sem trocar o site

Precos por kg: nos produtos que a cesta compara por kg (carnes, frutas, verduras), o preco guardado pelo coletor
pode ser o do quilo (unidade kg) ou o de uma bandeja ou pacote (unidade un). No segundo caso, o preco e dividido
pelo peso que a pagina mostra no nome (ex.: banana 1,1kg a R$ 17,59 -> R$ 15,99 o kg). Sem peso no nome, o preco
fica de fora.

Contas:
- Preco de referencia de um produto num ponto = mediana dos precos das redes naquele ponto.
- Cesta do ponto = soma dos precos de referencia dos produtos do indice (carnes e hortifruti ficam fora).
  So entram produtos com preco em todos os pontos e em todas as datas, para a comparacao ser justa.
- Indice local = media ponderada da variacao de preco de cada produto desde a primeira semana, x 100. Cada rede entra
  com o preco tipico da semana (a mediana dos precos dela nos ultimos JANELA dias), comparado com o preco tipico dela
  na primeira semana da serie: cada rede e comparada com ela mesma, e uma promocao de um ou dois dias nao mexe no
  indice. A variacao do produto num ponto e a mediana das variacoes das redes. Num dia em que o produto tem menos de
  MIN_REDES redes para comparar, ele repete a variacao do dia anterior (comeca em 1). Escolha do Theo em 29/12/2026:
  antes o indice comparava o preco de cada dia com o de 19/11, e as promocoes que entravam e saiam em produtos com
  uma ou duas redes faziam a cesta pular ate 3 pontos de um dia para o outro (mostrava +3% em seis semanas).
- IPCA acumulado = produto das variacoes mensais dos meses depois do mes da primeira data, ate o mes de cada data.
  Os meses que o IBGE ainda nao publicou contam como zero (o campo "ipca_ate" diz o ultimo mes publicado).
- Real: so entram as coletas a partir do "inicio" de data/site.txt (o primeiro dia com todas as redes).
  O peso de cada produto vem de data/pesos_ipca.csv (peso do subitem no IPCA, do IBGE). Produto sem subitem
  parecido no IPCA recebe o peso medio dos outros. Se a tabela de pesos estiver vazia, cada produto pesa igual.
"""
import csv, json, os, re, statistics, sys
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def ler(caminho):
    return list(csv.DictReader(open(os.path.join(RAIZ, caminho), encoding="utf-8")))

def peso_kg(texto):
    """Peso em kg escrito num nome ou tamanho ("1,1kg", "500g", "Bandeja 600 g"). None se nao houver."""
    m = re.findall(r"(\d+(?:[.,]\d+)?)\s*(kg|g)\b", texto or "", re.I)
    if not m: return None
    n, u = m[-1]
    v = float(n.replace(",", "."))
    return v if u.lower() == "kg" else v / 1000

def preco_comparavel(l, por_kg, tamanho_da_cesta=""):
    """O preco que entra nas contas: o da pagina ou, nos produtos comparados por kg, o do quilo.
    Produto da cesta com peso fixo (ex.: queijo minas de 500 g) que a rede vende por peso: a pagina da o preco do
    quilo, e ele vira o preco do peso da cesta (R$ 69,90 o kg -> R$ 34,95 os 500 g)."""
    v = float(l["preco_reais"])
    if not por_kg and l.get("unidade_de_venda") == "kg" and peso_kg(tamanho_da_cesta):
        return round(v * peso_kg(tamanho_da_cesta), 2)
    if not por_kg or l.get("unidade_de_venda") == "kg":
        return v
    kg = peso_kg(l.get("tamanho_na_pagina")) or peso_kg(l.get("nome_na_pagina"))
    return round(v / kg, 2) if kg else None

# Redes que nao entram no preco de referencia de cada ponto (a mediana que compara um bairro com outro). Escolha do Theo
# em 18/12/2026: o Oba e mais caro que a mediana (+17%) e nao entrega em todos os pontos (5 dos 25 em 12/2026); com ele,
# a cesta subia uns R$ 5 so nos bairros onde ele entrega, e os outros pareciam mais baratos so por isso. Ele continua nas
# listas, na comparacao entre mercados e no indice (cada rede contra ela mesma).
# 23/12/2026: o Hortifruti Natural da Terra fica de fora pelo mesmo motivo (nao entrega em 7 dos 25 pontos, centro e zona norte).
# 24/12/2026: o Giga tambem (nao entrega em 14 dos 25 pontos e cobra menos que a mediana: os bairros com Giga pareceriam
# mais baratos so por ele). A Andorinha, de preco unico, vale igual para todos os pontos e entra normal.
FORA_DA_REFERENCIA = {"oba", "hortifruti", "giga"}
# Redes que sairam da coleta (escolha do Theo): nao entram no site, e as lojas delas somem do mapa (o JSON leva "redes_fora").
# Atacadao e Hirota pausados em 19/12/2026, Barbosa fora em 21/12/2026; tirados do site em 23/12/2026. Sonda e Nagumo fora em
# 23/12/2026 (bloquearam duas noites seguidas). Carrefour fora em 24/12/2026 (captcha, erro 403, ate no robots.txt).
# Se uma voltar, tirar daqui.
REDES_FORA = {"atacadao", "barbosa", "carrefour", "hirota", "nagumo", "sonda"}

def config():
    """Le data/site.txt (linhas chave=valor; # comeca comentario)."""
    c = {}
    for linha in open(os.path.join(RAIZ, "data", "site.txt"), encoding="utf-8"):
        linha = linha.split("#")[0].strip()
        if "=" in linha:
            k, v = linha.split("=", 1); c[k.strip()] = v.strip()
    return c

def main(modo, arquivo_saida="assets/dados.json", arquivos_precos=None, inicio=None):
    pasta = "data/exemplo" if modo == "exemplo" else "data"
    produtos, ceps, redes_tab = ler("data/produtos.csv"), ler("data/ceps.csv"), ler("data/redes.csv")
    if modo == "exemplo":
        todos = ler(pasta + "/precos.csv")
    else:   # o coletor grava um arquivo por mes em data/precos/
        import glob
        arquivos = arquivos_precos or sorted(glob.glob(os.path.join(RAIZ, "data/precos/*.csv")))
        todos = [l for f in arquivos for l in csv.DictReader(open(f, encoding="utf-8"))]
        inicio = inicio if inicio is not None else config().get("inicio", "")
        todos = [l for l in todos if l["data"] >= inicio]
    precos = [l for l in todos if l["disponivel"] == "sim" and l["rede_id"] not in REDES_FORA]
    if not precos: sys.exit("Ainda nao ha precos coletados em data/precos/ (a partir do inicio de data/site.txt).")
    datas = sorted({l["data"] for l in precos}); ultima = datas[-1]
    redes = sorted({l["rede_id"] for l in precos})
    pid = {p["produto_id"]: i for i, p in enumerate(produtos)}
    cid = {c["cep_id"]: i for i, c in enumerate(ceps)}
    # preco[data][rede][cep ou ""][produto]
    tab = {}
    por_kg = {p["produto_id"] for p in produtos if "kg" in p["compara_por"].lower()}
    tam_cesta = {p["produto_id"]: p["tamanho"] for p in produtos}
    fora = 0
    for l in precos:
        v = preco_comparavel(l, l["produto_id"] in por_kg, tam_cesta.get(l["produto_id"], "")) if modo != "exemplo" else float(l["preco_reais"])
        if v is None: fora += 1; continue
        tab.setdefault(l["data"], {}).setdefault(l["rede_id"], {}).setdefault(l["cep_id"], {})[l["produto_id"]] = v
    # Revezamento (Plano 1, 17/12/2026): o Nagumo le cada loja a cada 4 noites (desde 22/12/2026), e uma rede pode falhar num ponto numa
    # noite. Nas redes com preco por ponto, o ponto sem leitura numa data usa a leitura mais nova de ate DIAS_ATRAS dias.
    # So os 25 pontos: as lojas novas dos distritos ("extras") ja guardam a data da propria leitura.
    # Desde 22/12/2026 vale tambem para as redes de preco unico (cep ""): numa noite sem leitura (o Pao de Acucar e o
    # Sonda pausados em 22/12) a rede sumia inteira do site; agora usa a leitura de ate DIAS_ATRAS dias, como os pontos.
    import datetime
    dia = lambda d: datetime.date.fromisoformat(d)
    ultima_real = {}
    for d in sorted(tab):
        for r, por_cep in tab[d].items():
            for c in [c for c in por_cep if c in cid or c == ""]: ultima_real[r, c] = d
        for (r, c), dr in list(ultima_real.items()):
            if c not in tab[d].get(r, {}) and dr != d and (dia(d) - dia(dr)).days <= DIAS_ATRAS:
                tab[d].setdefault(r, {})[c] = tab[dr][r][c]
    def no_ponto(data, rede, cep, prod):
        r = tab[data].get(rede, {})
        return r.get(cep, {}).get(prod, r.get("", {}).get(prod))
    def referencia(data, cep, prod):
        v = [x for x in (no_ponto(data, r, cep, prod) for r in redes if r not in FORA_DA_REFERENCIA) if x is not None]
        return statistics.median(v) if v else None
    do_indice = [p["produto_id"] for p in produtos if p["entra_no_indice"] == "sim"]
    ref = {(d, c, p): referencia(d, c, p) for d in datas for c in cid for p in do_indice}
    completos = [p for p in do_indice if all(ref[d, c, p] is not None for d in datas for c in cid)]
    pesos = {l["produto_id"]: float(l["peso_pct"]) for l in ler("data/pesos_ipca.csv") if l["peso_pct"]}
    com_peso = [pesos[p] for p in completos if p in pesos]
    medio = sum(com_peso) / len(com_peso) if com_peso else 1.0
    w = {p: pesos.get(p, medio) for p in completos}
    total_w = sum(w.values())
    if not completos:
        print("aviso: nenhum produto do indice tem preco em todos os pontos e datas; a cesta e o indice ficam vazios")
        total_w = 1
    # preco tipico da semana de cada rede (ver "Indice local" no comeco do arquivo)
    janela = {d: [x for x in datas if 0 <= (dia(d) - dia(x)).days < JANELA] for d in datas}
    primeira = [x for x in datas if (dia(x) - dia(datas[0])).days < JANELA]
    def tipico(dias, rede, cep, prod):
        v = [x for x in (no_ponto(x, rede, cep, prod) for x in dias) if x]
        return statistics.median(v) if v else None
    def serie_do_ponto(cep):
        base = {(r, p): tipico(primeira, r, cep, p) for r in redes for p in completos}
        antes, serie = {p: 1.0 for p in completos}, []
        for d in datas:
            tot = 0.0
            for p in completos:
                rs = [b / a for r in redes for a in [base[r, p]] if a for b in [tipico(janela[d], r, cep, p)] if b]
                v = statistics.median(rs) if len(rs) >= MIN_REDES else antes[p]
                antes[p] = v; tot += w[p] * v
            serie.append(100 * tot / total_w if completos else 100.0)
        return serie
    pontos = []
    for c in ceps:
        cid = c["cep_id"]
        cesta = sum(ref[datas[-1], cid, p] for p in completos)
        serie = serie_do_ponto(cid)
        pontos.append({"id": cid, "cesta": round(cesta, 2), "serie": [round(v, 2) for v in serie], "var": round(serie[-1] - 100, 2)})
    # IPCA acumulado, base 100 na primeira data: cada mes entra uma vez, a partir do mes seguinte ao da base
    meses = {l["mes"]: float(l["ipca_mensal_pct"]) for l in ler(pasta + "/ipca.csv") if l["ipca_mensal_pct"]}
    def acumulado(d):
        v = 100.0
        for m in sorted(meses):
            if datas[0][:7] < m <= d[:7]: v *= 1 + meses[m] / 100
        return round(v, 2)
    ipca = [acumulado(d) for d in datas]
    # precos da ultima data, para o comparador de cesta
    ult = {}
    for r in redes:
        # rede que falhou na ultima noite (o Atacadao desde 15/12/2026) fica sem preco, em vez de parar a montagem
        hoje_r = tab[ultima].get(r, {})
        por_cep = any(k != "" for d in datas for k in tab[d].get(r, {}))
        if por_cep:
            ult[r] = [[hoje_r.get(c["cep_id"], {}).get(p["produto_id"]) for p in produtos] for c in ceps]
        else:
            ult[r] = [hoje_r.get("", {}).get(p["produto_id"]) for p in produtos]
    distritos, extras = lojas_dos_distritos(tab, datas, ceps, produtos, [r for r in redes if isinstance(ult[r][0], list)]) if modo == "real" else ({}, {})
    nomes = {r["rede_id"]: r["nome"] for r in redes_tab}
    saida = {"exemplo": modo == "exemplo", "datas": datas, "itens_na_cesta": len(completos), "ipca": ipca, "ipca_ate": max(meses) if meses else None,
             # o mes mais recente publicado e a variacao dele: aparece como referencia enquanto o IPCA do periodo da cesta
             # nao sai (escolha do Theo em 29/12/2026: "novembro como referencia")
             "ipca_ultimo": {"mes": max(meses), "pct": meses[max(meses)]} if meses else None,
             "pesos": {"com_peso": len(com_peso), "sem_peso": len(completos) - len(com_peso), "fonte": "IBGE, SIDRA tabela 7060"} if com_peso else None,
             "pontos": pontos,
             "produtos": [{"id": p["produto_id"], "nome": p["produto"], "marca": p["marca"], "tam": p["tamanho"],
                           "cat": p["categoria"], "indice": p["entra_no_indice"] == "sim",
                           "peso": round(pesos.get(p["produto_id"], medio), 4)} for p in produtos],
             "redes": [{"id": r, "nome": nomes.get(r, r), "por_cep": isinstance(ult[r][0], list)} for r in redes],
             "precos": ult, "distritos": distritos, "extras": extras, "redes_fora": sorted(REDES_FORA)}
    json.dump(saida, open(os.path.join(RAIZ, arquivo_saida), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    if fora: print(f"aviso: {fora} precos por kg ficaram de fora (sem peso no nome da pagina)")
    c = [p["cesta"] for p in pontos]
    print(f"ok: {len(datas)} datas, {len(redes)} redes, cesta de {len(completos)} itens, de R$ {min(c):.2f} a R$ {max(c):.2f}")
    sem = [p["produto_id"] for p in produtos if p["produto_id"] in do_indice and p["produto_id"] not in completos]
    if sem: print(f"fora da cesta por falta de preco em algum ponto: {len(sem)} produtos ({', '.join(sem[:12])}{'...' if len(sem) > 12 else ''})")
    print("variacao 12m por ponto: de", min(p["var"] for p in pontos), "a", max(p["var"] for p in pontos), "| ipca", ipca[-1])

JANELA = 7         # dias do preco tipico da semana, no indice (29/12/2026)
MIN_REDES = 3      # redes que precisam ter preco para a variacao de um produto contar no dia (29/12/2026)
DIAS_ATRAS = 3     # ponto sem leitura numa noite (revezamento do Nagumo, a cada 4 noites, ou falha) usa a leitura de ate 3 dias antes
DIAS_EXTRAS = 14   # leitura de loja nova mais velha que isso fica de fora (o Nagumo reveza: cada loja a cada 3 noites)

def nome_da_loja(rede, loja):
    """nome curto da loja para a tela: "Nazaré (Av. Nazaré, 1299)", "Avenida Sapopemba, 4431" (Nagumo)"""
    loja = loja.replace(";", ",")
    if rede == "nagumo":
        m = re.search(r"\((.*)\)", loja)
        if m: return ", ".join(x.strip() for x in m.group(1).split(",")[:2]).title()
    if rede == "tenda": return ""
    return loja

def lojas_dos_distritos(tab, datas, ceps, produtos, por_cep):
    """Etapa 3: de que leitura vem o preco de cada rede que muda por loja, em cada um dos 96 distritos.
    O mapa das lojas (data/distritos_lojas.csv) diz a loja (no Tenda, a regiao de preco) que atende o distrito.
    - Loja igual a de algum ponto: o preco e o desse ponto (numero da linha em "precos").
    - Loja que nenhum ponto le: o preco e o da parte "Distritos" da coleta ("extras", pelo nome do distrito lido).
    So entram os distritos em que a loja e diferente da do ponto de coleta mais perto (o site usa esse ponto no resto).
    Devolve (distritos, extras)."""
    import datetime
    sys.path.insert(0, os.path.join(RAIZ, "coletor"))
    import coletar
    geo = json.load(open(os.path.join(RAIZ, "assets", "geo.json"), encoding="utf-8"))
    ponto_do = {f["properties"]["nome"]: f["properties"]["ponto"] for f in geo["distritos"]["features"]}
    ids = [c["cep_id"] for c in ceps]
    limite = (datetime.date.fromisoformat(datas[-1]) - datetime.timedelta(days=DIAS_EXTRAS)).isoformat()
    extras = {}
    for r in por_cep:
        for d in datas:
            if d < limite: continue
            for cid, v in tab[d].get(r, {}).items():
                if cid and cid not in ids:   # a mais nova ganha (datas em ordem)
                    extras.setdefault(r, {})[cid] = {"data": d, "precos": [v.get(p["produto_id"]) for p in produtos]}
    grupo_de = {}   # (rede, distrito) -> distrito lido pela coleta
    for r, por in coletar.grupos_dos_distritos().items():
        for linhas in por.values():
            lido = coletar.cep_id_do_grupo(linhas)["distrito"]
            for l in linhas: grupo_de[r, l["distrito"]] = lido
    distritos = {}
    for l in ler("data/distritos_lojas.csv"):
        r, nome = l["rede_id"], l["distrito"]
        if r not in por_cep or nome not in ponto_do: continue
        aqui = ids[ponto_do[nome]]
        if l["igual_ao_ponto"]:
            grupo = l["igual_ao_ponto"].split("+")
            if aqui in grupo or grupo[0] not in ids: continue
            de = ids.index(grupo[0])
        elif (r, nome) in grupo_de and grupo_de[r, nome] in extras.get(r, {}):
            de = grupo_de[r, nome]
        else:
            continue   # loja ainda sem leitura: fica o ponto mais perto
        distritos.setdefault(nome, {})[r] = {"de": de, "loja": nome_da_loja(r, l["loja"]) if l["loja"] != "regiao nova" else ""}
    print(f"distritos: {len(distritos)} com loja diferente da do ponto mais perto; lojas novas lidas: " + (", ".join(f"{r} {len(v)}" for r, v in extras.items()) or "nenhuma"))
    return distritos, extras

if __name__ == "__main__":
    args = sys.argv[1:]
    saida = args[args.index("--saida") + 1] if "--saida" in args else "assets/dados.json"
    modo = next((a for a in args if a in ("exemplo", "real")), "exemplo")
    precos = args[args.index("--precos") + 1].split(",") if "--precos" in args else None
    inicio = args[args.index("--inicio") + 1] if "--inicio" in args else None
    main(modo, saida, precos, inicio)
