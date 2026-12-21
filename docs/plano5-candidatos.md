# Plano 5: candidatos

Lista para o Theo escolher. Nada disso está na coleta ainda.

## Escolha do Theo (17/12/2026)

- Mercados: **Sam's Club, Oba Hortifruti e Barbosa** (o Dia saiu: o site não vende; Barbosa no lugar, confirmado pelo Theo em 17/12/2026).
- 18/12/2026: o **Sam's Club saiu** (escolha do Theo). Conferido produto a produto: só 22 dos 100 da cesta têm preço no tamanho certo. O resto ele vende em pacote grande (6 leites, 4 cremes dentais, 40 rolos) ou mostra sem estoque; sem CEP, frutas, verduras e carnes aparecem todas sem estoque, e com o clube de Santo Amaro escolhido o óleo Soya de 900 ml também. **Barbosa entrou** na coleta. O Oba ainda falta.
- 18/12/2026: **Oba entrou** na coleta, com parte própria na coleta da noite (preço por região de entrega, como o Tenda). 51 dos 100 produtos (46 iguais, 5 da mesma marca em outra versão; requeijão Vigor light e ovos caipiras saíram pela regra dos 40%). Em 5 pontos o site não entrega (C13 Capão Redondo, C14, C15, C18, C25): ficam como `sem_entrega`. Nos 20 pontos com entrega, 5 grupos de preço diferentes.
- Produtos: os 120 abaixo menos estes 20 = 100 novos. Saem: 16 Itaipava, 17 vinho Pérgola, 20 suco Aurora,
  30 goiabada, 33 arroz Prato Fino, 34 feijão Kicaldo, 37 açúcar Guarani, 43 azeitona, 44 palmito, 48 mostarda,
  53 manteiga Président, 75 carne-seca, 79 camarão, 80 bacalhau, 91 abacate, 92 goiaba, 99 couve-flor, 100 pepino,
  101 colônia, 105 esmalte.
- Ordem: primeiro uma noite com o Plano 1 para medir o tempo real; depois os mercados e os produtos.
- O Oba vende pouco fora de frutas, verduras e frios: o que ele não vende pela internet conta como exceção (como o
  Santa Luzia nas carnes), e o site avisa.

## Conferência dos mercados escolhidos (17/12/2026)

| Mercado | Serve? | Preço muda? | Produtos da cesta (aproximado, pela lista de páginas) |
|---|---|---|---|
| Dia | **não**: o site não tem página de produto com preço (só receitas, lojas e ofertas da semana); a compra pela internet é pelo aplicativo ou pelo iFood | - | - |
| Sam's Club | sim: página de produto com preço sem login, robots libera, termos de uso não falam de leitura automática | não nos 4 produtos testados em 2 clubes (Bom Retiro, Santo Amaro); o que muda é o que cada clube tem à venda | ~94% dos 200 (embalagens grandes e packs) |
| Oba Hortifruti | sim: página de produto com preço, sem robots.txt (nada proibido), sem termos de uso no site | sim, por CEP (cebola R$ 14,99/kg na Paulista, R$ 16,99/kg em Cidade Tiradentes), como o Tenda | ~60% dos 200, pouca higiene |

| Barbosa (no lugar do Dia) | sim: cada produto tem link próprio (`/?produto=...`) com preço, sem login; robots libera para todos (só bloqueia robôs de IA, como o ClaudeBot e o GPTBot; o coletor não é um deles); termos de uso não falam de leitura automática | a loja da internet usa uma loja só (Taboão, Guarulhos, CEP 07143-040); o campo de CEP só acha a loja física mais perto, então o preço é único | 8 de 8 numa amostra (arroz Tio João, shampoo Seda, contrafilé, banana nanica, Rexona, Yakult, fralda Huggies, queijo minas Tirolez) |

O Barbosa tem 36 lojas, 8 na capital (Pirituba, Butantã, São Judas, Raposo Tavares, Jardim Monte Belo, Capão Redondo,
Jardim Pedreira, Ermelino Matarazzo); o resto fica em Guarulhos, Osasco e outras cidades. As páginas montam o preço com
JavaScript, então o coletor usa o navegador automático, como no Tenda. Outra opção ainda é o Natural da Terra.

