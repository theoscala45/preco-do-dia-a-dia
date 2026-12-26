"""Busca dados reais do OpenStreetMap para o mapa do site.

Passos (rodar nesta ordem, um por vez):
  python3 tools/buscar_lojas_e_rotas.py lojas    -> data/lojas.csv       (lojas de cada rede na Grande SP)
  python3 tools/buscar_lojas_e_rotas.py lojas tenda  -> busca de novo so o Tenda e mantem as outras redes
  python3 tools/buscar_lojas_e_rotas.py pontos   -> data/pontos_geo.csv  (latitude e longitude dos 25 pontos de coleta)
  python3 tools/buscar_lojas_e_rotas.py rotas    -> assets/rotas.json    (caminho de carro de cada ponto ate a loja mais proxima de cada rede)
  python3 tools/buscar_lojas_e_rotas.py desvios  -> assets/rotas.json    (outro caminho do supermercado quando ele divide as ruas com o atacarejo)
  python3 tools/buscar_lojas_e_rotas.py distritos -> assets/rotas-distritos/ (as mesmas rotas e desvios saindo de cada um dos 96 distritos)
  python3 tools/buscar_lojas_e_rotas.py rede barbosa -> rede nova: acrescenta so as lojas, rotas e desvios dela em
                                                      assets/rotas.json e assets/rotas-distritos/ (as outras redes ficam como estao)
  python3 tools/buscar_lojas_e_rotas.py site     -> assets/rotas-lojas.json (refaz a lista de lojas que o site baixa, a partir do rotas.json)

O site nao baixa o rotas.json inteiro (~830 KB, com os caminhos dos 25 pontos): abre com assets/rotas-lojas.json (so as lojas,
~45 KB) e pega os caminhos nos arquivos de cada distrito (pedido do Theo em 26/12/2026: site mais leve). Todo passo que grava o
rotas.json grava tambem o rotas-lojas.json (gravar_rotas).

Fontes: Nominatim (busca do OpenStreetMap) para lojas e enderecos, OSRM (servidor de demonstracao) para as rotas.
Dados (c) colaboradores do OpenStreetMap, licenca ODbL.
Regras: um pedido por segundo, so fatos (nome, endereco, coordenada). O cadastro do OpenStreetMap e feito por
voluntarios: pode faltar loja ou sobrar loja fechada.
"""
import csv, json, math, os, ssl, subprocess, sys, time, urllib.error, urllib.parse, urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AGENTE = "coleta-estudantil/1.0"
CAIXA = "-47.00,-23.25,-46.25,-24.05"   # Grande Sao Paulo: oeste, norte, leste, sul
# o que procurar em cada rede e o que o nome precisa ter
REDES = {
    "tenda": (["Tenda Atacado", "Tenda Atacadista", "Tenda"], ["tenda atacad", "tenda"]),
    "carrefour": (["Carrefour", "Carrefour Bairro", "Carrefour Hipermercado"], ["carrefour"]),
    "atacadao": (["Atacadão"], ["atacadão", "atacadao"]),
    "pao-de-acucar": (["Pão de Açúcar"], ["pão de açúcar", "pao de acucar"]),
    "sonda": (["Sonda Supermercados", "Sonda"], ["sonda"]),
    "santa-luzia": (["Casa Santa Luzia"], ["santa luzia"]),
    "hirota": (["Hirota Food", "Hirota"], ["hirota"]),
    "st-marche": (["St Marche", "St. Marche", "Santa Marche"], ["marche", "marché"]),
    "nagumo": (["Nagumo", "Supermercado Nagumo"], ["nagumo"]),
    "mambo": (["Mambo", "Supermercado Mambo", "Mambo Supermercados"], ["mambo"]),
    "barbosa": (["Barbosa Supermercados", "Supermercado Barbosa", "Barbosa"], ["barbosa"]),
    "oba": (["Oba Hortifruti", "Oba"], ["oba hortifruti", "oba "]),
    # 25/12/2026: as quatro redes que entraram em dezembro. No Hortifruti, so o nome "Natural da Terra": as lojas do grupo
    # em Sao Paulo levam esse nome, e "hortifruti" sozinho e o nome comum de qualquer quitanda (o mapa pegava outras lojas).
    "giga": (["Giga Atacado"], ["giga atacad"]),
    "andorinha": (["Andorinha Hiper Center"], ["andorinha hiper"]),
    "hortifruti": (["Natural da Terra", "Hortifruti"], ["natural da terra"]),
    "semar": ([], []),   # lojas do site do Semar (ver DO_SITE)
}
# Redes cujas lojas vem da lista do proprio site da rede, porque o OpenStreetMap nao tem as lojas da cidade: "lojas" nao
# busca de novo e mantem as linhas de data/lojas.csv. Semar (25/12/2026): faltavam Sao Miguel Paulista (a loja dos precos)
# e Guaianases; os enderecos vieram de semarentrega.com.br/3001/nossas-lojas e as coordenadas, do Nominatim.
DO_SITE = {"semar"}
TIPOS = {"supermarket", "wholesale", "department_store", "mall", "greengrocer", "deli", "health_food"}
FORA = ["tenda dos", "tenda 1", "tenda 2", "tenda da", "tenda do ", "express", "minuto", "posto", "drogaria", "farmácia", "farmacia", "estacionamento", "banco", "sorvete", "eletro", "atacadão dos", "atacadao dos", "atacadão de", "atacadao de", "atacadão da", "atacadão do"]


