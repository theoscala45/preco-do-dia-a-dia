# Mercados já testados

Ler antes de procurar mercados novos. Quem já está aqui não volta como "achado novo". Só vale testar de novo quando o
Theo pedir, e aí dizer que é um teste repetido e o que mudou desde o último.

Atenção: o que conta é a coleta no GitHub, não o computador de teste. Atacadão, Barbosa e Sonda abriam no computador de
teste e falhavam ou bloqueavam no GitHub.

## Na coleta (24/12/2026, noite)

| Mercado | Desde |
|---|---|
| Tenda | início |
| Pão de Açúcar | início (bloqueou em 21/12; voltou em 23/12, mais devagar) |
| Santa Luzia | início |
| St Marche | início (autorizou por e-mail) |
| Mambo | 10ª rede |
| Oba | 18/12/2026 |
| Hortifruti Natural da Terra | 23/12/2026 |
| Giga Atacado | 24/12/2026 (escolha do Theo depois da coleta de teste de 23/12) |
| Andorinha Hiper Center | 24/12/2026 (escolha do Theo depois da coleta de teste de 23/12) |
| Semar | 25/12/2026 (escolha do Theo depois do teste com a cesta inteira no GitHub em 24/12) |

## Saíram depois de entrar

| Mercado | Quando | Por quê |
|---|---|---|
| Atacadão | pausado 19/12, fora do site 23/12 | desde 15/12 recusa a coleta no GitHub ("Não foi possível consultar lojas para este CEP"); no computador de teste abre. Em 23/12 o site estava refeito e abriu no computador de teste, o que não muda o problema |
| Hirota | pausado 19/12, fora do site 23/12 | recusa o navegador automático (403), de noite e de dia; de novo em 23/12 |
| Barbosa | 21/12 | desde 20/12 a página não mostra o produto na coleta do GitHub |
| Sonda | 23/12 | página de bloqueio depois de 100 páginas, em 21/12 e 23/12, mesmo devagar |
| Nagumo | 23/12 | pediu calma (429) em 22/12 e 23/12 |
| Carrefour | 24/12 (fora do site, escolha do Theo) | desde a noite de 23/12 mostra captcha (403) até no robots.txt, no computador de teste e no GitHub (teste de 24/12) |

## Coleta de teste de 23/12 (o Theo escolheu Giga e Andorinha)

Coleta de teste (`coletor/teste_mercados.py`, só leitura, 4 a 7 s entre páginas) no computador de teste e no GitHub,
com uma amostra de 29 produtos da cesta (um a cada 7). Resultado em `docs/teste-mercados/`.

| Mercado | Site | Na capital | Teste no GitHub | Observação |
|---|---|---|---|---|
| Giga Atacado (Cencosud, atacarejo) | giga.com.vc (VTEX) | entrega em 11 dos 25 pontos, 4 regiões de preço | 29 de 35 páginas com preço, 0 bloqueio | preço muda por região; alguns "Disponível em breve" numa região e à venda em outra |
| Andorinha Hiper Center | andorinhaonline.com.br (osuper) | 1 loja (Mandaqui), entrega até ~10 km | 26 de 26 com preço, 0 bloqueio | preço único |
| Semar | semarentrega.com.br (osuper) | loja de São Miguel (entrega), Guaianases (só retirada) | 27 de 27 com preço (6 sem estoque), 0 bloqueio | o site abre na loja de São Miguel |

Nos dois da osuper (Andorinha e Semar), a página com nome e preço chega normal, mas o servidor de arquivos da
plataforma recusa ao navegador automático os programas e as fotos da página. Por isso não dá para trocar de loja.

## Testados e descartados

