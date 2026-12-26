"""Le data/execucoes.csv e monta o aviso da manha.

Uso: python3 coletor/alerta.py [AAAA-MM-DD] [--ja-avisado ARQUIVO]
Escreve o resumo em coletor/resumo.md. Uma rede ou CEP "com problema" e o que teve resultado falha ou bloqueado,
ou menos de 90% dos produtos lidos. O codigo de saida (que o fluxo do GitHub usa para abrir a issue e mandar
e-mail) so e 1 quando o problema merece atencao:
- uma rede bloqueou o coletor (a decisao de continuar e de uma pessoa);
- uma rede falhou em todos os CEPs do dia;
- o mesmo CEP da mesma rede teve problema neste dia e no dia de coleta anterior;
- a coleta nao rodou, ou leu menos de 90% de todos os precos.
Uma falha isolada (um CEP numa noite, que costuma ser instabilidade do site) fica so no resumo, sem e-mail.

Um e-mail por problema (pedido do Theo em 26/12/2026: antes cada uma das 4 coletas do dia comentava a issue de novo,
3 a 6 e-mails por dia com o mesmo problema). O resumo leva no fim a lista dos problemas que merecem atencao (linha
"<!-- problemas: ... -->"). Com --ja-avisado (o texto atual da issue aberta), so os problemas que ainda nao estavam la
vao para coletor/novos.md, que o fluxo comenta na issue (e-mail); se nao ha nada novo, novos.md fica vazio e o fluxo so
atualiza o texto da issue, sem e-mail.
"""
import csv, datetime, os, re, sys
from zoneinfo import ZoneInfo
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

args = sys.argv[1:]
ja_avisado = ""
if "--ja-avisado" in args:
    i = args.index("--ja-avisado"); ja_avisado = args[i + 1] if i + 1 < len(args) else ""; del args[i:i + 2]
agora = datetime.datetime.now(ZoneInfo("America/Sao_Paulo"))
# uma reserva atrasada que termina depois da meia-noite (antes da coleta das 02h17) confere o dia anterior: o dia novo
# ainda nao tem coleta e isso nao e falha (aviso falso em 14/12/2026, 00h13)
dia = args[0] if args else (agora - datetime.timedelta(days=1) if agora.hour < 3 else agora).strftime("%Y-%m-%d")
with open(os.path.join(RAIZ, "data", "execucoes.csv"), encoding="utf-8", newline="") as f:
    todas = list(csv.DictReader(f))
linhas = [l for l in todas if l["data"] == dia]
antes = sorted({l["data"] for l in todas if l["data"] < dia})
anterior = [l for l in todas if antes and l["data"] == antes[-1]]
def grave(l):
    tentados, lidos = int(l["produtos_tentados"] or 0), int(l["produtos_lidos"] or 0)
    return l["resultado"] in ("falha", "bloqueado") or (tentados and lidos < 0.9 * tentados)
ruins = [l for l in linhas if grave(l)]
# "sem_entrega": a rede avisa que nao entrega no CEP (o Oba em alguns pontos). E um fato, nao um problema
avisos = [l for l in linhas if l["resultado"] not in ("ok", "sem_entrega") and not grave(l)]
lidos = sum(int(l["produtos_lidos"] or 0) for l in linhas)
tentados = sum(int(l["produtos_tentados"] or 0) for l in linhas)

# o que merece e-mail
ruins_antes = {(l["rede_id"], l["cep_id"]) for l in anterior if grave(l)}
por_rede = {}
for l in linhas: por_rede.setdefault(l["rede_id"], []).append(l)
importantes = []
for l in ruins:
    rede_inteira = all(grave(x) for x in por_rede[l["rede_id"]])
    if l["resultado"] == "bloqueado": motivo = "a rede bloqueou o coletor"
    elif rede_inteira: motivo = "a rede falhou em todos os CEPs"
    elif (l["rede_id"], l["cep_id"]) in ruins_antes: motivo = "falhou também na coleta anterior"
    else: continue
    importantes.append((l, motivo))
pouco = tentados and lidos < 0.9 * tentados