def pedir(url, pausa=1.5):
    """Um pedido por vez. Se o servico pedir calma (erro 429), espera e tenta de novo, ate 3 vezes."""
    for tentativa in range(4):
        time.sleep(pausa)
        req = urllib.request.Request(url, headers={"User-Agent": AGENTE, "Accept-Language": "pt-BR"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except TimeoutError:
            if tentativa == 3: raise
            print("servico nao respondeu, tentando de novo em", 20 * (tentativa + 1), "s", flush=True)
            time.sleep(20 * (tentativa + 1)); continue
        except urllib.error.URLError as e:
            # o Python do Mac (LibreSSL) nao conversa com alguns servidores: o mesmo pedido vai pelo curl
            if isinstance(getattr(e, "reason", None), ssl.SSLError):
                return json.loads(subprocess.run(["curl", "-sf", "-A", AGENTE, url], capture_output=True, text=True, timeout=90, check=True).stdout)
            if not isinstance(e, urllib.error.HTTPError):
                # o servidor demorou ou a conexao caiu: espera um pouco e tenta de novo
                if tentativa == 3: raise
                print("servico nao respondeu, tentando de novo em", 20 * (tentativa + 1), "s", flush=True)
                time.sleep(20 * (tentativa + 1)); continue
            if e.code != 429 or tentativa == 3: raise
            print("servico pediu calma (429), esperando", 60 * (tentativa + 1), "s", flush=True)
            time.sleep(60 * (tentativa + 1))


def metros(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(h))


def endereco(a):
    rua = a.get("road") or a.get("pedestrian") or ""
    num = a.get("house_number")
    bairro = a.get("suburb") or a.get("neighbourhood") or a.get("city_district") or ""
    cidade = a.get("city") or a.get("town") or a.get("municipality") or ""
    return ", ".join(x for x in [rua + (f", {num}" if num else ""), bairro, cidade] if x)


def lojas(so=None):
    """so: lista de redes para buscar de novo. As outras redes ficam como estao em data/lojas.csv."""
    linhas = []
    antigas = [{**l, "lat": float(l["lat"]), "lon": float(l["lon"])} for l in csv.DictReader(open(os.path.join(RAIZ, "data", "lojas.csv"), encoding="utf-8"))]
    linhas = [l for l in antigas if (so and l["rede_id"] not in so) or l["rede_id"] in DO_SITE]
    for rede, (buscas, nomes) in REDES.items():
        if (so and rede not in so) or rede in DO_SITE: continue
        achadas, vistos = [], set()
        for q in buscas:
            fora = []
            for _ in range(6):   # ate 6 paginas de 50
                url = ("https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=50&bounded=1&countrycodes=br"
                       f"&viewbox={CAIXA}&q={urllib.parse.quote(q)}" + (f"&exclude_place_ids={','.join(fora)}" if fora else ""))
                res = pedir(url)
                if not res: break
                for x in res:
                    fora.append(str(x["place_id"]))
                    chave = (x["osm_type"], x["osm_id"])
                    nome = (x.get("name") or "").strip()
                    baixo = nome.lower()
                    if chave in vistos or x.get("category") != "shop" or x.get("type") not in TIPOS: continue
                    if not any(n in baixo for n in nomes) or any(f in baixo for f in FORA): continue
                    vistos.add(chave)
                    achadas.append({"rede_id": rede, "nome": nome, "lat": float(x["lat"]), "lon": float(x["lon"]),
                                    "endereco": endereco(x.get("address", {})), "osm": f"{x['osm_type']}/{x['osm_id']}"})
                if len(res) < 50: break
        # a mesma loja as vezes aparece duas vezes (ponto e predio): fica uma so
        unicas = []
        for l in achadas:
            if all(metros((l["lat"], l["lon"]), (u["lat"], u["lon"])) > 200 for u in unicas): unicas.append(l)
        print(rede, len(achadas), "->", len(unicas), flush=True)
        linhas += unicas
    with open(os.path.join(RAIZ, "data", "lojas.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["rede_id", "nome", "lat", "lon", "endereco", "osm"])
        w.writeheader()
        for l in linhas: w.writerow({**l, "lat": f"{l['lat']:.6f}", "lon": f"{l['lon']:.6f}"})


def pontos():
    saida = []
    for p in csv.DictReader(open(os.path.join(RAIZ, "data", "ceps.csv"), encoding="utf-8")):
        bairro = p["bairro"].split(" (")[0]
        achado = None
        for q, precisao in [(f"{p['rua']}, {p['cep']}, São Paulo", "rua_e_cep"), (f"{p['rua']}, {bairro}, São Paulo", "rua_e_bairro"), (f"{p['rua']}, São Paulo", "rua")]:
            res = pedir(f"https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=br&viewbox={CAIXA}&bounded=1&q={urllib.parse.quote(q)}")
            if res: achado = (res[0], precisao); break
        if not achado: print("SEM COORDENADA", p["cep_id"]); continue
        x, precisao = achado
        print(p["cep_id"], precisao, x["display_name"][:80], flush=True)
        saida.append({"cep_id": p["cep_id"], "lat": f"{float(x['lat']):.6f}", "lon": f"{float(x['lon']):.6f}", "precisao": precisao, "osm": f"{x['osm_type']}/{x['osm_id']}"})
    with open(os.path.join(RAIZ, "data", "pontos_geo.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["cep_id", "lat", "lon", "precisao", "osm"])
        w.writeheader(); w.writerows(saida)


def rotas_de(P, todas, redes=REDES):
    """caminho de carro de um lugar P (lat, lon) ate a loja mais proxima de cada rede. todas: lojas com rede_id, lat, lon"""
    # 3 lojas mais proximas em linha reta de cada rede; depois a mais proxima pelas ruas
    cand = []
    for rede in redes:
        da = sorted((i for i, l in enumerate(todas) if l["rede_id"] == rede), key=lambda i: metros(P, (todas[i]["lat"], todas[i]["lon"])))[:3]
        cand += da
    coords = ";".join([f"{P[1]:.6f},{P[0]:.6f}"] + [f"{todas[i]['lon']:.6f},{todas[i]['lat']:.6f}" for i in cand])
    tab = pedir(f"https://router.project-osrm.org/table/v1/driving/{coords}?sources=0&annotations=distance")
    dist = tab["distances"][0][1:]
    por_rede = {}
    for rede in redes:
        ops = [(dist[k], i) for k, i in enumerate(cand) if todas[i]["rede_id"] == rede and dist[k] is not None]
        if not ops: continue
        _, i = min(ops)
        l = todas[i]
        r = pedir(f"https://router.project-osrm.org/route/v1/driving/{P[1]:.6f},{P[0]:.6f};{l['lon']:.6f},{l['lat']:.6f}?overview=full&geometries=polyline")["routes"][0]
        por_rede[rede] = {"loja": i, "km": round(r["distance"] / 1000, 1), "min": round(r["duration"] / 60), "linha": r["geometry"]}
    return por_rede


def rotas():
    ler = lambda n: list(csv.DictReader(open(os.path.join(RAIZ, "data", n), encoding="utf-8")))
    geo = {p["cep_id"]: (float(p["lat"]), float(p["lon"])) for p in ler("pontos_geo.csv")}
    todas = [{**l, "lat": float(l["lat"]), "lon": float(l["lon"])} for l in ler("lojas.csv")]
    cidade = pedir("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=br&featureType=city&q=" + urllib.parse.quote("São Paulo"))[0]
    sul, norte, oeste, leste = map(float, cidade["boundingbox"])
    saida = {"fonte": "OpenStreetMap (Nominatim) e OSRM. Dados (c) colaboradores do OpenStreetMap, ODbL.",
             "cidade": {"oeste": oeste, "sul": sul, "leste": leste, "norte": norte},
             "lojas": [{"rede": l["rede_id"], "nome": l["nome"], "end": l["endereco"], "lat": l["lat"], "lon": l["lon"]} for l in todas],
             "pontos": []}
    for cep_id in sorted(geo):
        P = geo[cep_id]
        por_rede = rotas_de(P, todas)
        saida["pontos"].append({"id": cep_id, "lat": P[0], "lon": P[1], "redes": por_rede})
        print(cep_id, {k: v["km"] for k, v in por_rede.items()}, flush=True)
    gravar_rotas(saida)


def gravar_rotas(saida, arq=None):
    """grava o rotas.json e, ao lado, o rotas-lojas.json (o mesmo sem os caminhos dos pontos), que e o que o site baixa"""
    json.dump(saida, open(arq or os.path.join(RAIZ, "assets", "rotas.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump({k: v for k, v in saida.items() if k != "pontos"}, open(os.path.join(RAIZ, "assets", "rotas-lojas.json"), "w", encoding="utf-8"),
              ensure_ascii=False, separators=(",", ":"))


# ---- desvios (pedido do Theo em 11/12/2026) ----
# No mapa do inicio aparecem dois caminhos: ate o supermercado mais barato e ate o atacarejo mais barato. Quando os dois
# usam as mesmas ruas, um cobre o outro. Para cada supermercado que divide mais de 300 m de rua com um atacarejo, este passo
# pede ao OSRM um caminho que passa por um ponto ao lado do trecho repetido (sem meia-volta no ponto), mudando o caminho do
# supermercado ou o do atacarejo. Fica o que mais separa os dois, se nao for muito mais longo e nao fizer voltas. Fica em
# redes[rede que muda]["desvios"][a outra rede]. O site usa esse caminho so quando as duas sao as mais baratas.
ATACAREJOS = ["atacadao", "giga", "tenda"]   # Giga desde 24/12/2026
KX, KY = 102000, 111000   # metros por grau, aproximado para Sao Paulo


def abrir(t):
    pts, i, lat, lon = [], 0, 0, 0
    def prox():
        nonlocal i
        r = s = 0
        while True:
            b = ord(t[i]) - 63; i += 1; r |= (b & 31) << s; s += 5
            if b < 32: break
        return ~(r >> 1) if r & 1 else r >> 1
    while i < len(t):
        lat += prox(); lon += prox(); pts.append((lon / 1e5, lat / 1e5))
    return pts


def denso(pts, passo=10):
    out = []
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        n = max(1, int(math.hypot((bx - ax) * KX, (by - ay) * KY) / passo))
        out += [(ax + (bx - ax) * j / n, ay + (by - ay) * j / n) for j in range(n)]
    return out + pts[-1:]


def grade(pts, raio):
    g = {}
    for x, y in pts: g.setdefault((int(x * KX // raio), int(y * KY // raio)), []).append((x, y))
    return g


def perto(g, x, y, raio):
    gx, gy = int(x * KX // raio), int(y * KY // raio)
    return any(math.hypot((x - p) * KX, (y - q) * KY) < raio for dx in (-1, 0, 1) for dy in (-1, 0, 1) for p, q in g.get((gx + dx, gy + dy), ()))


def juntos(a, b, raio=20):
    """metros do caminho a (denso, 10 m por passo) que passam a menos de raio do caminho b"""
    g = grade(b, raio)
    return 10 * sum(perto(g, x, y, raio) for x, y in a)


def volta(a, raio=15):
    """metros em que o caminho passa de novo por onde ja passou (meia-volta, rua sem saida)"""
    g, n = {}, 0
    for k, (x, y) in enumerate(a):
        if perto(g, x, y, raio): n += 1
        if k >= 30:
            px, py = a[k - 30]; g.setdefault((int(px * KX // raio), int(py * KY // raio)), []).append((px, py))
    return n * 10


def desvio(saida, P, L, mover, outro, m, rapido=False):
    """outro caminho ate a loja de 'mover' que se separa do caminho de 'outro'. Devolve (nota, rota, metros juntos) ou None."""
    O, rm = (P["lon"], P["lat"]), P["redes"][mover]
    go = grade(L[outro], 20)
    comum = [k for k, (x, y) in enumerate(L[mover]) if perto(go, x, y, 20)]
    if not comum: return None
    loja, melhor = saida["lojas"][rm["loja"]], None
    # pontos ao lado do trecho repetido: no meio e perto do comeco; mais longe e perto (ruas vizinhas); dos dois lados
    tentativas = [(0.5, min(1500, max(300, m * 0.25))), (0.5, max(150, min(300, m * 0.12))), (0.25, min(1500, max(300, m * 0.25)))]
    # nos distritos (rapido): so a primeira tentativa, para pedir pouco ao servidor de demonstracao do OSRM
    for frac, D in tentativas[:1] if rapido else tentativas:
        k = comum[int(len(comum) * frac)]
        (ax, ay), (bx, by) = L[mover][max(0, k - 5)], L[mover][min(len(L[mover]) - 1, k + 5)]
        dx, dy = (bx - ax) * KX, (by - ay) * KY
        t = math.hypot(dx, dy) or 1
        for lado in (1, -1):
            vx, vy = L[mover][k][0] - lado * dy / t * D / KX, L[mover][k][1] + lado * dx / t * D / KY
            url = (f"https://router.project-osrm.org/route/v1/driving/{O[0]:.6f},{O[1]:.6f};{vx:.6f},{vy:.6f};{loja['lon']:.6f},{loja['lat']:.6f}"
                   "?overview=full&geometries=polyline&continue_straight=true")
            try: r = pedir(url, pausa=1.0)["routes"][0]   # o OSRM de demonstracao aceita um pedido por segundo
            except Exception as e: print("  falhou", mover, outro, e, flush=True); continue
            c = denso(abrir(r["geometry"]))
            novo, mais, ida = juntos(c, L[outro]), r["distance"] - rm["km"] * 1000, volta(c)
            if novo > m * 0.5 or mais > max(1500, rm["km"] * 350) or ida > 150: continue
            nota = novo + 2 * mais
            if not melhor or nota < melhor[0]:
                melhor = (nota, {"linha": r["geometry"], "km": round(r["distance"] / 1000, 1), "min": round(r["duration"] / 60)}, novo)
            if melhor[2] <= m * 0.25: return melhor   # ja separou quase tudo
    return melhor


def desvios(so=None):
    arq = os.path.join(RAIZ, "assets", "rotas.json")
    saida = json.load(open(arq, encoding="utf-8"))
    for P in saida["pontos"]:
        if so and P["id"] not in so: continue
        desvios_de(P, saida)
        gravar_rotas(saida, arq)   # grava a cada ponto


def desvios_de(P, saida, rapido=False, so_rede=None):
    """os desvios de um lugar P (lat, lon, redes, e id ou nome para o registro). saida: o rotas.json, pelas lojas.
    so_rede: refaz so os desvios entre essa rede (um supermercado) e os atacarejos; os outros ficam como estao."""
    for k, rs in P["redes"].items():
        if not so_rede or k == so_rede: rs.pop("desvios", None)
        elif so_rede in rs.get("desvios", {}): rs["desvios"].pop(so_rede)
    L = {k: denso(abrir(v["linha"])) for k, v in P["redes"].items()}
    for s in P["redes"]:
        if s in ATACAREJOS or (so_rede and s != so_rede): continue
        for a in ATACAREJOS:
            if a not in L: continue
            m = juntos(L[s], L[a])
            if m <= 300: continue
            if m > 0.6 * 10 * max(len(L[s]), len(L[a])):   # quase o caminho todo junto (mesma estrada longe): nao tem como separar
                print(P["id"], s, "x", a, f"juntos {m} m: quase o caminho todo, fica como esta", flush=True); continue
            # tenta mover o supermercado e tenta mover o atacarejo; fica o que separa mais com menos volta
            op = [(r, s, a) for r in [desvio(saida, P, L, s, a, m, rapido)] if r]
            if not op or op[0][0][2] > m * 0.25: op += [(r, a, s) for r in [desvio(saida, P, L, a, s, m, rapido)] if r]
            if op:
                (nota, rota, novo), mover, outro = min(op, key=lambda o: o[0][0])
                P["redes"][mover].setdefault("desvios", {})[outro] = rota
                print(P["id"], s, "x", a, f"juntos {m} m -> {novo} m, muda {mover}: {rota['km']} km (era {P['redes'][mover]['km']})", flush=True)
            else:
                print(P["id"], s, "x", a, f"juntos {m} m -> sem desvio bom", flush=True)


# ---- rotas de cada distrito (pedido do Theo em 15/12/2026) ----
# Quem e do Itaim Bibi via a rota sair do ponto de coleta (Planalto Paulista). Agora cada um dos 96 distritos tem as
# rotas saindo dele: do CEP do distrito em data/distritos_ceps.csv (o centro dos enderecos do distrito, ou o ponto de
# coleta quando o distrito tem um) ate a loja mais proxima de cada rede, com os mesmos desvios. Usa as lojas de
# assets/rotas.json (os numeros das lojas sao os mesmos). Grava um arquivo por distrito em assets/rotas-distritos/, que
# o site so baixa quando a pessoa e daquele distrito. Distrito ja feito e pulado (da para parar e continuar).
def nome_de_arquivo(nome):
    return nome.lower().replace(" ", "-")


def distritos(so=None):
    """duas voltas: primeiro as rotas de todos os distritos (rapido), depois os desvios de cada um (lento; marca "desvios": 1)"""
    base = json.load(open(os.path.join(RAIZ, "assets", "rotas.json"), encoding="utf-8"))
    todas = [{"rede_id": l["rede"], "lat": l["lat"], "lon": l["lon"]} for l in base["lojas"]]
    pasta = os.path.join(RAIZ, "assets", "rotas-distritos")
    os.makedirs(pasta, exist_ok=True)
    lista = [d for d in csv.DictReader(open(os.path.join(RAIZ, "data", "distritos_ceps.csv"), encoding="utf-8")) if not so or d["distrito"] in so]
    arq = lambda d: os.path.join(pasta, nome_de_arquivo(d["distrito"]) + ".json")
    gravar = lambda d, saida: json.dump(saida, open(arq(d), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    for d in lista:   # 1a volta: rotas
        if os.path.exists(arq(d)) and not so: continue
        if d["ponto"]:
            # o distrito tem ponto de coleta: as rotas (e os desvios) sao as do ponto
            P = next(p for p in base["pontos"] if p["id"] == d["ponto"])
            saida = {"distrito": d["distrito"], "lat": P["lat"], "lon": P["lon"], "redes": P["redes"], "desvios": 1}
        else:
            lat, lon = float(d["lat"]), float(d["lon"])
            saida = {"distrito": d["distrito"], "lat": lat, "lon": lon, "redes": rotas_de((lat, lon), todas)}
        gravar(d, saida)
        print(d["distrito"], {k: v["km"] for k, v in saida["redes"].items()}, flush=True)
    for d in lista:   # 2a volta: desvios
        saida = json.load(open(arq(d), encoding="utf-8"))
        if saida.get("desvios"): continue
        P = {"id": d["distrito"], "lat": saida["lat"], "lon": saida["lon"], "redes": saida["redes"]}
        desvios_de(P, base, rapido=True)
        saida["desvios"] = 1
        gravar(d, saida)


# ---- rede nova (18/12/2026, Barbosa) ----
# Acrescenta uma rede sem refazer as outras: as lojas dela (de data/lojas.csv) entram no fim da lista de lojas de
# assets/rotas.json (os numeros das lojas antigas nao mudam), e cada ponto e cada distrito ganha a rota ate a loja mais
# perto dela e os desvios dela com os atacarejos. Rodar antes "lojas <rede>".
def rede_nova(rede):
    arq = os.path.join(RAIZ, "assets", "rotas.json")
    saida = json.load(open(arq, encoding="utf-8"))
    ja = {(round(l["lat"], 5), round(l["lon"], 5)) for l in saida["lojas"] if l["rede"] == rede}
    for l in csv.DictReader(open(os.path.join(RAIZ, "data", "lojas.csv"), encoding="utf-8")):
        if l["rede_id"] == rede and (round(float(l["lat"]), 5), round(float(l["lon"]), 5)) not in ja:
            saida["lojas"].append({"rede": rede, "nome": l["nome"], "end": l["endereco"], "lat": float(l["lat"]), "lon": float(l["lon"])})
    todas = [{"rede_id": l["rede"], "lat": l["lat"], "lon": l["lon"]} for l in saida["lojas"]]
    for P in saida["pontos"]:
        P["redes"].update(rotas_de((P["lat"], P["lon"]), todas, [rede]))
        if rede not in ATACAREJOS: desvios_de(P, saida, so_rede=rede)
        print(P["id"], rede, P["redes"].get(rede, {}).get("km"), flush=True)
    gravar_rotas(saida, arq)
    pasta = os.path.join(RAIZ, "assets", "rotas-distritos")
    for d in csv.DictReader(open(os.path.join(RAIZ, "data", "distritos_ceps.csv"), encoding="utf-8")):
        f = os.path.join(pasta, nome_de_arquivo(d["distrito"]) + ".json")
        dist = json.load(open(f, encoding="utf-8"))
        if d["ponto"]:   # distrito com ponto de coleta: as rotas sao as do ponto
            dist["redes"] = next(p for p in saida["pontos"] if p["id"] == d["ponto"])["redes"]
        else:
            dist["redes"].update(rotas_de((dist["lat"], dist["lon"]), todas, [rede]))
            if rede not in ATACAREJOS: desvios_de({"id": d["distrito"], **dist}, saida, rapido=True, so_rede=rede)
        json.dump(dist, open(f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        print(d["distrito"], rede, dist["redes"].get(rede, {}).get("km"), flush=True)


if __name__ == "__main__":
    if sys.argv[1] == "rede": rede_nova(sys.argv[2]); sys.exit()
    if sys.argv[1] == "site": gravar_rotas(json.load(open(os.path.join(RAIZ, "assets", "rotas.json"), encoding="utf-8"))); sys.exit()
    if sys.argv[1] == "lojas": lojas(sys.argv[2].split(",") if len(sys.argv) > 2 else None)
    elif sys.argv[1] == "desvios": desvios(sys.argv[2].split(",") if len(sys.argv) > 2 else None)
    elif sys.argv[1] == "distritos": distritos(sys.argv[2].split(",") if len(sys.argv) > 2 else None)
    else: {"pontos": pontos, "rotas": rotas, "desvios": desvios}[sys.argv[1]]()
