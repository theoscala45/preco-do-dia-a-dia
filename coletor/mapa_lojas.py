"""Mapa das lojas: qual loja de cada rede atende cada um dos 96 distritos (pedido do Theo em 14/12/2026: cada distrito
com os precos da loja que atende ele, sem ler a mesma loja duas vezes).

Para cada distrito, o programa usa um CEP do distrito (data/distritos_ceps.csv, feito por tools/preparar_ceps.mjs) e
pergunta ao site da rede qual loja atende esse CEP, do mesmo jeito que a coleta da noite: abre uma pagina normal de
produto e escolhe a loja pelo CEP. Nao le precos de produtos, so o nome da loja. Distrito com ponto de coleta nao e
visitado: vale a loja que a coleta da noite anotou para o ponto (data/execucoes.csv).

- Atacadao e Nagumo: a primeira loja de retirada que o site oferece para o CEP.
- Hirota: a loja de retirada mais perto do CEP, em linha reta (a mesma regra da coleta). Sem visita.
- Tenda: o site nao mostra o nome da loja; o preco muda por regiao do CEP. As regioes vem das ultimas 14 noites. O
  programa le ate 8 produtos candidatos num ponto de cada regiao, fica com os que separam as regioes naquela hora
  ("marcadores"), le os marcadores no CEP do distrito e ve com qual regiao ele bate. Bem devagar: o Tenda pediu calma em 23/11/2026. Se pedir de novo
  (erro 429), o programa para o Tenda na hora e a tabela registra o bloqueio, para avisar o Theo.

Uso:
  python3 coletor/mapa_lojas.py --rede atacadao --saida pasta     -> grava pasta/distritos_lojas.csv
  python3 coletor/mapa_lojas.py --rede tenda --distritos "ITAIM BIBI,MOEMA"   -> so esses distritos (para testar)
  python3 coletor/mapa_lojas.py --juntar pasta1 pasta2 ...         -> junta as pastas em data/distritos_lojas.csv
Roda uma vez por mes pelo fluxo .github/workflows/mapa-lojas.yml.

data/distritos_lojas.csv: distrito, cep usado, rede_id, loja (como em execucoes.csv), igual_ao_ponto (os pontos de
coleta com a mesma loja ou regiao; vazio = loja nova, que nenhum ponto le hoje), fonte (coleta, visita ou distancia),
erro e conferido_em.
"""
import argparse, csv, glob, os, random, re, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from coletar import (RAIZ, LINKS_QUE_ENTRAM, Atacadao, Bloqueio, Hirota, Nagumo, Tenda, agora, conferir_bloqueio,
                     ler, limpar, robots)

COLUNAS = ["distrito", "cep", "rede_id", "loja", "igual_ao_ponto", "fonte", "erro", "conferido_em"]
REDES = {"atacadao": Atacadao(), "nagumo": Nagumo(), "hirota": Hirota(), "tenda": Tenda()}
ENTRE_DISTRITOS = (15.0, 25.0)   # segundos de pausa entre um distrito e o proximo, alem da pausa entre paginas


def gravar(caminho, linhas):
    os.makedirs(os.path.dirname(caminho) or ".", exist_ok=True)
    with open(caminho, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=COLUNAS)
        w.writeheader()
        w.writerows(linhas)


def lojas_dos_pontos(rede_id):
    """a loja de cada ponto de coleta na ultima noite em que a rede anotou lojas: {cep_id: loja}"""
    linhas = [e for e in ler(os.path.join(RAIZ, "data", "execucoes.csv")) if e["rede_id"] == rede_id and e.get("loja") and e["resultado"] != "falha"]
    if not linhas: return {}
    ultimo = max(e["data"] for e in linhas)
    return {e["cep_id"]: e["loja"] for e in linhas if e["data"] == ultimo}


def mesmos(lojas, loja):
    return "+".join(sorted(c for c, l in lojas.items() if l == loja))


def nova_pagina(navegador, rede):
    ctx = navegador.new_context(locale="pt-BR", viewport={"width": 1280, "height": 900})
    pg = ctx.new_page()
    # como na coleta: so o que a pagina precisa, nada de fotos, fontes ou rastreadores
    pg.route("**/*", lambda rota: rota.abort() if rota.request.resource_type in ("image", "media", "font") or not any(h in rota.request.url.split("/")[2] for h in rede.hosts) else rota.continue_())
    return ctx, pg