# o que ja foi avisado nao manda e-mail de novo
chaves = {f"{l['rede_id']}|{l['cep_id'] or 'todos'}|{m}": (l, m) for l, m in importantes}
if not linhas: chaves["geral|a coleta nao rodou"] = (None, "a coleta não rodou ou parou antes de gravar")
elif pouco: chaves["geral|menos de 90% lidos"] = (None, f"só {lidos} de {tentados} preços lidos")
avisadas = set()
if ja_avisado and os.path.exists(ja_avisado):
    for m in re.findall(r"<!-- problemas: (.*?) -->", open(ja_avisado, encoding="utf-8").read()):
        avisadas |= {k.strip() for k in m.split(";") if k.strip()}
novas = [k for k in chaves if k not in avisadas]

t = [f"## Coleta de {dia}", ""]
if not linhas:
    t += ["Nenhuma execucao registrada neste dia. O coletor nao rodou ou parou antes de gravar."]
else:
    t += [f"- Execucoes (rede e CEP): {len(linhas)}", f"- Precos lidos: {lidos} de {tentados}", f"- Com problema: {len(ruins)}", f"- Com aviso (poucos produtos de fora): {len(avisos)}", ""]
    if ruins:
        if importantes or pouco:
            t += ["**Precisa de atenção:** " + ("; ".join(f"{l['rede_id']} {l['cep_id'] or 'todos'}: {m}" for l, m in importantes) or f"só {lidos} de {tentados} preços lidos") + ".", ""]
        else:
            t += ["Falhas isoladas: cada uma aconteceu só nesta noite, o que costuma ser instabilidade do site. Não precisa fazer nada; se se repetir na próxima noite, vira aviso.", ""]
        t += ["| Rede | CEP | Resultado | Lidos | O que aconteceu |", "|---|---|---|---|---|"]
        t += [f"| {l['rede_id']} | {l['cep_id'] or 'todos'} | {l['resultado']} | {l['produtos_lidos']}/{l['produtos_tentados']} | {l['erro']} |" for l in ruins]
        if any(l["resultado"] == "bloqueado" for l in ruins):
            t += ["", "**A rede bloqueou o coletor.** Ele parou nessa rede e nao tentou contornar. Decida se a coleta continua antes da proxima noite."]
    else:
        t += ["Nenhuma rede ou CEP falhou." if avisos else "Tudo certo: todas as redes e todos os CEPs foram lidos."]
    if avisos:
        t += ["", "### Avisos", "", "Leitura quase completa; os produtos de fora estão listados. Se o mesmo produto aparecer várias semanas, a revisão semanal dos links aponta.", "",
              "| Rede | CEP | Lidos | Produtos de fora |", "|---|---|---|---|"]
        t += [f"| {l['rede_id']} | {l['cep_id'] or 'todos'} | {l['produtos_lidos']}/{l['produtos_tentados']} | {l['erro']} |" for l in avisos]
# a lista dos problemas ja avisados fica guardada no texto da issue (nao aparece na pagina); junta a de antes, para um
# problema que sumiu e voltou no mesmo periodo nao mandar e-mail de novo
if chaves: t += ["", "<!-- problemas: " + "; ".join(sorted(avisadas | set(chaves))) + " -->"]
open(os.path.join(RAIZ, "coletor", "resumo.md"), "w", encoding="utf-8").write("\n".join(t) + "\n")
n = []
if novas and ja_avisado:   # com issue aberta (sem issue aberta o fluxo abre uma, com o resumo inteiro)
    n = [f"**Problema novo na coleta de {dia}:**", ""]
    n += [f"- {chaves[k][0]['rede_id']} {chaves[k][0]['cep_id'] or 'todos'}: {chaves[k][1]}" if chaves[k][0] else f"- {chaves[k][1]}" for k in novas]
    n += ["", "O resumo completo está no texto da issue, atualizado a cada coleta."]
open(os.path.join(RAIZ, "coletor", "novos.md"), "w", encoding="utf-8").write("\n".join(n) + ("\n" if n else ""))
print("\n".join(t))
if n: print("\n".join(["", "== comentario (problema novo) =="] + n))
sys.exit(1 if (importantes or pouco or not linhas) else 0)
