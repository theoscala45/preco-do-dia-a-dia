# Banco de dados: Preço Aberto

Cada tabela é um arquivo CSV (UTF-8, vírgula como separador). O coletor escreve nelas toda noite. O site lê delas.

## Como as tabelas se ligam

A tabela de preços é a grande. Cada linha é um preço de um produto, numa rede, num CEP, num dia. Ela fica na pasta `precos/`, um arquivo por mês (`precos/2026-11.csv`), porque uma noite de coleta soma cerca de 1.700 linhas e um arquivo único passaria do limite do GitHub em menos de dois anos. As outras tabelas dão nome aos códigos dessa.

| Código na tabela de preços | Tabela com o significado |
|---|---|
| `produto_id` | produtos.csv |
| `rede_id` | redes.csv |
| `cep_id` | ceps.csv |

## Tabelas

**produtos.csv** (100 linhas). A cesta. `compara_por` diz como comparar preços (pacote, kg, unidade). `entra_no_indice` é `nao` para carnes e hortifruti: eles aparecem no comparador de cesta, mas ficam fora do índice principal.

**ceps.csv** (25 linhas). Cinco CEPs por zona da capital (Centro, Oeste, Sul, Leste, Norte). A coluna `perfil` é a faixa de renda do distrito do ponto (Renda alta, Renda média, Renda baixa), do Censo 2022; ver `renda.csv`. Em 19/11/2026, para equilibrar as faixas, quatro pontos mudaram de lugar mantendo o código: C04 Liberdade virou Sé, C08 Butantã virou Raposo Tavares, C16 Mooca virou Cidade Tiradentes e C22 Tucuruvi virou Jaçanã. As coletas de 17 e 18/11 com esses códigos são dos pontos antigos; elas ficam antes do início da série (`site.txt`) e não entram nas contas.

**Regra da cesta (20/11/2026).** Cada produto tem que ser lido em pelo menos 8 dos 9 mercados; quem não cumpre é trocado por outro parecido que todos vendem. Mesmo produto quer dizer mesma marca; o tamanho pode mudar, e então a comparação é pelo preço por kg, litro ou unidade, com o tamanho de cada mercado à mostra no site. O Santa Luzia (sem carnes, frutas, verduras e refrigerados online) e o Hirota (sem higiene online) são exceções que o site avisa.

**renda.csv** (25 linhas). O distrito de cada ponto, o código do IBGE e o rendimento médio e mediano mensal da pessoa responsável pelo domicílio (IBGE, Censo 2022, por distrito). A `faixa` compara o rendimento médio com os 96 distritos da cidade, em terços. O Censo 2022 só divulga o rendimento do responsável, não a renda da família. Refazer com `python3 tools/baixar_renda.py` e depois `python3 tools/preparar_geo.py`.

**redes.csv** (10 linhas). `tipo_preco` diz se o preço muda por CEP, por loja, se é único ou se ainda falta confirmar. `situacao` resume o que a leitura das regras do site permitiu.

**produtos_plano5.csv**. Os produtos novos do Plano 5 (mais 100 produtos), no mesmo formato de produtos.csv. O coletor já lê os links deles, mas o site ainda não os mostra: quando os 100 estiverem prontos, eles passam para produtos.csv (e os textos "100 produtos" do site mudam juntos).

**links.csv**. Uma linha por produto e rede. Hoje tem o Tenda, o Atacadão, o Carrefour, o Pão de Açúcar, o Sonda, o Santa Luzia, a St Marche, o Hirota, o Nagumo, o Mambo, o Barbosa, o Oba, o Hortifruti Natural da Terra, o Giga Atacado, a Andorinha Hiper Center e o Semar. A coluna `observacao` explica cada decisão. `status` vale:
- `achado`: a página confirma marca, tamanho e tipo. O coletor lê.
- `variante`: mesma marca e mesmo tamanho, muda só a linha, o sabor, a fragrância ou a embalagem (Lux jasmim, Seda Ceramidas). Para carnes e hortifruti, que se comparam por kg, o tamanho da bandeja não importa. O coletor lê. Uma variante que custa 40% ou mais acima da mediana das outras redes, por ser outra linha do produto (com sabor, de outro tipo, mais cara), fica fora como `nao_achado`, para não distorcer a comparação.
- `tamanho_diferente`: a rede só vende outro tamanho (presunto 180 g em vez de 200 g). Fica fora da coleta e do índice.
- `nao_achado`: o produto não apareceu no sitemap, nem na segunda busca.
- `bloqueado_robots`: a página existe, mas o robots.txt bloqueia a leitura. Não ler.