def loja_por_visita(navegador, rede, url, cep):
    """abre uma pagina de produto, escolhe a loja pelo CEP, como a coleta faz, e devolve o nome da loja"""
    ctx, pg = nova_pagina(navegador, rede)
    try:
        resposta = pg.goto(url, wait_until="domcontentloaded", timeout=60000)
        conferir_bloqueio(resposta, pg)
        if rede.rede_id == "atacadao":
            pg.locator(rede.TITULO).first.wait_for(state="visible", timeout=25000)
        else:
            pg.locator("text=Trocar de Loja >> visible=true").first.wait_for(state="visible", timeout=25000)
        rede.loja = ""
        try:
            rede.escolher_loja(pg, cep)
        except Bloqueio:
            raise
        except Exception:
            # para entender a falha no registro (data/mapa_lojas_log.txt): o texto da janela aberta, ou do topo da pagina
            try:
                corpo = pg.locator("body").inner_text()
                m = re.search(r"Como deseja|Retirada|Retirar|Trocar de Loja", corpo)
                texto = corpo[max(0, m.start() - 100):m.start() + 700] if m else corpo[-700:]
                print(f"[{rede.rede_id}] tela na falha ({cep}): " + " / ".join(t.strip() for t in texto.splitlines() if t.strip()), flush=True)
            except Exception: pass
            raise
        if not rede.loja: raise RuntimeError("a pagina nao mostrou o nome da loja")
        return limpar(rede.loja)
    finally:
        ctx.close()


def precos_tenda(navegador, rede, paginas, cep):
    """le o preco dos produtos marcadores num CEP; devolve a assinatura (preco de cada um, ou '-' sem preco)"""
    ctx, pg = nova_pagina(navegador, rede)
    try:
        cep_dado, valores = False, []
        for n, link in enumerate(paginas):
            if n: time.sleep(random.uniform(*rede.pausa))
            for tentativa in (1, 2):   # como na coleta: cada pagina tem duas chances
                try:
                    resposta = pg.goto(link["url"], wait_until="domcontentloaded", timeout=60000)
                    conferir_bloqueio(resposta, pg)
                    p, cep_dado = rede.ler_produto(pg, cep, cep_dado)
                    break
                except Bloqueio:
                    raise
                except Exception:
                    if tentativa == 2: raise
                    time.sleep(random.uniform(*rede.pausa))
            valores.append(f"{float(p['preco']):.2f}" if p["disponivel"] and p["preco"] else "-")
        return "|".join(valores)
    finally:
        ctx.close()


def regioes_tenda(links, dias=14):
    """as regioes de preco do Tenda nas ultimas noites e os produtos candidatos a marcador.
    Regiao = pontos com todos os precos iguais em pelo menos 85% das noites (um ponto que fica sozinho entra na regiao
    com que ele mais vezes empatou). Candidatos = ate 8 produtos que mais vezes separaram as regioes. A escolha final dos
    marcadores e feita na hora (escolher_marcadores): de dia a diferenca entre regioes as vezes some (14/12/2026)."""
    import itertools
    arquivos = sorted(glob.glob(os.path.join(RAIZ, "data", "precos", "*.csv")))
    precos = {}
    for arq in arquivos[-2:]:
        for l in ler(arq):
            if l["rede_id"] == "tenda" and l["cep_id"]:
                precos.setdefault(l["data"], {}).setdefault(l["cep_id"], {})[l["produto_id"]] = l["preco_reais"] if l["disponivel"] == "sim" else "-"
    noites = sorted(precos)[-dias:]
    pontos = sorted({c for d in noites for c in precos[d]})
    juntos, ambos = {}, {}
    for d in noites:
        cs = precos[d]; ids = set.intersection(*(set(p) for p in cs.values()))
        for a, b in itertools.combinations(sorted(cs), 2):
            ambos[a, b] = ambos.get((a, b), 0) + 1
            if all(cs[a][x] == cs[b][x] for x in ids): juntos[a, b] = juntos.get((a, b), 0) + 1
    pai = {c: c for c in pontos}
    def raiz(c):
        while pai[c] != c: c = pai[c]
        return c
    for par, n in ambos.items():
        if juntos.get(par, 0) >= 0.85 * n: pai[raiz(par[0])] = raiz(par[1])
    grupos = {}
    for c in pontos: grupos.setdefault(raiz(c), []).append(c)
    grandes = [g for g in grupos.values() if len(g) > 1]
    for g in [g for g in grupos.values() if len(g) == 1]:
        c = g[0]
        perto = max(grandes, key=lambda gg: sum(juntos.get(tuple(sorted((c, x))), 0) for x in gg), default=None)
        if perto is None: grandes.append(g)
        else: perto.append(c)
    regioes = sorted(sorted(g) for g in grandes)
    nota = {}
    for d in noites:
        cs = precos[d]
        for x in set.intersection(*(set(p) for p in cs.values())):
            v = [{cs[c][x] for c in g if c in cs} for g in regioes]
            if any(len(s) != 1 for s in v): continue
            v = [next(iter(s)) for s in v]
            if "-" in v: continue
            nota[x] = nota.get(x, 0) + sum(1 for a, b in itertools.combinations(v, 2) if a != b)
    por_produto = {l["produto_id"]: l for l in links}
    candidatos = [por_produto[x] for x in sorted(nota, key=lambda x: -nota[x]) if x in por_produto][:8]
    return regioes, candidatos, noites[-1]