## Mercados candidatos (escolher 3)

Conferido em 17/12/2026: o site tem loja na internet com preço na página e o robots.txt não bloqueia páginas de produto.
Antes de entrar, ainda falta conferir os termos de uso, se o preço muda por CEP ou por loja e quantos produtos da cesta cada um tem.

| Mercado | Tipo | O que vi | Chance de ter a cesta |
|---|---|---|---|
| Dia | supermercado de bairro | loja na internet, robots libera produtos, tem mapa do site | alta |
| Sam's Club | atacarejo (clube de compras) | loja na internet com preços na página, robots libera produtos | média (só embalagens grandes) |
| Oba Hortifruti | hortifrúti com mercearia | loja na internet, sem robots.txt (tudo liberado) | baixa fora de frutas, verduras e frios |
| Natural da Terra | hortifrúti com mercearia | loja na internet, robots libera produtos | baixa fora de frutas, verduras e frios |

Ficaram de fora:
- Extra: o site mostra uma verificação de segurança para programas, e a regra é não contornar.
- Assaí: o site recusa a visita (403), e a compra pela internet é só pelo aplicativo.
- Roldão e Shibata: o site não vende pela internet.
- Swift: só carnes e congelados.

**Atenção à regra da cesta.** Com 13 mercados, cada produto precisa estar em todos menos 1 ou 2. Mercados que vendem
pouca coisa (Oba, Natural da Terra) virariam exceção em quase tudo, como o Santa Luzia nas carnes. A sugestão é escolher
mercados completos, e o Dia é o mais completo da lista.

## Produtos candidatos (escolher 100 de 120)

Escolhidos pelo peso no IPCA: primeiro os itens que o IPCA pesa e a cesta ainda não tem; depois, segundas marcas dos itens
que mais pesam. "Chance" é a chance de achar o mesmo produto (mesma marca) em pelo menos 8 mercados:
alta = marca nacional embalada; média = sem marca, vendido por kg (carnes, frutas, verduras); baixa = marca muda de
mercado para mercado.

### Padaria e café da manhã
| # | Produto | Marca e tamanho | Subitem do IPCA | Chance |
|---|---|---|---|---|
| 1 | Pão francês | sem marca, kg | Pão francês | média |
| 2 | Bisnaguinha | Seven Boys, 300 g | Pão doce | alta |
| 3 | Bolo pronto de chocolate | Bauducco, 250 g | Bolo | alta |
| 4 | Pão de queijo congelado | Forno de Minas, 400 g | Pão de queijo | alta |
| 5 | Pão de forma integral | Wickbold, 500 g | Pão de forma | alta |
| 6 | Cereal de milho | Sucrilhos Kellogg's, 300 g | Flocos de milho | alta |
| 7 | Biscoito maisena | Vitarella, 350 g | Biscoito | alta |
| 8 | Biscoito recheado | Oreo, 90 g | Biscoito | alta |
| 9 | Café solúvel | Nescafé Tradição, 160 g | Café solúvel | alta |
| 10 | Chá mate | Matte Leão, 250 g | Chá mate | alta |
| 11 | Café torrado e moído | Melitta, 500 g | Café moído | alta |
| 12 | Leite fermentado | Yakult, 6 x 80 g | Leite fermentado | alta |

### Bebidas
| # | Produto | Marca e tamanho | Subitem do IPCA | Chance |
|---|---|---|---|---|
| 13 | Cerveja lata | Skol, 350 ml | Cerveja | alta |
| 14 | Cerveja lata | Brahma Duplo Malte, 350 ml | Cerveja | alta |
| 15 | Cerveja long neck | Heineken, 330 ml | Cerveja | alta |
| 16 | Cerveja lata | Itaipava, 350 ml | Cerveja | média |
| 17 | Vinho tinto suave | Pérgola, 1 L | Vinho | média |
| 18 | Cachaça | 51, 965 ml | Outras bebidas alcoólicas | alta |
| 19 | Suco de uva | Del Valle, 1 L | Suco de frutas | alta |
| 20 | Suco de uva integral | Aurora, 1,5 L | Suco de frutas | média |
| 21 | Suco em pó laranja | Tang, 18 g | Suco em pó | alta |
| 22 | Refrigerante guaraná | Guaraná Antarctica, 2 L | Refrigerante | alta |
| 23 | Refrigerante laranja | Fanta, 2 L | Refrigerante | alta |
| 24 | Água com gás | Crystal, 500 ml | Água mineral | alta |