**precos/AAAA-MM.csv**. O coletor acrescenta linhas toda noite. Colunas: data, rede_id, produto_id, cep_id, preco_reais, unidade_de_venda, disponivel, nome_na_pagina, tamanho_na_pagina, lido_em. Produto sem preço no dia entra com `disponivel` igual a `nao`. Ele é dado, não erro. O preço guardado é o que a página cobra de qualquer pessoa: o preço comum ou, se o produto estiver em promoção, o preço da promoção. Não é o do cartão da rede nem o de atacado ("a partir de N unidades").

**execucoes.csv**. Uma linha por rede e CEP a cada noite, com o resultado (`ok`, `parcial`, `falha` ou `bloqueado`), o erro e, nas redes em que o preço muda por loja (Atacadão, Hirota e Nagumo), a loja usada. A loja é a primeira da lista que o próprio site mostra para o CEP, da mais perto para a mais longe. Só algumas lojas do Atacadão fazem retirada pela internet, então a loja usada pode ficar longe do CEP (para Capão Redondo, a Villa Lobos, a 14 km). O Atacadão também não vende frutas e verduras pela internet. No Carrefour, o site mostrava captcha para o navegador automático, então o coletor lia só a página normal e guardava o preço padrão, sem CEP (linhas com `cep_id` vazio). Desde a noite de 23/12/2026 o captcha aparece também para a página normal, e o Carrefour saiu da coleta e do site em 24/12/2026. O Sonda, o Santa Luzia (loja única), a St Marche e o Mambo (mesmo preço em todas as lojas) também têm preço único e entram com `cep_id` vazio. O site do Santa Luzia não vende carnes, frutas e verduras frescas pela internet. No Hirota, o preço muda um pouco de loja para loja. Para cada CEP, o coletor escolhe, entre as cinco lojas de retirada do site (Nazaré, Morumbi, Santa Cecília, Vila Formosa e Campo Belo), a mais perto do ponto em linha reta, e a coluna `loja` diz qual foi. O Pão de Açúcar também tem preço único: a página de produto mostra o preço sem pedir CEP. Ele também entra com `cep_id` vazio. Nos produtos de peso variável do Pão de Açúcar (frutas, verduras, carnes, queijo minas), o preço guardado é o do quilo, com `unidade_de_venda` igual a `kg`: o que a página mostra em "Preço por 1kg" ou, quando a página não mostra essa linha (em promoção), o preço dividido pelo peso do nome, que é a mesma conta. No Nagumo, a loja é a primeira de retirada que o site oferece para o CEP; as lojas ficam quase todas na zona leste e em cidades vizinhas, então pode ficar longe (para a Bela Vista, Osasco). Numa promoção, o preço guardado é o que a página mostra. Produto da cesta com peso fixo que a rede vende por peso (o queijo minas de 500 g no Pão de Açúcar e no Nagumo) fica com o preço do quilo e `unidade_de_venda` igual a `kg`; o site converte para o peso da cesta. É daqui que sai o aviso da manhã quando uma rede ou um CEP falha. Desde 18/12/2026 há também linhas com o nome de um distrito no lugar do `cep_id` (ex.: `SAUDE`): são as lojas que o mapa das lojas (`distritos_lojas.csv`) achou para algum distrito e que nenhum dos 25 pontos lê (Hirota e Tenda toda noite; o Nagumo a cada 2 noites, como as outras lojas dele). O CEP usado é o do distrito. O site usa essas linhas para os distritos atendidos por essas lojas.

Nas contas do site, os produtos que a cesta compara por kg usam o preço do quilo. Quando a rede vende em bandeja ou pacote (`unidade_de_venda` igual a `un`), o preço é dividido pelo peso que a página mostra no nome (carne moída de 500 g a R$ 29,49 vira R$ 58,98 o kg). Produto vendido por unidade, sem peso no nome (laranja e mamão no Tenda), fica fora dessa comparação.

**distritos_ceps.csv** (96 linhas). Um CEP de cada distrito da capital, para o mapa das lojas: o do ponto de coleta quando o distrito tem um (`ponto`), senão um CEP de rua perto do centro dos endereços do distrito, com um `cep_reserva`. Feito por `tools/preparar_ceps.mjs` junto com `assets/ceps.json` (a tabela CEP → distrito do site). Não editar à mão.