def escolher_marcadores(ref, candidatos):
    """ref: {regiao: [preco de cada candidato]}. Escolhe ate 4 candidatos que separam as regioes agora; devolve os
    indices escolhidos e as regioes que nem assim se separam (ficam juntas)."""
    regs, escolhidos = list(ref), []
    separa = lambda ks: len({tuple(ref[r][k] for k in ks) for r in regs})
    while len(escolhidos) < 4:
        resto = [k for k in range(len(candidatos)) if k not in escolhidos]
        if not resto: break
        melhor = max(resto, key=lambda k: separa(escolhidos + [k]))
        if separa(escolhidos + [melhor]) == separa(escolhidos) and len(escolhidos) >= 3: break
        escolhidos.append(melhor)
        if separa(escolhidos) == len(regs) and len(escolhidos) >= 3: break
    return sorted(escolhidos)


def mapear(rede_id, so, saida, faltando=0, ate=""):
    rede, hoje = REDES[rede_id], agora().strftime("%Y-%m-%d")
    distritos = ler(os.path.join(RAIZ, "data", "distritos_ceps.csv"))
    if so: distritos = [d for d in distritos if d["distrito"] in so]
    if faltando:
        # so os distritos sem loja conferida nos ultimos N dias: uma rodada que parou no meio continua na noite seguinte
        import datetime
        limite = (agora() - datetime.timedelta(days=faltando)).strftime("%Y-%m-%d")
        tabela = os.path.join(RAIZ, "data", "distritos_lojas.csv")
        feitos = {l["distrito"] for l in (ler(tabela) if os.path.exists(tabela) else [])
                  if l["rede_id"] == rede_id and l["loja"] and not l["erro"] and l["conferido_em"] >= limite}
        distritos = [d for d in distritos if d["distrito"] not in feitos]
        print(f"[{rede_id}] {len(distritos)} distritos faltando", flush=True)
        if not distritos: return
    fim = None
    if ate:
        # hora de parar (horario de Sao Paulo): a proxima vez que o relogio marcar essa hora depois do inicio
        import datetime
        h, m = map(int, ate.split(":"))
        fim = agora().replace(hour=h, minute=m, second=0, microsecond=0)
        if fim <= agora(): fim += datetime.timedelta(days=1)
    arq = os.path.join(saida, "distritos_lojas.csv")
    linhas = []
    linha = lambda d, cep, loja, igual, fonte, erro="": {"distrito": d["distrito"], "cep": cep, "rede_id": rede_id, "loja": loja,
                                                         "igual_ao_ponto": igual, "fonte": fonte, "erro": limpar(erro), "conferido_em": hoje}

    if rede_id == "hirota":
        # sem visita: a loja de retirada mais perto, a mesma regra da coleta da noite
        pontos = {p["id"]: p for p in __import__("json").load(open(os.path.join(RAIZ, "assets", "geo.json"), encoding="utf-8"))["pontos"]}
        dos_pontos = {c: rede.ENDERECOS[rede.loja_perto(p["lat"], p["lon"])] for c, p in pontos.items()}
        for d in distritos:
            loja = dos_pontos[d["ponto"]] if d["ponto"] else rede.ENDERECOS[rede.loja_perto(float(d["lat"]), float(d["lon"]))]
            linhas.append(linha(d, d["cep"], limpar(loja), mesmos({c: limpar(l) for c, l in dos_pontos.items()}, limpar(loja)), "coleta" if d["ponto"] else "distancia"))
        gravar(arq, linhas)
        print(f"[hirota] {len(linhas)} distritos", flush=True)
        return

    links = [l for l in ler(os.path.join(RAIZ, "data", "links.csv")) if l["rede_id"] == rede_id and l["status"] in LINKS_QUE_ENTRAM and l["url"]]
    rp = robots(rede)
    links = [l for l in links if rp.can_fetch("*", l["url"])]
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        opcoes = {}
        if os.environ.get("COLETOR_NAVEGADOR"): opcoes["executable_path"] = os.environ["COLETOR_NAVEGADOR"]
        navegador = pw.chromium.launch(**opcoes)
        try:
            if rede_id == "tenda":
                grupos, candidatos, dia = regioes_tenda(links)
                print(f"[tenda] {len(grupos)} regioes ate {dia}: {'  '.join('+'.join(g) for g in grupos)}; candidatos {[m['produto_id'] for m in candidatos]}", flush=True)
                pontos = {p["cep_id"]: p for p in ler(os.path.join(RAIZ, "data", "ceps.csv"))}
                regiao_do_ponto = {c: "+".join(g) for g in grupos for c in g}
                # os candidatos sao lidos agora num ponto de cada regiao, na mesma hora dos distritos (o preco muda no dia)
                todos = {}
                for g in grupos:
                    # se a pagina nao abrir num ponto, tenta o proximo ponto da mesma regiao (ate 3)
                    for c in g[:3]:
                        try:
                            todos["+".join(g)] = precos_tenda(navegador, rede, candidatos, pontos[c]["cep"]).split("|")
                            print(f"[tenda] regiao {'+'.join(g)} ({c}): {'|'.join(todos['+'.join(g)])}", flush=True)
                            break
                        except Bloqueio:
                            raise
                        except Exception as e:
                            print(f"[tenda] regiao {'+'.join(g)}: {c} falhou ({str(e).splitlines()[0][:100]})", flush=True)
                        finally:
                            time.sleep(random.uniform(*ENTRE_DISTRITOS))
                if not todos: raise RuntimeError("nenhuma regiao de referencia abriu")
                ks = escolher_marcadores(todos, candidatos)
                marcadores = [candidatos[k] for k in ks]
                ref = {r: "|".join(v[k] for k in ks) for r, v in todos.items()}
                juntas = len(set(ref.values())) < len(ref)
                print(f"[tenda] marcadores {[m['produto_id'] for m in marcadores]}" + (" | agora algumas regioes tem os mesmos precos: o distrito fica com todas as que empatarem" if juntas else ""), flush=True)
            else:
                lojas = lojas_dos_pontos(rede_id)
                url = links[0]["url"]
            bloqueado, falhas_seguidas = "", 0
            for d in distritos:
                if fim and agora() >= fim and not bloqueado:
                    bloqueado = f"passou da hora de parar ({ate}); fica para a proxima rodada"
                    print(f"[{rede_id}] {bloqueado}", flush=True)
                if falhas_seguidas >= 3 and not bloqueado:
                    # como na coleta da noite: 3 distritos seguidos sem loja, a rede para (o site mudou ou esta fora)
                    bloqueado = "3 distritos seguidos falharam, a rede parou"
                    print(f"[{rede_id}] {bloqueado}", flush=True)
                if bloqueado:
                    linhas.append(linha(d, d["cep"], "", "", "", f"nao conferido: {bloqueado}")); continue
                if d["ponto"]:
                    # o ponto de coleta fica neste distrito: vale a loja (ou regiao) que a coleta anotou
                    if rede_id == "tenda":
                        r = regiao_do_ponto.get(d["ponto"], "")
                        linhas.append(linha(d, d["cep"], f"regiao {r}" if r else "", r, "coleta", "" if r else "ponto sem preco na ultima noite"))
                    else:
                        l = lojas.get(d["ponto"], "")
                        linhas.append(linha(d, d["cep"], l, mesmos(lojas, l) if l else "", "coleta", "" if l else "ponto sem loja na ultima noite"))
                    gravar(arq, linhas); continue
                inicio, erro, feito = time.time(), "", None
                for cep in [c for c in (d["cep"], d["cep_reserva"]) if c]:
                    try:
                        if rede_id == "tenda":
                            assin = precos_tenda(navegador, rede, marcadores, cep)
                            iguais = [r for r, a in ref.items() if a == assin]
                            if len(iguais) == 1: feito = (cep, f"regiao {iguais[0]}", iguais[0], "")
                            elif iguais: feito = (cep, "regiao incerta", "+".join(sorted(iguais)), "marcadores iguais em mais de uma regiao: " + assin)
                            else: feito = (cep, "regiao nova", "", "precos " + assin)
                        else:
                            loja = loja_por_visita(navegador, rede, url, cep)
                            feito = (cep, loja, mesmos(lojas, loja), "")
                        break
                    except Bloqueio as e:
                        bloqueado = f"a rede respondeu com bloqueio ({e})"
                        print(f"[{rede_id}] BLOQUEADO: {e}. Parando a rede. Avisar o Theo.", flush=True)
                        break
                    except Exception as e:
                        erro = f"CEP {cep}: {str(e).splitlines()[0][:140]}"
                        time.sleep(random.uniform(*ENTRE_DISTRITOS))
                falhas_seguidas = 0 if feito or bloqueado else falhas_seguidas + 1
                if feito:
                    linhas.append(linha(d, feito[0], feito[1], feito[2], "visita", feito[3]))
                else:
                    linhas.append(linha(d, d["cep"], "", "", "visita", bloqueado or erro))
                gravar(arq, linhas)
                u = linhas[-1]
                print(f"[{rede_id}] {d['distrito']}: {u['loja'] or 'sem loja'}{' (igual a ' + u['igual_ao_ponto'] + ')' if u['igual_ao_ponto'] else ''}"
                      f"{' | ' + u['erro'] if u['erro'] else ''} | {time.time() - inicio:.0f} s", flush=True)
                time.sleep(random.uniform(*ENTRE_DISTRITOS))
        finally:
            navegador.close()
    gravar(arq, linhas)