### Doces
| # | Produto | Marca e tamanho | Subitem do IPCA | Chance |
|---|---|---|---|---|
| 25 | Chocolate ao leite | Lacta, 80 g | Chocolate em barra e bombom | alta |
| 26 | Chocolate ao leite | Nestlé Classic, 80 g | Chocolate em barra e bombom | alta |
| 27 | Caixa de bombons | Garoto, 250 g | Chocolate em barra e bombom | alta |
| 28 | Sorvete de creme | Kibon, 1,5 L | Sorvete | média |
| 29 | Bala | Halls Extra Forte, 28 g | Balas | alta |
| 30 | Goiabada | Predilecta, 300 g | Doce de frutas em pasta | média |

### Mercearia
| # | Produto | Marca e tamanho | Subitem do IPCA | Chance |
|---|---|---|---|---|
| 31 | Macarrão instantâneo | Nissin Lámen galinha, 85 g | Macarrão instantâneo | alta |
| 32 | Óleo de soja | Liza, 900 ml | Óleo de soja | alta |
| 33 | Arroz branco tipo 1 | Prato Fino, 5 kg | Arroz | média |
| 34 | Feijão carioca | Kicaldo, 1 kg | Feijão carioca | média |
| 35 | Feijão fradinho | Camil, 500 g | Feijão macáçar | média |
| 36 | Milho de pipoca | Yoki, 500 g | Milho em grão | alta |
| 37 | Açúcar refinado | Guarani, 1 kg | Açúcar refinado | média |
| 38 | Macarrão espaguete | Barilla, 500 g | Macarrão | alta |
| 39 | Molho de tomate | Quero, 300 g | Molho de tomate | alta |
| 40 | Atum em pedaços | Gomes da Costa, 170 g | Atum | alta |
| 41 | Leite de coco | Sococo, 200 ml | Leite de coco | alta |
| 42 | Fermento em pó | Royal, 100 g | Fermento | alta |
| 43 | Azeitona verde | Vale Fértil, 200 g | Azeitona | baixa |
| 44 | Palmito em conserva | Hemmer, 300 g | Palmito em conserva | baixa |
| 45 | Farinha de milho flocada | Yoki, 500 g | Farinha de milho | alta |
| 46 | Tempero completo | Sazón, 60 g | Tempero | alta |
| 47 | Maionese | Heinz, 390 g | Maionese | alta |
| 48 | Mostarda | Hemmer, 200 g | Condimento | média |

### Laticínios e frios
| # | Produto | Marca e tamanho | Subitem do IPCA | Chance |
|---|---|---|---|---|
| 49 | Leite integral UHT | Parmalat, 1 L | Leite longa vida | alta |
| 50 | Queijo parmesão ralado | Faixa Azul, 50 g | Queijo | alta |
| 51 | Requeijão cremoso | Catupiry, 200 g | Requeijão | alta |
| 52 | Margarina | Doriana, 500 g | Margarina | alta |
| 53 | Manteiga | Président, 200 g | Manteiga | média |
| 54 | Creme de leite | Piracanjuba, 200 g | Creme de leite | alta |
| 55 | Iogurte grego | Vigor, 100 g | Iogurte | alta |
| 56 | Mortadela fatiada | Sadia, 200 g | Mortadela | alta |
| 57 | Salame italiano | Sadia, 100 g | Salame | alta |
| 58 | Bacon em cubos | Seara, 250 g | Carne de porco salgada e defumada | alta |
| 59 | Peito de peru fatiado | Sadia, 200 g | Frios | alta |
| 60 | Linguiça calabresa | Sadia, 1 kg | Linguiça | alta |
| 61 | Hambúrguer bovino | Sadia, 672 g | Carnes industrializadas | alta |
| 62 | Empanado de frango | Sadia Nuggets, 300 g | Frango em pedaços | alta |