**distritos_lojas.csv**. Qual loja de cada rede atende cada distrito (Atacadão, Nagumo, Hirota) ou, no Tenda, de qual região é o preço. `igual_ao_ponto` lista os pontos de coleta com a mesma loja ou região; vazio quer dizer loja nova, que nenhum ponto lê hoje. `fonte`: `coleta` (a loja que a coleta anotou para o ponto do distrito), `visita` (o site da rede respondeu para o CEP do distrito) ou `distancia` (Hirota: a loja de retirada mais perto). Feito uma vez por mês por `coletor/mapa_lojas.py` (fluxo "Mapa das lojas"); o registro da última vez fica em `mapa_lojas_log.txt`. Não editar à mão.

**ipca.csv**. IPCA mensal do Brasil (IBGE, SIDRA tabela 7060): índice geral, "Alimentação e bebidas" e "Higiene pessoal". Atualizado sozinho todo mês (fluxo "Atualizar o site e o IPCA"), ou à mão com `python3 tools/baixar_ibge.py`.

**pesos_ipca.csv**. Liga cada produto ao subitem do IPCA mais parecido e ao peso desse subitem no Brasil, no último mês publicado. Quando vários produtos caem no mesmo subitem, o peso é dividido entre eles. Seis produtos não têm subitem parecido (aveia, ketchup, ervilha, creme de leite, álcool, inseticida) e ficam sem peso: o índice dá a eles o peso médio. Os pesos do Brasil foram usados porque a região de São Paulo não publica peso para vários subitens da cesta.

## Regras do coletor

1. Ler só páginas de produto, uma por vez, devagar. Nada de busca, que o robots.txt de várias redes bloqueia.
2. Informar o CEP antes de ler o preço. O Tenda esconde o preço até receber um CEP.
3. Guardar o nome e o tamanho que a página mostra, não os da URL. Em alguns produtos eles diferem.
4. Guardar só fatos: preço, nome, tamanho. Nada de fotos nem descrições.
5. Se uma rede ou um CEP falhar, registrar em `execucoes.csv`, pular e seguir com o resto.
6. Se a rede bloquear o coletor (erro 403 ou 429, captcha), parar a rede na hora e registrar `bloqueado`. Nunca contornar.

O coletor fica em `coletor/coletar.py` e roda toda noite pelo GitHub Actions (`.github/workflows/coleta.yml`). Desde 18/12/2026 cada rede com preço por loja ou por região (Tenda, Nagumo, Atacadão, Hirota) é uma parte separada, com os 25 pontos e as lojas novas dos distritos, e as redes de preço único ficam juntas na parte "Unico". As partes rodam ao mesmo tempo; cada site recebe uma página por vez. A mesma loja não é lida duas vezes na noite: quando um ponto usa uma loja já lida, as linhas são repetidas com a nota "mesma loja do C01: precos repetidos" em `execucoes.csv`. No Tenda, a região já lida é conferida por 5 produtos marcadores ("mesma regiao do C01 (5 produtos conferidos)"); se algum preço difere, o ponto é lido inteiro. O Nagumo lê cada loja a cada 2 noites; o site (`tools/montar_site.py`) usa a leitura mais nova de até 2 dias para um ponto sem leitura na noite. No fim, `coletor/juntar.py` grava tudo nas tabelas e, se algo falhou, o fluxo abre a issue "Falha na coleta".

## Tabelas do mapa (OpenStreetMap)

Geradas por `tools/buscar_lojas_e_rotas.py`. Dados © colaboradores do OpenStreetMap, licença ODbL.

| Arquivo | Colunas | O que é |
|---|---|---|
| `lojas.csv` | rede_id, nome, lat, lon, endereco, osm | Lojas de cada rede na Grande São Paulo, achadas pela busca do OpenStreetMap (Nominatim). O Tenda foi buscado também pelos nomes "Tenda" e "Tenda Atacadista". |
| `pontos_geo.csv` | cep_id, lat, lon, precisao, osm | Latitude e longitude da rua de cada um dos 25 pontos de coleta. |

Limites: o cadastro do OpenStreetMap é feito por voluntários. Pode faltar loja, e pode haver loja fechada. O Tenda tem só 7 lojas cadastradas na área (a rede tem bem mais), então a "loja mais próxima" dele costuma ficar longe. A coordenada do ponto é a da rua, não a do número.

As rotas (de carro, do ponto até a loja mais próxima de cada rede, calculadas pelo OSRM) ficam em `assets/rotas.json`. Os distritos e os pontos em latitude e longitude ficam em `assets/geo.json`, feito por `tools/preparar_geo.py`.

**site.txt**. O que o site mostra: `dados=exemplo` (preços inventados) ou `dados=real` (preços coletados), e o `inicio`, o primeiro dia da série. Ao salvar, o fluxo "Atualizar o site e o IPCA" monta e publica o site.