def juntar(pastas):
    """junta o resultado de cada rede em data/distritos_lojas.csv. Rede que nao rodou (ou nao gravou nada) fica como
    estava; distrito que falhou agora mantem a loja que tinha, com o erro novo anotado."""
    destino = os.path.join(RAIZ, "data", "distritos_lojas.csv")
    antes = {(l["rede_id"], l["distrito"]): l for l in ler(destino)} if os.path.exists(destino) else {}
    novas = {}
    for p in pastas:
        for l in ler(os.path.join(p, "distritos_lojas.csv")) if os.path.exists(os.path.join(p, "distritos_lojas.csv")) else []:
            chave = (l["rede_id"], l["distrito"])
            if not l["loja"] and chave in antes and antes[chave]["loja"]:
                l = {**antes[chave], "erro": l["erro"]}
            novas[chave] = l
    tudo = {**antes, **novas}
    ordem = {d["distrito"]: i for i, d in enumerate(ler(os.path.join(RAIZ, "data", "distritos_ceps.csv")))}
    gravar(destino, sorted(tudo.values(), key=lambda l: (l["rede_id"], ordem.get(l["distrito"], 999))))
    sem = [l for l in tudo.values() if not l["loja"] or l["erro"]]
    print(f"data/distritos_lojas.csv: {len(tudo)} linhas, {len(novas)} conferidas agora, {len(sem)} com erro ou sem loja", flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--rede", choices=sorted(REDES), help="a rede a mapear")
    ap.add_argument("--distritos", default="", help="so estes distritos, separados por virgula, como em data/distritos_ceps.csv")
    ap.add_argument("--saida", default="saida-mapa", help="pasta do resultado")
    ap.add_argument("--so-faltando", type=int, default=0, help="so os distritos sem loja conferida nos ultimos N dias")
    ap.add_argument("--ate", default="", help="hora de parar, HH:MM no horario de Sao Paulo (o que faltar fica para a proxima)")
    ap.add_argument("--juntar", nargs="*", help="pastas com o resultado de cada rede, para juntar em data/distritos_lojas.csv")
    a = ap.parse_args()
    if a.juntar is not None: return juntar(a.juntar)
    if not a.rede: ap.error("diga a rede (--rede) ou use --juntar")
    mapear(a.rede, [x.strip() for x in a.distritos.split(",") if x.strip()], a.saida, a.so_faltando, a.ate)


if __name__ == "__main__":
    main()