### Carnes e peixes (sem marca, por kg)
| # | Produto | Subitem do IPCA | Chance |
|---|---|---|---|
| 63 | Alcatra | Alcatra | média |
| 64 | Costela bovina | Costela | média |
| 65 | Coxão mole | Chã de dentro | média |
| 66 | Pernil suíno | Carne de porco | média |
| 67 | Bisteca suína | Carne de porco | média |
| 68 | Músculo | Músculo | média |
| 69 | Paleta bovina | Pá | média |
| 70 | Lagarto | Lagarto comum | média |
| 71 | Picanha | Picanha | média |
| 72 | Filé-mignon | Filé-mignon | média |
| 73 | Fígado bovino | Fígado | média |
| 74 | Cupim | Cupim | média |
| 75 | Carne-seca | Carne-seca e de sol | baixa |
| 76 | Filé de merluza congelado | Peixe merluza | média |
| 77 | Filé de salmão | Peixe salmão | média |
| 78 | Filé de pescada | Peixe pescada | média |
| 79 | Camarão congelado | Camarão | baixa |
| 80 | Bacalhau saithe | Bacalhau | baixa |

### Frutas, verduras e legumes (sem marca, por kg ou unidade)
| # | Produto | Subitem do IPCA | Chance |
|---|---|---|---|
| 81 | Banana nanica | Banana d'água | média |
| 82 | Tangerina ponkan | Tangerina | média |
| 83 | Uva sem semente | Uva | média |
| 84 | Manga palmer | Manga | média |
| 85 | Melancia | Melancia | média |
| 86 | Melão amarelo | Melão | média |
| 87 | Pera | Pera | média |
| 88 | Abacaxi pérola | Abacaxi | média |
| 89 | Morango, 250 g | Morango | média |
| 90 | Maracujá | Maracujá | média |
| 91 | Abacate | Abacate | média |
| 92 | Goiaba | Goiaba | média |
| 93 | Batata-doce | Batata-doce | média |
| 94 | Mandioca | Mandioca | média |
| 95 | Brócolis | Brócolis | média |
| 96 | Cheiro-verde, maço | Cheiro-verde | média |
| 97 | Couve, maço | Couve | média |
| 98 | Repolho verde | Repolho | média |
| 99 | Couve-flor | Couve-flor | média |
| 100 | Pepino japonês | Pepino | média |

### Higiene e beleza
| # | Produto | Marca e tamanho | Subitem do IPCA | Chance |
|---|---|---|---|---|
| 101 | Colônia infantil | Giovanna Baby, 200 ml | Perfume | média |
| 102 | Hidratante corporal | Nivea Milk, 200 ml | Produto para pele | alta |
| 103 | Protetor solar FPS 50 | Sundown, 120 ml | Produto para pele | alta |
| 104 | Aparelho de barbear | Gillette Prestobarba, 2 unidades | Produto para barba | alta |
| 105 | Esmalte | Risqué, 8 ml | Produto para unha | média |
| 106 | Desodorante roll-on | Nivea, 50 ml | Desodorante | alta |
| 107 | Shampoo | Pantene, 350 ml | Xampu | alta |
| 108 | Creme dental | Sorriso, 90 g | Creme dental | alta |
| 109 | Lenço umedecido | Huggies, 48 unidades | Fralda | alta |
| 110 | Sabonete líquido | Protex, 250 ml | Sabonete | alta |

### Limpeza
| # | Produto | Marca e tamanho | Subitem do IPCA | Chance |
|---|---|---|---|---|
| 111 | Sabão em pó | Brilhante, 1,6 kg | Sabão em pó | alta |
| 112 | Detergente | Limpol, 500 ml | Detergente | alta |
| 113 | Amaciante | Downy, 500 ml | Amaciante | alta |
| 114 | Limpador perfumado | Veja, 1 L | Desinfetante | alta |
| 115 | Saponáceo cremoso | Cif, 450 ml | Limpador | alta |
| 116 | Lustra-móveis | Poliflor, 200 ml | Limpador | alta |
| 117 | Esponja de aço | Bombril, 8 unidades | Esponja | alta |
| 118 | Água sanitária | Qboa, 2 L | Água sanitária | alta |
| 119 | Papel higiênico | Mili, 12 rolos | Papel higiênico | alta |
| 120 | Guardanapo de papel | Snob, 50 unidades | Papel toalha | alta |

## 100 produtos novos: bloco 1 (19/12/2026)