| Mercado | Quando | Por quê |
|---|---|---|
| Extra Mercado | 17/12 | verificação de segurança para programas (regra: não contornar). Em 23/12 abriu no computador de teste, mas é do mesmo grupo do Pão de Açúcar, que já bloqueou |
| Assaí | 17/12 e 23/12 | 403; compra pela internet só no aplicativo |
| Roldão | 17/12 e 23/12 | não vende pela internet |
| Shibata | 17/12 e 23/12 | loja da internet recusa (403); só uma loja na capital (São Miguel) |
| Swift | 17/12 | só carnes e congelados |
| Sam's Club | 18/12 | só 22 dos 100 produtos (embalagens grandes) |
| Dia | 17/12 e 23/12 | sem loja no site; compra só por aplicativo ou iFood |
| Zaffari | 23/12 | loja da internet só entrega em Porto Alegre |
| Davó e Violeta Express | 23/12 | loja VipCommerce, recusa o navegador automático (403) |
| Yamauchi e Spani | 23/12 | 403 |
| Merqueo | 23/12 | Cloudflare (verificação) |
| Chama | 23/12 | só iFood |
| Empório Santa Maria | 23/12 | site só de clube |
| Ricoy | 23/12 | faliu em 08/2026 |
| Varanda | 23/12 | só 523 produtos gourmet, uns 26 dos 200 da cesta |
| Covabra | 23/12 | só região de Campinas |
| Oxxo | 23/12 | só iFood |
| Semar | 23/12 e 24/12 | 23/12: coleta de teste ok (27 de 27 páginas, 6 sem estoque), mas o Theo escolheu Giga e Andorinha. 24/12 (teste repetido, pedido do Theo, com a cesta inteira pelo coletor): 193 de 200 produtos no catálogo; no GitHub 193 de 193 páginas lidas em 20 min, 0 bloqueio, 161 com preço e 32 sem estoque; preços uns 6% abaixo da mediana das outras redes. Loja de São Miguel (zona leste); o site abre nela e não deixa trocar de loja no navegador automático. Resultado em `docs/teste-semar/`. **Entrou na coleta em 25/12/2026 (escolha do Theo: "Sim, pôr na coleta")** |
| Fort Atacadista | 23/12 | coleta de teste: o site abre na loja de Balneário Camboriú (SC) e a escolha da loja não funciona no navegador automático (programas da página recusados); só 1 loja na capital (Interlagos); 21 de 29 da amostra no catálogo |
| Lopes | 23/12 | só iFood |
| Shopper | 23/12 | catálogo só com login; aplicativo |
| Daki e 99Compras | 23/12 | só aplicativo |
| Coop | 23/12 | só no ABC, sem supermercado na capital |
| Kawakami, Rossi e Precito | 23/12 | 403 |
| TriMais | 23/12 | loja VipCommerce, 403 |
| Joanin | 23/12 | 403 (tem lojas na capital: São Mateus, Sacomã, Mooca) |
| Sakashita | 23/12 | só no interior (Jales, Guararapes) |
| Alabarce | 23/12 | só em Mogi das Cruzes |
| Pastorinho | 23/12 | loja de produtos naturais |
| Akki, Comercial Esperança, Mercadão Atacadista, Bergamini | 23/12 | sem loja na internet |
| Mercado Livre, Amazon, Americanas | 23/12 | lojas de vários vendedores, fora do que o site compara |
| Peg Pese | 24/12 | 6 lojas na capital (Pinheiros, Butantã, Morumbi, Jaguaré, Interlagos), mas a loja da internet recusa com 403 até o navegador automático (mesma plataforma do Davó e do TriMais) |
| Negreiros | 24/12 | loja da internet da mesma plataforma, 403 |
| Lourencini | 24/12 | site sem loja na internet (só ofertas e WhatsApp) |
| Futurama e Sacolão São Jorge | 24/12 | lojas na capital, mas sem loja na internet achada |
| Emporium São Paulo | 24/12 | entrega só pelo Rappi |
| Iquegami, Ikeda, Galassi e Sempre Vale | 24/12 | só no interior (Bebedouro, Dracena, região de Campinas, região de Piracicaba) |

Opção não usada: pedir autorização por e-mail (como a St Marche) ao Davó ou ao Hirota.