23 produtos (P101 a P125, sem P105 e P116) em `data/produtos_plano5.csv`, com links em `data/links.csv`. O coletor já lê; o
site só mostra quando os 100 estiverem prontos. Links achados pelo mapa do site (Carrefour, Santa Luzia, Mambo, St Marche,
Tenda, Oba), pela busca do site (Sonda, Nagumo, Barbosa) e pelas páginas de categoria (Pão de Açúcar, que proíbe a busca
no robots.txt). Hirota não procurado: recusou o navegador automático (403) em 19/12. Atacadão não procurado: pausado.
Testado com o coletor (C05 e preço único): 10 redes, 25 páginas lidas por rede, sem falha.

- Trocas: pão francês saiu (cada mercado vende de um jeito) e virou torrada tradicional Bauducco 142 g; bolo Bauducco
  250 g virou wafer de chocolate Bauducco 140 g; maisena Vitarella (só no Carrefour) virou maisena Piraquê 175 g.
- Tamanhos pela maioria dos mercados: Sucrilhos 690 g, Nescafé Tradição 100 g, Skol lata 269 ml, bombom Garoto 220 g,
  néctar de uva Del Valle 1 L.
- Ficaram para o bloco 2 (menos de 8 mercados): P105 pão de forma integral Wickbold e P116 cachaça 51.
- `entra_no_indice` = nao em todos por enquanto (sem histórico; decidir quando entrarem no site).

## 100 produtos novos: bloco 2 (20/12/2026)

24 produtos (P126 a P150, sem P143) em `data/produtos_plano5.csv`, todos em 8 a 10 das 10 redes procuradas (Hirota e
Atacadão pausados, não procurados). Mesmo caminho do bloco 1. Testado com o coletor: Carrefour, Mambo, Pão de Açúcar,
Santa Luzia, St Marche, Tenda e Oba sem falha; Barbosa lido página por página na hora de achar os links. Sonda e Nagumo
não foram testados: no teste de 20/12 à tarde o Sonda mostrou página de bloqueio depois de 4 páginas e o Nagumo não abriu
as 3 primeiras (o computador de teste tinha feito muitas buscas nos dois naquele dia). A coleta da noite confere.

- Trocas: feijão fradinho Camil (só 5 redes) virou grão-de-bico Yoki 400 g; espaguete Barilla virou lentilha Yoki 400 g;
  molho Quero virou leite condensado Piracanjuba 395 g; atum em pedaços Gomes da Costa virou ketchup Hellmann's 380 g;
  leite Parmalat virou Toddy 370 g; mortadela Sadia virou batata palha Yoki 105 g; peito de peru Sadia virou amido de
  milho Maizena 200 g. O iogurte grego Vigor saiu (cada rede vende outro sabor ou tamanho).
- Regra dos 40%: o milho de pipoca do Oba (só o premium, 43% acima da mediana) ficou nao_achado.
- Carrefour: maionese Heinz 390 g e Maizena 200 g estão no mapa do site, mas a página dá 404 (só há outro tamanho).

## 100 produtos novos: bloco 3 (20/12/2026, em andamento)

9 produtos de limpeza e mercearia (P156, P159 a P161, P163 a P167): cotonetes Johnson's 75, Tixan Ypê primavera 800 g,
Limpol neutro 500 ml, Downy brisa de verão 500 ml, Cif cremoso original 450 ml, Poliflor lavanda 200 ml, lã de aço
Assolan 8 unidades, água sanitária Ypê 2 L e azeite Andorinha 500 ml. Links em 8 redes (Carrefour, Santa Luzia, Mambo,
St Marche, Tenda, Oba, Barbosa, Pão de Açúcar), testados com o coletor. **Falta procurar no Sonda e no Nagumo** (não
procurados em 20/12 porque os dois reclamaram das buscas do computador de teste nesse dia); P159, P161 e P163 só ficam se
aparecerem nos dois.

- Saíram por aparecer em poucas redes (cada uma vende outra linha ou tamanho): hidratante Nivea, protetor Sundown,
  Prestobarba, absorvente Intimus, shampoo Pantene, sabonete líquido Protex, creme dental Sorriso, lenço Huggies, sabão
  Brilhante, Qboa, papel Mili, guardanapo Snob, Veja; sabonete Protex aveia e água de coco Sococo 1 L (5 de 8).
  Pinho Sol 1 L saiu porque a cesta já tem o Pinho Sol 500 ml.

## 100 produtos novos: bloco 4 (20/12/2026, em andamento)

24 carnes, peixes, frutas e verduras (P171 a P201, com buracos), sem marca e comparados pelo preço do kg (abacaxi,
brócolis, cheiro-verde e couve por unidade). Links em 7 redes (Carrefour, Mambo, St Marche, Tenda, Oba, Barbosa, Pão de
Açúcar), testados com o coletor; o Santa Luzia não vende frescos pela internet (exceção). **Falta procurar no Sonda e no
Nagumo**, como no bloco 3.

- Carnes: alcatra, coxão mole, pernil sem osso, bisteca suína, músculo, lagarto, picanha, filé-mignon, fígado, cupim,
  filé de salmão.
- Frutas e verduras: banana nanica, uva sem semente (vitória), manga palmer, melão amarelo, abacaxi pérola, morango
  250 g, maracujá azedo, batata-doce rosada, mandioca descascada, brócolis ninja, cheiro-verde, couve manteiga, repolho.
- A Tenda vende banana, manga, maracujá, batata-doce e repolho por unidade, sem peso: o preço é lido, mas fica fora da
  comparação por kg (como o mamão formosa da cesta).
- Saíram por aparecer em poucas redes: costela, paleta, tangerina, melancia, pera portuguesa (a página do Carrefour
  saiu do ar), filé de merluza e filé de pescada (St Marche e Oba só têm marcas bem mais caras, acima da regra dos 40%).
- Com 80 prontos, faltam 20 produtos para os 100 (bloco 5).

## 100 produtos novos: bloco 5 (20/12/2026, em andamento)

21 produtos de mercearia, bebidas e limpeza (P202 a P226, com buracos): Toddynho 200 ml, Sprite 2 L, óleo de girassol
Liza 900 ml, Budweiser long neck 330 ml, Red Bull 250 ml, tônica Schweppes lata 350 ml, Veja Vidrex cristal 500 ml,
pipoca de micro-ondas Yoki manteiga 100 g, Nutella 350 g, gelatina Royal morango 25 g, farofa Yoki tradicional 400 g,
néctar Del Valle laranja 1 L, Coca-Cola sem açúcar 2 L, Club Social original 144 g, amendoim japonês Elma Chips 145 g,
adoçante Zero-Cal sucralose 100 ml, Listerine Cool Mint 500 ml, H2OH! limão 500 ml, cereal Nescau 210 g, barbecue
Heinz 397 g e Doritos queijo nacho 75 g. Links em 8 redes, testados com o coletor (todas as redes sem falha).
**Falta procurar no Sonda e no Nagumo.**

- Um a mais de propósito (101 no total): os que estão em 6 de 8 redes (P159, P161 e P163 do bloco 3; P218, P220 e
  P224 deste) só ficam se aparecerem no Sonda e no Nagumo. No fim, sai o mais fraco para fechar 100.
- Saíram por aparecer em poucas redes: polvilho Yoki, KitKat, Ovomaltine, cappuccino 3 Corações, Bis, chá Leão, shoyu
  Sakura, molho inglês, papel-alumínio Wyda, Bom Ar. Leite Moça, Nescau em pó e Ninho já estão na cesta.
- Oba: a página do H2OH! limão mostra o H2OH! Citrus zero; ficou nao_achado.
- Pão de Açúcar: a leitura de várias categorias seguidas na mesma aba voltava vazia; abrindo uma aba nova por categoria
  voltou ao normal (não era bloqueio: a página abre e mostra os produtos).

## Nagumo dos blocos 3 a 5 (21/12/2026)

54 produtos procurados na busca do Nagumo, devagar. 49 entraram (achado ou variante). Fora: P194 morango (não apareceu), P188 uva sem semente (a página não abriu), P207 água tônica (só lata de 220 ml). Variantes, comparadas pelo preço do kg: P171 alcatra com maminha, P174 pernil sem osso em cubos, P197 mandioca (a página não diz se é descascada). Falta o Sonda, que volta à coleta em 23/12.
