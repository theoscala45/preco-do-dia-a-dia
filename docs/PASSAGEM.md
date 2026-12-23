# Passagem do projeto para outra conta do Claude

Escrito em 23/11/2026, no fim da primeira fase de trabalho. Quem continuar o projeto (o Claude da outra conta) deve
ler este arquivo inteiro antes de começar, depois o `CLAUDE.md` (regras, carregado sozinho), o `README.md`, o
`DESIGN.md`, o `data/LEIAME.md` e o `docs/lista-tecnica.md`.

Tudo o que o projeto é está neste repositório. O que existia só na conta antiga (a conversa, o documento "lista
técnica" e as configurações da nuvem) está resumido aqui e em `docs/lista-tecnica.md`.

---

## 1. Para o Theo: como abrir o projeto na outra conta

1. Na outra conta do Claude, ligar o GitHub: claude.ai, Configurações, Conectores (ou Claude Code na web), conectar a
   **mesma conta do GitHub** (`theoscala45`). Se pedir, instalar o app do Claude no repositório
   `theoscala45/preco-do-dia-a-dia`.
2. Abrir o Claude Code (claude.ai/code) e começar uma sessão com o repositório `theoscala45/preco-do-dia-a-dia`.
3. Colar a mensagem da seção 2 como primeira mensagem.
4. O Claude novo vai pedir para criar um "ambiente" com a lista de sites liberados (seção 4). É só aprovar no botão.
5. Nada muda no GitHub, no site nem no cron-job.org: a coleta continua rodando sozinha toda noite, com ou sem Claude.

Não passar senhas nem códigos no chat. Os segredos ficam no cron-job.org e nos Secrets do GitHub, digitados pelo Theo.

## 2. Primeira mensagem para colar na conta nova

```
Oi! Este é o meu projeto Preço Aberto, que veio de outra conta do Claude. Antes de qualquer coisa, leia
docs/PASSAGEM.md inteiro e depois CLAUDE.md, README.md, DESIGN.md, data/LEIAME.md e docs/lista-tecnica.md.
Estou na etapa de mexer no site (o visual): eu digo o que quero mudar, muitas vezes com prints, e você faz as
mudanças. O visual atual (branco com laranja e azul, início com os 3 capítulos do mapa) foi aprovado por mim; não
desfaça nada sem me perguntar.
Depois de ler:
1) proponha o ambiente da nuvem com os sites da seção 4 do PASSAGEM.md (eu aprovo no botão);
2) confira se a coleta de hoje rodou bem (data/execucoes.csv e as issues abertas no GitHub);
3) me diga em poucas linhas o que entendeu, e fique pronto para os meus pedidos no site.
Fale comigo sempre em português, simples e direto, e me mande o link do site a cada mudança.
```

## 3. O projeto em poucas linhas

- **O que é:** um site que compara quanto custa a mesma lista de 100 produtos em 10 redes de supermercado, em 25
  bairros de São Paulo, e mede a inflação dessa cesta em cada bairro contra o IPCA.
- **Site:** https://theoscala45.github.io/preco-do-dia-a-dia/ (GitHub Pages). Prévia com os preços reais:
  `?previa` no fim do endereço (vale para todas as páginas pelo menu).
- **Repositório:** `theoscala45/preco-do-dia-a-dia`, público (tem que continuar público para o Actions ser grátis).
- **Dono:** Theo, aluno do ensino médio em São Paulo. Ele instrui; o Claude escreve todo o código e os textos.
- **Custo:** zero.

## 4. Ambiente da nuvem (recriar na conta nova)

Ambiente pessoal, nome `preco-do-dia-a-dia`, rede **limitada**, com gerenciadores de pacote e servidores MCP liberados
e sem script de preparo. Sites liberados (cada um tem motivo; não acrescentar outros sem precisar):

- Redes coletadas: `www.tendaatacado.com.br`, `api.tendaatacado.com.br`, `www.atacadao.com.br`,
  `mercado.carrefour.com.br`, `bff-frontend-api.cloud.carrefour.com.br`, `www.paodeacucar.com`, `paodeacucar.com`,
  `api.vendas.gpa.digital`, `www.sondadelivery.com.br`, `sondadelivery.com.br`, `www.santaluzia.com.br`,
  `santaluzia.com.br`, `www.lojahirota.com.br`, `lojahirota.com.br`, `services.vipcommerce.com.br`,
  `services-beta.vipcommerce.com.br`, `www.marche.com.br`, `marche.com.br`, `www.stmarche.com.br`, `stmarche.com.br`,
  `www.nagumo.com.br`, `nagumo.com.br`, `www.mambo.com.br`, `mambo.com.br`, `mambodelivery.vtexassets.com`,
  `mambodelivery.vteximg.com.br`, `io.vtex.com.br`
- Candidatas estudadas (11ª rede): `www.barbosasupermercados.com.br`, `barbosasupermercados.com.br`,
  `api-barbosa.applay.tech`, `www.zaffari.com.br`, `zaffari.com.br`, `www.samsclub.com.br`, `samsclub.com.br`,
  `www.oba.com.br`, `oba.com.br`, `www.shibata.com.br`, `shibata.com.br`, `www.dia.com.br`, `dia.com.br`,
  `www.assai.com.br`, `assai.com.br`, `www.roldao.com.br`, `roldao.com.br`, `www.ricoy.com.br`, `ricoy.com.br`,
  `challenges.cloudflare.com`
- Mapa e dados públicos: `tiles.openfreemap.org`, `overpass-api.de`, `nominatim.openstreetmap.org`,
  `router.project-osrm.org`, `apisidra.ibge.gov.br`, `sidra.ibge.gov.br`, `servicodados.ibge.gov.br`, `ftp.ibge.gov.br`

A coleta de verdade roda no GitHub Actions, não na nuvem do Claude. O ambiente serve só para o Claude testar o
coletor e o site.

Para ver o site na nuvem: `python3 -m http.server 8765` na raiz e abrir com o Playwright (Chromium já instalado; para
o mapa aparecer no Chromium sem placa de vídeo, lançar com `--use-gl=swiftshader --enable-unsafe-swiftshader`).

## 5. Serviços de fora do repositório

| Serviço | Para quê | Situação |
| --- | --- | --- |
| GitHub Actions | Coleta, montagem do site, IPCA, revisão de links | Rodando. Avisos chegam por e-mail como issues |
| GitHub Pages | Publica o site | Publica a cada push em `main` e depois de cada coleta |
| cron-job.org | Dispara `coleta.yml` todo dia às 02h17 (São Paulo), porque o horário do GitHub falhou em 18 e 19/11 | Conta do Theo. Chave do GitHub chamada `coleta-cron` (Actions leitura e escrita, só este repositório), vence por volta de 30/06/2027 |
| OpenFreeMap, OpenStreetMap, OSRM, IBGE | Mapa, lojas, rotas, IPCA, renda | Grátis, sem cadastro |
| E-mail do projeto | St Marche autorizou por e-mail; pedido ao Carrefour enviado (só resposta automática) | Rascunhos em `docs/emails-para-as-redes.md` |

Nunca houve segredo no repositório. Num dia o Theo colou uma chave do GitHub no chat: ela foi apagada e trocada, e ele
foi orientado a nunca mais colar segredos.

## 6. Como as peças funcionam

**Coleta (`coletor/coletar.py`, Python com Playwright 1.49.1).** Uma classe por rede em `REDES`. Três tipos:
- *Por CEP* (Tenda): informa o CEP do bairro no site e lê cada produto.
- *Por loja* (Atacadão, Hirota, Nagumo): escolhe a loja de retirada que o site oferece para o CEP; lojas repetidas são
  lidas uma vez e copiadas. A coluna `loja` em `execucoes.csv` diz qual foi.
- *Preço único* (Carrefour, Pão de Açúcar, Sonda, Santa Luzia, St Marche, Mambo): lidas uma vez por noite, na parte
  "Unico", com `cep_id` vazio.
- Pausas entre páginas: padrão 2 a 3,5 s; Tenda 5 a 8 s (pediu calma com erro 429 em 23/11); Nagumo 8 a 12 s.
- `--refazer` lê de novo o que já está ok no dia. `robots()` trata robots.txt 404 como "tudo liberado".
- Leitores com detalhes que já deram problema: Pão de Açúcar lê o texto entre o título e "Comprar" (antes pegava o
  preço de "Veja também"); Nagumo lê o preço visível (o JSON-LD traz o preço sem promoção); Mambo espera o R$ no
  primeiro bloco de preço depois do título.

**Fluxos (`.github/workflows/`).**
- `coleta.yml`: horários 05h17, 08h17, 11h43 e 15h43 UTC (02h17, 05h17, 08h43 e 12h43 em São Paulo; os três últimos são
  reserva e só leem o que faltou). Partes: Unico, Centro, Oeste, Sul, Leste, Norte, duas de cada vez. Depois o job
  `juntar` roda `juntar.py`, `tools/atualizar_site.py`, faz o commit, pede o build do Pages e roda `alerta.py`.
- `alerta.py` só abre ou atualiza a issue "Falha na coleta" quando importa: rede bloqueada, rede inteira falhando, o
  mesmo bairro falhando em duas coletas seguidas, menos de 90% lido, ou nenhuma coleta.
- `atualizar.yml`: IPCA e pesos todo mês (dias 8 a 14), e ao salvar `data/site.txt`.
- `revisar-links.yml`: toda segunda, abre "Links para revisar".
- `agente.yml`: agente que acha links numa rede nova; precisa do secret `ANTHROPIC_API_KEY`, que não existe. Nunca usado.

**Site.** HTML estático + módulos JS em `assets/js/`. MapLibre com estilo claro em `assets/mapa-estilo.json`, GSAP com
ScrollTrigger e SplitText, Lenis.
- `index.html` + `main.js` + `mapa.js`: início com o mapa 3D preso na tela e 3 capítulos pelo scroll (25 bairros;
  rotas até a loja de cada rede; inflação), faixa de números, comparador "Monte sua lista" com o ranking das redes, e
  cartões para as outras páginas.
- `lista.html` + `lista.js` + `mapa-rota.js`: resultado da lista (loja única, duas lojas, mapa, tabela).
- `inflacao.html` + `inflacao.js`: índice do bairro contra o IPCA, por bairro, zona e renda; mapa com o nome do
  distrito ao passar o mouse.
- `metodo.html` + `metodo.js`: método e fontes, com detalhes em partes que abrem e fecham.
- `base.js`: CEP para bairro, dados guardados no navegador, `?previa`, Lenis, animações comuns. `cesta.js`: contas.

**Dados do site.** `tools/montar_site.py` gera `assets/dados.json` (exemplo ou real, conforme `data/site.txt`) e
`assets/dados-previa.json` (sempre real). Os preços reais contam a partir de `inicio=2026-11-19`. O índice usa a
mediana da variação de cada rede contra ela mesma, e o IPCA entra uma vez por mês.

## 7. Estado em 23/11/2026

**Coleta.** De 19 a 22/11 chegou perto de 100% com as reservas. Em 23/11, às 10h06 de São Paulo, estava em 89,3%, antes
das reservas do dia. Falhas daquela noite: Hirota e Nagumo em alguns bairros e o Tenda com erro 429 no C15 (o Tenda
ficou mais lento). A issue #4 ("Falha na coleta") deve fechar sozinha depois de uma noite limpa.

**Redes (10).**

| Rede | Tipo | Situação das regras |
| --- | --- | --- |
| Tenda Atacado | por CEP | liberado |
| Carrefour | preço único (captcha impede o CEP) | liberado com dúvida; pedido de acesso enviado |
| Atacadão | por loja | liberado com cuidado |
| Pão de Açúcar | preço único | liberado com dúvida |
| Sonda | preço único | liberado |
| St Marche | preço único | autorizado por e-mail |
| Santa Luzia | preço único (loja única) | liberado com dúvida |
| Hirota | por loja | liberado com dúvida |
| Nagumo | por loja | liberado |
| Mambo | preço único (igual em todas as lojas) | liberado |

**Site.** Visual claro (branco com laranja e um azul de destaque), feito com o Theo em 23/11. `data/site.txt` ainda
está com `dados=exemplo`: o site mostra preços inventados com a faixa "Dados de exemplo"; a prévia mostra os reais.

## 8. Decisões do Theo (seguir, não rediscutir)

- 19/11: plano em 4 passos: coleta pronta; visual pelo Claude Code; textos para dados reais e `dados=real`; ajustes
  finais e lançamento.
- 20/11, regras da cesta: produto lido em pelo menos 8 de 9 mercados (com 10 ou mais, em todos menos 1 ou 2); "mesmo
  produto" é mesma marca, o tamanho pode mudar, com a comparação por kg, litro ou unidade e o tamanho de cada mercado à
  mostra (produto maior custa mais); quem não cumpre é trocado por outro parecido; faltas que são escolha do mercado
  (Santa Luzia sem frescos e refrigerados online, Hirota sem higiene online) são exceção, e o site avisa.
- Mais duas redes: Mambo (feito) e Barbosa (em andamento; plano B é o Zaffari). Ele quer redes que não exijam e-mail
  pedindo permissão.
- Alertas por e-mail só para o que importa.
- Tenda: se pedir calma (429) de novo, pausar o Tenda e avisar o Theo.
- 23/11, visual:
  - Fundo claro, branco com laranja (#F26A0F), mais o azul #2448E0 nos botões e destaques.
  - O início completo, com os 3 capítulos do mapa (ele não quer o início cortado).
  - O mapa com estradas e cidades, botões + e −, a rodinha só rola a página.
  - Pontos do mapa chamados de "bairro", nunca "ponto de coleta".
  - Passar o mouse num bairro mostra o supermercado mais barato.
  - Gráfico do início com só 2 linhas (o bairro e o IPCA).
  - Ranking das redes no comparador do início.
  - Pouco texto.

## 9. O que falta, em ordem

1. **Visual:** o Theo ainda está revisando. Esperar os pedidos dele.
2. **Cesta:**
   - Trocar os produtos fracos. Pelo `data/links.csv` (achado, variante ou tamanho diferente), 24 produtos estão em
     menos de 8 das 10 redes. Refazer essa conta com as leituras reais de `data/precos/` antes de trocar; a conta
     antiga, com as leituras, dava 53.
   - Comparação por tamanho: feita e desfeita em 06/12/2026, a pedido do Theo (ele não gostou do "vende 180 g" no site).
     Os links `tamanho_diferente` continuam fora da coleta. Itens do Mambo marcados `tamanho_diferente`: P015, P053,
     P054, P058 e P059. Se voltar ao assunto, perguntar antes como mostrar o tamanho.
3. **11ª rede:**
   - O Barbosa não tem página por produto. A ideia em estudo é ler as páginas de categoria do próprio site (cartões com
     o EAN) e escolher a loja, que começa em "Taboão".
   - Atenção à regra "nada de API escondida": `api-barbosa.applay.tech` é o servidor de dados do site deles, não uma
     página normal. Decidir com cuidado e, na dúvida, ir de Zaffari.
4. **Textos e dados reais:** "12 meses" e "mês a mês" só fazem sentido com meses de dados (o índice de 12 meses só vale
   a partir de novembro de 2027). Ajustar a faixa do topo e trocar para `dados=real` em `data/site.txt`.
5. **Lançamento:**
   - Fazer a imagem de prévia para compartilhar o link, a página 404 e o teste no celular.
   - Pendências fora do código: domínio opcional, guardar o e-mail da St Marche, renovar a chave do cron-job.org.
6. **Pequeno:** no gráfico do início, as datas aparecem "nov 26 ... nov 26" enquanto só há um mês de dados.

## 10. Lições do caminho

- **Agendamento do GitHub:** o horário agendado do GitHub às vezes não dispara. Por isso existem as reservas e o
  cron-job.org.
- **Mexer em `main`:** a coleta grava em `main` de madrugada e de manhã. Sempre rodar `git pull --no-rebase origin main`
  antes de mexer e antes de cada commit. Não editar à mão os arquivos que a coleta grava.
- **Testar o coletor:** rodar numa cópia com `execucoes.csv` vazio. Senão, "já lido hoje" pula tudo.
- **`tools/gerar_tabelas.py`:** grava num caminho antigo (`/home/claude/tenda`) e falha calado. Editar `data/ceps.csv`
  direto.
- **Nominatim:** limita pedidos (429). Usar coordenadas já conhecidas.
- **Ao mexer no visual:**
  - Conferir também com `?previa` e no celular. Rede sem preço num bairro já causou erro no mapa.
  - O MapLibre grava a opacidade direto nas etiquetas das lojas; o CSS usa `!important` para a classe `on` mandar.
  - O SVG com `<title>` mostra uma caixinha preta do navegador; usar `aria-label`.
- **Com o Theo:**
  - Antes de desfazer algo que ele escolheu, perguntar com opções. Numa vez cortei o início demais e ele não gostou.
  - Ele gosta de ver o resultado. Mandar o link (e fotos quando ajudar) a cada mudança.

## 11. Jeito de trabalhar com o Theo

- Português do Brasil, simples e direto, listas curtas; barra de progresso quando ele pergunta o que falta.
- Perguntas sempre com opções clicáveis, uma marcada "(Recomendado)".
- Toda mensagem sobre mudança no site leva o link da página (e a versão `?previa` quando fizer sentido).
- Ele é exigente com o visual e manda prints com o que quer mudar; às vezes escreve rápido e irritado. Entender o
  pedido, perguntar quando houver duas leituras e não repetir o erro.
- Textos do site: sem travessão (—), sem tom de propaganda, sem citar IA na página Método, sem o nome do autor.
- Push em `main` está autorizado. Commits com as linhas de coautoria e da sessão da conta nova.

## 12. Como fazer o projeto crescer

Os passos já existem no código; o que muda é o cuidado com o tempo da coleta e com as regras do Theo.

**Mais bairros (hoje 25, cinco por zona).**
1. Nova linha em `data/ceps.csv` (próximo código, C26...), com bairro, zona, CEP e rua.
2. `python3 tools/baixar_renda.py` (faixa de renda; o nome do bairro precisa bater com um dos 96 distritos).
3. Pôr o código e o distrito em `PONTO_DISTRITO` de `tools/preparar_mapa.py` e rodar `python3 tools/preparar_mapa.py --pontos`.
4. `python3 tools/buscar_lojas_e_rotas.py pontos`, depois `rotas`, depois `python3 tools/preparar_geo.py`.
5. Trocar os "25" fixos nos textos do site e do método.
6. Custo: cada bairro novo soma uns 10 a 20 minutos de coleta por noite (o Tenda lê bairro por bairro, devagar; Atacadão,
   Hirota e Nagumo só se cair numa loja nova). A coleta já vai até umas 09h30 com as reservas, e cada parte do fluxo
   tem limite de 5 horas. Mais de 5 a 10 bairros pede rever as partes do `coleta.yml`.
7. O bairro novo começa sem histórico; o índice dele só compara a partir do primeiro dia coletado.

**Mais produtos.** O Theo decidiu que a cesta fica com 100: produto fraco é trocado, não somado. Para trocar ou, se ele
mudar de ideia, somar:
1. Linha em `data/produtos.csv` (marca e tamanho fixos, `compara_por`, `entra_no_indice`).
2. O link do produto em cada uma das 10 redes em `data/links.csv`, com o `status` certo (ver `data/LEIAME.md`). Achar
   os links é o trabalho grande: sitemap ou busca do próprio site, página por página, respeitando o robots.txt.
3. O subitem do IPCA em `SUBITEM` de `tools/baixar_ibge.py`, e rodar o script.
4. Regra: o produto tem que existir em pelo menos 8 das 10 redes.

**Mais redes.**
1. Ler o robots.txt e os termos de uso antes de tudo. Se os termos pedirem autorização, escrever o e-mail (o Theo
   prefere redes que não pedem).
2. Uma classe nova em `coletor/coletar.py`, no molde da rede mais parecida (por CEP, por loja ou preço único), e
   entrar em `REDES`.
3. Linha em `data/redes.csv` e os 100 links em `data/links.csv`.
4. Liberar o site da rede no ambiente da nuvem, para testar.
5. Testar numa cópia com `--limite` e `--redes`, depois rodar o fluxo `coleta.yml` só para ela.
6. Atualizar a tabela de redes e os textos da página Método.

## 13. Lançamento: imagem de prévia, 404 e compartilhar (23/11/2026)

- **Imagem de prévia:** `assets/og.png` (1200 x 630), citada nas meta tags `og:` e `twitter:` de todas as páginas. A fonte da imagem é
  `docs/og-fonte.html`. Para refazer: no Chrome sem janela,
  `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars --force-device-scale-factor=1 --window-size=1200,630 --virtual-time-budget=4000 --allow-file-access-from-files --screenshot=assets/og.png file://$PWD/docs/og-fonte.html`.
  As meta tags usam o endereço `https://theoscala45.github.io/preco-do-dia-a-dia/`; se um dia houver domínio próprio, trocar nas páginas.
- **404:** `404.html` na raiz (o GitHub Pages usa esse arquivo para endereços que não existem). Ela define um `<base>` por script, que vale
  `/preco-do-dia-a-dia/` no GitHub Pages e `/` em outros lugares, para os caminhos funcionarem em qualquer endereço errado.
- **Compartilhar e salvar como foto:** `assets/js/compartilhar.js`. A imagem (1080 x 1350) é desenhada num canvas no navegador, sem servidor.
  No celular abre o menu de compartilhar do sistema; no computador copia o texto com o link ou baixa o PNG. Botões no resultado do CEP
  (início) e no resultado da lista.

## 14. Novo nome: Preço Aberto (23/11/2026)

O projeto passou de "O Preço do Dia a Dia" para **Preço Aberto** (escolha do Theo). Domínios conferidos em 23/11/2026 nos cadastros oficiais
(Registro.br e Verisign): `precoaberto.com.br` e `precoaberto.com` estavam livres. Nada com esse nome na busca da web; o mais parecido é o
"Prato Aberto" (cardápios das escolas municipais de SP), de outra área. Ainda falta consultar a marca no INPI e as redes sociais.
- O nome mudou no site, nos textos, na imagem de prévia, na imagem de compartilhar e nos documentos.
- O **endereço** continua `theoscala45.github.io/preco-do-dia-a-dia` e o repositório continua com o nome antigo: renomear o repositório mudaria o
  endereço do site e quebraria o link que o cron-job.org chama toda noite. Fazer isso junto com um domínio próprio.
- O documento "O Preço do Dia a Dia: lista técnica" (Google Docs, fora do repositório) continua com o nome antigo.

## 15. Logo e endereço (23/11/2026)
- Logo escolhido pelo Theo: a cesta (opção D). Arquivos em `assets/logo/` (`cesta.svg`, `cesta-escuro.svg`, `icone.svg`, `apple-touch-icon.png`). As folhas de opções ficam em `docs/logo/` (não versionadas).
- Decisão: o endereço e o repositório continuam `preco-do-dia-a-dia` até o Theo registrar o domínio próprio (ex.: precoaberto.com.br). Trocar só uma vez, junto com o domínio. Ao trocar: renomear o repositório, atualizar o link do cron-job.org, o `<base>` do 404.html, `assets/js/compartilhar.js`, `coletor/coletar.py`, `tools/*.py`, `agente/casar.py`, `CLAUDE.md` e os links do rodapé (GitHub).

## 16. TechText na página Sobre (24/11/2026)
- Componente `TechText` do React Bits (nome em linhas tracejadas sob o cursor), convertido de React para JS puro: `assets/js/techtext.js` (função `criarTechText`). CSS no fim de `assets/css/etiqueta.css`. Usado só em `sobre.html` (`assets/js/sobre-nome.js`, faixa `#techNome`).

## 17. Seletor elástico no gráfico (24/11/2026)
- `RubberSegment` do React Bits convertido para JS puro: `assets/js/segmento.js` (`segmentoElastico`; as molas são calculadas ali, sem a biblioteca motion). Usado no seletor "Meu bairro / Por zona / Por renda" de `inflacao.html`; avisa a mudança pelo evento `segmento`. CSS no fim de `assets/css/etiqueta.css`.

## 18. CEP em caixinhas na página inicial (24/11/2026)
- `CodeSlots` do React Bits convertido para JS puro: `assets/js/codigo.js` (`criarCodigo`; molas calculadas ali). Usado só no CEP da página inicial (`main.js`): 8 caixas com o hífen depois da 5ª; o `#cep` de verdade continua no HTML (escondido com `.cep-oculto`) e guarda o valor, então `ligarCep` e o CEP salvo funcionam como antes. Acerto mostra a faixa com ✓ por ~1,3 s; CEP completo fora da capital faz os números afundarem e a mensagem de erro continua na tela. Lista e Inflação ainda usam o campo de texto comum.
- (24/11/2026) O CEP em caixinhas agora também está na Sua lista. A ligação ficou em `assets/js/cep-caixas.js` (`caixasDoCep`), usada por `main.js` e `lista.js`. Na Sua lista o botão Trocar desce para a linha de baixo (`.editor .cep-linha{flex-wrap:wrap}`). Inflação por bairro também usa (o botão Ver desce para a linha de baixo).
- (24/11/2026) Espera de 10 s só na festa do CEP certo (faíscas, anel, ✓): `espera` em `assets/js/cep-caixas.js`. O balanço do botão e os números que afundam quando o CEP é inválido acontecem em todo clique, sem espera. O CEP é conferido sempre.

## 19. Placar de letras em "Quanto cada lugar cobra" (antes "Quem cobra menos") (24/11/2026)
- `SplitFlapText` do React Bits convertido para JS puro: `assets/js/placar.js` (`criarPlacar`, aceita várias linhas que trocam juntas). CSS do componente no fim de `assets/css/etiqueta.css`. Usado só na seção `#hoje` de `index.html` (`#placar`, montado em `main.js`): linha 1 = bairro, linha 2 = preço da cesta, em ordem do mais barato ao mais caro. Só gira quando está na tela.
- Por que o preço e não o mercado mais barato: nos dados de prévia o Atacadão é o mais barato em 24 dos 25 bairros, então o placar repetiria o mesmo nome. Se isso mudar com os dados reais, dá para trocar a segunda linha.

## 20. Títulos que entram desfocados, palavra por palavra (24/11/2026)
- `BlurText` do React Bits convertido para JS puro: `assets/js/desfoque.js` (`desfocarFrases`, chamada em `iniciar()` de `base.js`). Vale para todo `[data-titulo]` (os títulos grandes, h1 e os h2 de seção), no lugar da subida linha por linha com SplitText. Roda toda vez que o título aparece na tela e volta ao início ao sair; no celular o desfoque é mais leve. As frases de apoio (`.lide`) ficaram com a entrada antiga (`data-surge`).
- O efeito de mouse do TechText na página Sobre foi tirado (arquivos `techtext.js` e `sobre-nome.js` apagados). O nome grande "Preço Aberto" que ficou parado depois foi tirado também.
- (24/11/2026) Os subtítulos (`.lide`, marcados com `data-subtitulo`) sobem linha por linha de trás de uma máscara (`subirTitulo` em `base.js`), com um pequeno atraso para vir depois do título. O desfoque dos títulos ficou mais rápido (0,65 s por palavra, 0,07 s entre palavras).
- (24/11/2026) Corrigido o título e o formulário um em cima do outro ao clicar em "Ver a cidade toda" com a página rolada: o botão agora volta ao topo antes da transição (o texto da abertura é ligado ao scroll) e os gatilhos de scroll são recalculados depois que o layout da abertura volta (`main.js`, handler de `#voltar`).
- (24/11/2026) Desfoque dos títulos: ficou em 0,65 s por palavra, 0,07 s entre palavras e 0,05 s de espera (`desfoque.js`). Uma versão mais rápida (0,5 / 0,05 / 0,03) foi testada e o Theo achou rápida demais.
- (24/11/2026) O seletor elástico (`segmento.js`) também está no filtro de grupos da página Produtos (`#pGrupos`, dentro de `.abas-rolagem`, que rola de lado em tela estreita). São os dois únicos grupos de abas do site; o resto são seletores nativos (como o de bairro) ou botões comuns.
- (24/11/2026) O título da página inicial (`data-junto`) não usa o desfoque palavra por palavra: entra inteiro, com todas as palavras juntas, saindo do desfoque, subindo um pouco e assentando (`desfocarJunto` em `desfoque.js`). Os outros títulos continuam palavra por palavra.
- (24/11/2026) O seletor elástico ficou mais rápido (`VELOCIDADE = 1.55` em `segmento.js`; já foi 1, depois 1.25): o esticar, a espera até o destaque se juntar e a mola de chegada encurtam juntos.
- (24/11/2026) A linha laranja do menu do topo usa o mesmo esticar-e-juntar do seletor elástico: `assets/js/mola.js` (`esticarBordas`), chamada em `iniciar()` de `base.js`. Como cada página é um arquivo, a animação acontece ao abrir a página nova, partindo do lugar da linha na página anterior (guardado em `sessionStorage`). Velocidade 1,55, a mesma do seletor.
- (24/11/2026) Corrigido o título da página inicial que sumia depois de um segundo: o `desfocarJunto` animava o próprio h1, que também é movido pelo scroll da abertura (`.abre > *`), e as duas animações brigavam. Agora anima um invólucro por dentro do título (`.junto`).
- (24/11/2026) Todo `import ... from './base.js'` agora leva `?v=` (e os scripts de página nos HTML também). Antes, o `base.js` ficava sem versão e o navegador podia usar uma cópia velha por até 10 minutos, o que fazia a correção do título que some demorar a aparecer. Ao mudar `base.js`, troque o `?v=` em todos os arquivos que o importam (um `grep -rn "base.js?v" assets/js` mostra todos).
- (24/11/2026) O cabeçalho (`.topo`) agora tem sempre o fundo de vidro translúcido (branco 38% com desfoque; já foi 62%, o Theo pediu mais transparente) e a linha embaixo, também no topo da página, em vez de só depois de rolar. A classe `rolou` continua, mas a aparência é a mesma (`etiqueta.css`).
- (24/11/2026) Produtos, aba "Todos": aparecem só os 5 primeiros de cada grupo (`POR_GRUPO` em `produtos.js`), com o botão "Ver os N produtos de ..." no fim de cada grupo, que escolhe o grupo no seletor. Escolhendo um grupo ou buscando, a lista continua completa.
- Página inicial, "Ver a cidade toda": o formulário do CEP não desliza mais por cima do título que cresce (some e volta no lugar); os gatilhos do scroll são medidos de novo depois das duas transições.
- Título da página inicial: efeito VariableProximity (React Bits) em JavaScript puro, `assets/js/proximidade.js`. Cada letra vai de peso 800 a 380 conforme a distância do mouse/dedo (raio 150 px); quebras de linha travadas no peso de repouso; desligado com movimento reduzido. Ligado em base.js para `[data-junto] .junto`.
- Título inicial (proximidade): cada letra mantém a largura do peso de repouso (o texto não balança) e o peso vai de 800 a 560, mais suave.
- Título inicial (proximidade): agora engorda perto do mouse (peso 800 a 900 mais contorno fino de 0,03em), sem afinar.
- Título inicial (proximidade): repouso em peso 560 e perto do mouse vai a 900 com contorno de 0,025em (como no exemplo do React Bits); largura das letras livre.
- Título inicial (proximidade): efeito mais suave, peso até 800 e contorno de 0,01em.
- Título inicial (proximidade): usa font-weight (não font-variation-settings) com a fonte do título herdada; repouso 680, perto do mouse 860 e contorno de 0,008em.
- Título inicial (proximidade): corrigido o efeito que não acontecia. A medição das quebras de linha reiniciava o peso das letras a cada mudança de largura do título; agora ela observa a seção (largura fixa) e devolve os pesos depois de medir.
- Título inicial (proximidade): intensidade menor, peso até 800 e contorno de 0,006em.
- Ideia para o futuro (não está no site): ao escolher o CEP, a câmera mergulha no bairro, o distrito pisca em laranja e sobe do chão e só depois seguem as rotas. Foi feita e desfeita em 25/11/2026; o código está no commit 6ea413d (camada 'bairro-foco' em mapa.js).
- Sua lista: o botão Compartilhar agora manda um link com os itens (lista.html?l=P001,P002,...). Quem abre soma os itens à própria lista, sem apagar o que tinha, e vê um aviso. O bairro e o CEP não vão no link.
- Sua lista, Salvar como foto: a imagem agora mostra a lista da pessoa (item, marca, tamanho e preço na loja mais barata) e o total, no lugar do ranking de lojas (desenharLista em compartilhar.js). Até 15 linhas; acima disso aparece 'e mais N itens'.
- Sua lista: total na foto centralizado na vertical da faixa laranja; aviso na página ('Salve a lista como foto no celular...') abaixo dos botões.
- Sua lista: o aviso da foto fica dentro da linha dos botões (espaço menor).
- Páginas internas (.pagina): menos espaço entre o cabeçalho e o título e entre o título e os cartões (etiqueta.css, no fim), para ver mais ao entrar. No celular vale o espaço do celular.css.
- Celular (até 860 px ou toque): os cards e as revelações ao rolar entram mais rápido e um pouco antes de chegar à tela (cards.js e base.js). No computador não mudou.
- Menu do celular: o marca-texto laranja virou um só (.menu-marca em base.js): desenha-se sob a página atual ao abrir e desliza até o link tocado; ao tocar noutra página ele chega nela e a página troca 280 ms depois.
- Celular: sem a caixa cinza do iOS ao tocar (tap-highlight transparente e texto de botões e links não selecionável, no fim de etiqueta.css). Botão Menu/Fechar: o rótulo rola e o botão afunda ao tocar; a folha do menu desce como uma cortina (clip-path) e fecha mais rápido (timeScale 1,7).
- O nome 'Sua lista' virou 'Minha lista' em todo o site (menu, títulos, textos, avisos). Em textos corridos de explicação ficou 'a lista'.
- Início no celular (celular.css): primeira tela com título, CEP e botão visíveis sem rolar (a abertura começa em 27svh e o mapa fica numa faixa curta em cima); cada cartão do mapa (.cap) sobe de baixo e fica preso no pé da tela (sticky) enquanto o mapa muda em cima. Mapa: na cena 0 o enquadramento reserva 68% da altura embaixo (mapa.js). Pendente: o estado com resultado do CEP no celular (o cartão do bairro fica abaixo da dobra e o mapa fica numa faixa pequena).
- Celular, início (decisão do Theo em 25/11/2026): mapa só para olhar (sem arrastar nem zoom); ao enviar o CEP somem o título, a frase, o CEP, o botão e a etiqueta e ficam o mapa em cima e a lista embaixo (.com-resultado em celular.css; ramos 'movel' em main.js); ao rolar, cada cartão do mapa tem 170svh de rolagem (mais tempo para olhar o mapa) e as entradas voltaram ao ritmo normal (a versão rápida do celular foi desfeita). O computador não mudou.
- Celular, fluidez e mapa (25/11/2026): no resultado do CEP o mapa fica sem inclinação e centrado no bairro (caixa espelhada em volta da origem, faixa de mapa acima da lista) e aceita arrastar e pinça (mapa.gestos); fora do resultado a página rola por cima do mapa. Para a rolagem ficar leve no celular: sem animações presas à rolagem (abertura, barra de progresso, riscos, gráfico desenha uma vez), sem o efeito de peso no título, sem a luz correndo na rota, e o mapa com no máximo 1,5 pixel por ponto.
- Celular: todos os mapas começam só para olhar (o dedo rola a página por cima: Inflação por bairro e Minha lista também); só o mapa do resultado do CEP no início aceita arrastar e pinça.
- Celular: os mapas não recebem toque (.maplibregl-map pointer-events:none em celular.css), então a rolagem é a nativa e não trava em cima do mapa; só o mapa do resultado do CEP recebe (.com-resultado #mapa). A câmera da cidade troca de cena sem voo (duração 0) e a entrada no bairro dura 0,9 s. Efeito colateral: na Inflação por bairro, no celular, o bairro se escolhe pela lista, não tocando no mapa.
- Celular, resultado do CEP: deslizar na vertical sobre o mapa rola a página (touch-action pan-y); para os lados move o mapa; dois dedos aproximam.
- Celular, capítulos do início (25/11/2026, a página travava): o mapa ao vivo é fotografado uma vez por cena (cidade, pontos, inflação; preserveDrawingBuffer só no celular) e a rolagem só troca as fotos com um esmaecer; o mapa ao vivo volta só no resultado do CEP (aoVivo em mapa.js). Se a foto falhar, segue ao vivo. Cada cartão tem uma só animação de entrada.
- Celular: nos capítulos, a seção .cap inteira recebe o toque (pointer-events:auto), então o dedo em cima do mapa rola a página; na abertura e no resultado do CEP segue como antes.
- Celular, rolagem sobre o mapa nos capítulos (de novo, 25/11/2026): depois das fotos o mapa ao vivo sai da página (#mapa.guardado = display:none), porque no iPhone a área dele segurava a rolagem mesmo invisível; o palco do mapa não recebe toque (.palco pointer-events:none). Com o resultado do CEP, o mapa ao vivo só aparece na abertura; ao rolar para os capítulos voltam as fotos.
- Celular, capítulos do início (25/11/2026, terceira tentativa, agora sem nada preso atrás): o palco do mapa deixou de ser 'sticky' no celular e rola junto com a abertura; cada capítulo ganhou a foto do mapa (img.cap-foto, recorte 100 x 86) em cima do cartão, no fluxo da página. As fotos são tiradas do mapa ao vivo ao abrir (encaixar() mede o contorno dos distritos na tela para a cidade caber mesmo com o mapa inclinado). Testado com toque simulado num Chrome de celular: o dedo em cima da foto rola a página. O mapa do resultado do CEP segue arrastável (o dedo nele move o mapa, não a página), como o Theo pediu.
- Celular, mapa que sumia (25/11/2026): o aviso de 'mudou de tamanho' (barra do iPhone aparecendo e sumindo) fazia o site refazer as fotos com o mapa já fora da página; a foto falhava e o código apagava todas as fotos e deixava o mapa escondido. Agora: refaz só se a largura da janela mudar (girar o celular), põe o mapa de volta na página antes de fotografar, e nunca apaga foto. Fotos fixas em assets/mapa/celular-{cidade,pontos,inflacao}.jpg já vêm no HTML e aparecem na hora; o mapa ao vivo troca por fotos do dia quando carrega. Para gerar de novo as fixas: abrir a página como celular (390 x 844) e salvar as fotos que ela tira.
- Celular (até 860 px), 25/11/2026, pedido do Theo: os capítulos do início não têm mais mapa (fotos tiradas; textos dos cartões com versão do celular via .so-largo/.so-estreito) e a rolagem ficou sem nenhuma entrada animada: títulos, blocos, cartões, linhas, números, etiquetas da faixa, barras e o gráfico já aparecem no lugar (base.js e main.js, 'leve'/'celularLeve'). Ficou só a entrada da abertura. O computador segue com tudo.
- Celular, primeira rolagem que parava (26/11/2026): quando a barra do navegador some na primeira rolagem, a página recalculava as posições do scroll (ScrollTrigger.refresh, chamado pela medida do primeiro capítulo e pelos eventos de fim de carga) e o iPhone perdia o embalo. No celular: a medida do capítulo não roda, o ScrollTrigger não remede no 'load' nem ao mudar a altura, e o refresh das fontes só acontece se a pessoa ainda não rolou.
- Celular, primeira rolagem depois do CEP (26/11/2026): as remedidas do scroll do fluxo do CEP (resultado, 'Ver a cidade toda') passam por remedir() em main.js, que no celular só remede se a pessoa ainda não começou a rolar. O mesmo na Minha lista.
- Celular, mapa que pulava ao abrir (26/11/2026): a abertura usa só a foto fixa assets/mapa/celular-cidade.jpg (fundo do .mapa-fotos no celular.css, presa ao alto e cobrindo a largura), com a cidade centralizada na faixa de cima. O mapa ao vivo não tira mais foto para trocar essa (a troca fazia a cidade mudar de lugar e de tamanho).
- Celular, mapa da abertura centralizado (26/11/2026): nova foto fixa (cidade centrada na largura; centro a 81 px do alto numa foto de 390 px) e posição pelo CSS: background-size 100% auto e background-position 50% calc(13svh - 20.77vw), para o centro da cidade cair no meio da faixa de mapa acima do texto em qualquer altura de celular.
- Espera (opção B, aprovada em 26/11/2026): etiqueta de gôndola que balança com os números girando. Tela inteira (.espera-tela) no HTML de todas as páginas, aparece só depois de 0,8 s e some quando a página fica pronta (html.pronto; some sozinha em 30 s se o script falhar). Selo pequeno (assets/js/espera.js, aguardar) em cima dos mapas enquanto o primeiro desenho não termina e no mapa do bairro depois do CEP, só se as ruas ainda não chegaram quando a câmera para. Vídeos das três opções e protótipo em docs/carregando (fora do Git).
- Minha lista, 'Trocas que baixam a conta' (27/11/2026, escolha do Theo): cartão abaixo do resultado com produtos parecidos da cesta (grupos fixos em PARECIDOS, cesta.js) que custam menos na loja única mais barata; só sugere se também não fica mais caro por kg, litro ou unidade, ou se resolve um item que a rede não tem. 'Trocar' troca no mesmo lugar da lista (lista.trocar); 'Trocar todas' aplica todas.
- Minha lista (27/11/2026): saiu o cartão 'Dividindo em duas lojas' (e a segunda rede no mapa). No lugar, o painel 'Trocar por mais barato', mais simples (uma linha por troca: 'Lux no lugar de Dove, R$ 1,50 a menos, Trocar') e sempre visível; sem trocas, diz 'Não tem trocas. Esta já é a lista mais barata.' Método e fontes atualizado.
- Minha lista e início: o rótulo 'Mais barato numa loja só' virou 'Mercado mais barato' (sem as duas lojas, a frase confundia); também na foto da lista.
- Minha lista, animação da troca (27/11/2026): o botão vira 'Trocado' (laranja, com um pulo), o valor economizado sobe da linha, a linha fecha e só então a troca acontece; o produto novo entra no lugar do antigo na lista da esquerda (ligarItens agora respeita a ordem) e pisca em laranja; o total rola até o valor novo. 'Trocar todas' faz o mesmo em cascata.
- Minha lista, painel da esquerda (27/11/2026): a rolagem suave da página (Lenis) segurava a rodinha do mouse e o painel não rolava; agora ele tem data-lenis-prevent e rola por dentro. Os botões 'Usar a lista básica' e 'Limpar' subiram para logo abaixo da busca.
- Minha lista: a animação da troca virou a discreta (escolha do Theo): a linha só esmaece (0,22 s) e o produto novo entra no lugar com um destaque leve; saíram o botão laranja 'Trocado' e o valor voando.
- Minha lista (27/11/2026): ao trocar, a linha esmaece e fecha devagar, e o cartão de trocas encolhe suave até a nova altura (também quando vira 'Não tem trocas'). O botão do CEP no painel passou de 'Trocar' para 'Usar este CEP'.
- Avisos (27/11/2026, versão enxuta escolhida pelo Theo): uma linha pequena e cinza (.aviso-preco) no resultado do CEP e na Minha lista, 'Preços lidos no site dos mercados em DD/MM. Na loja podem mudar.' (data da última coleta), e na Inflação, 'Conta do Preço Aberto, não é o índice oficial.' Produto e rodapé ficaram como estavam. Prévias das versões em docs/avisos (fora do Git).
- Rodapé de todas as páginas: frase nova de independência ('nenhuma rede paga, patrocina ou escolhe o que aparece aqui') e 'Antes de comprar, confira o preço na loja.'
- Página de produto: a mesma linha curta de data dos preços (#prodDataAviso) embaixo dos preços em cada mercado.
- Minha lista, cartão do mercado mais barato (27/11/2026): nome do mercado menor, preço como destaque com R$ e centavos na mesma cor do número, espaços regulares e a coluna centrada na altura do cartão (só .vencedor, no fim de etiqueta.css).
- Aviso de data (resultado do CEP, Minha lista, produto): texto mais completo, 'Preços lidos no site de cada mercado em DD/MM. Na loja o preço pode ser diferente: confira antes de comprar.'
- Espera trocada (27/11/2026, opção A): anel laranja girando em volta da cesta do logo, na tela de espera ('Carregando os preços') e no selo dos mapas. Saiu a etiqueta com números. Vídeos das opções em docs/carregando (fora do Git).
- Minha lista, cartão do mercado mais barato (de novo): rótulo em laranja escuro (#B44E08, o azul brigava com o fundo); a coluna ocupa a altura toda, com rótulo, nome e preço alinhados ao topo do quadro da direita e o aviso de data no pé, alinhado ao fim dele.
- Avisos com visual próprio (escolha do Theo): barra laranja à esquerda e a palavra 'Aviso' em cima (.aviso-preco em etiqueta.css), no resultado do CEP, na Minha lista, no produto e na Inflação.
- Rodada 1 de revisão do Theo (05/12/2026): frase do início 'Digite seu CEP e veja onde a sua lista de compras sai mais barata, perto de você.'; 'Minha lista' voltou a ser 'Sua lista' em todo o site (menu, títulos, botões, avisos; só o texto de compartilhar e a foto da lista, que falam em nome de quem compartilha, seguem 'Minha lista'); na Inflação, 'O que este índice não é' virou 'Coisas para saber sobre este índice'; a cesta do logo dá um pulinho ao abrir o site (uma vez por visita) e ao clicar em 'Preço Aberto' (a página troca 0,5 s depois).
- Início no computador (05/12/2026): os nomes do mapa apareciam atrás da frase da abertura e do menu. O véu branco do lado do texto vai até 68% da largura (branco puro até 34%) e o de cima ficou mais forte; as frases da abertura ganharam um contorno branco suave.
- Inflação: o título dos limites virou 'Limites e premissas do índice' (pedido do Theo, mais técnico).
- Logo (05/12/2026, opção B do Theo): a cesta virou svg no HTML de todas as páginas (.marca-cesta, com a alça separada). Ao abrir o site, uma vez por visita, ela surge crescendo, a alça balança como pêndulo e o nome aparece da esquerda para a direita (classe logo-intro posta pelo script do <head>, animação só em CSS). O pulinho ao clicar no logo continua. Vídeos das opções em docs/carregando (fora do Git).
- 05/12/2026: Início no computador: nos 3 capítulos (25 bairros, 10 supermercados, inflação por bairro) o véu branco sobre o mapa fica mais fraco (opacidade .45), para o mapa aparecer mais atrás dos cartões. Na abertura continua forte. Classe `nos-capitulos` no `<html>` (main.js, `cena`) + regra no fim de `etiqueta.css`.
- 05/12/2026: Cesta do logo (abertura): antes tocava só 1 vez por aba (sessionStorage) e começava antes da página ficar pronta, então podia acabar escondida atrás da tela de espera. Agora toca ao chegar de fora do site ou ao recarregar (script do `<head>`, por `document.referrer` e tipo de navegação) e só começa com `html.pronto`. Ao navegar pelo menu não toca. Pulinho do clique com seletor mais forte (`.topo .marca.pula`).
- 05/12/2026: Créditos do mapa (OpenFreeMap © OpenMapTiles, OpenStreetMap): agora nascem fechados, só o ⓘ aparece; o texto abre e fecha ao clicar nele. Vale para todos os mapas (`novoMapa` em mapa.js). Os créditos continuam no mapa, só ficam recolhidos.
- 05/12/2026: Seletor azul (Produtos e Inflação): o texto branco escorregava para a direita (até 20 px de um lado e 11 do outro) porque a cópia branca não tinha o `letter-spacing:-.005em` dos botões. Agora tem, e `segmento.js` dá a cada coluna do destaque a largura exata do seu botão. Margem igual dos dois lados.
- 05/12/2026: Faixa do topo (cabeçalho) no computador, ao rolar: fundo branco mais opaco, de .38 para .66 e depois .74 (o desfoque continua). No celular ela já era branca sólida.
- 05/12/2026: Produtos: título "Os 100 produtos da cesta" virou "Os 100 produtos" (escolha do Theo). A descrição para o Google continua igual.
- 05/12/2026: Sua lista: a etiqueta do topo era "Comparador · bairro Santo Amaro"; agora é "Comparador · Santo Amaro" (sem a palavra "bairro", pedido do Theo).
- 05/12/2026: Caixa "Preços do bairro X." (Sua lista e resultado do Início): com CEP ela some (pedido do Theo). Sem CEP continua o aviso "Sem CEP, a conta usa X. Digite seu CEP...".
- 05/12/2026: A caixa do bairro (`#cestaPonto`) saiu de vez, com e sem CEP (Sua lista e Início). O bairro continua na etiqueta do topo de Sua lista.
- 05/12/2026: Contato refeito (pedido do Theo): saíram "Por e-mail" e "Pelo GitHub"; "Achou um preço errado?" e "Você é de um supermercado?" subiram e ganharam 1 a 2 frases; no fim, card "Mande uma mensagem" (e-mail + mensagem) que envia pelo Web3Forms (form "Preço Aberto (Contato)" na conta do Theo, chave pública em `texto.js`, `CHAVE_WEB3FORMS`; 250 mensagens/mês grátis; isca `botcheck` contra robôs). Privacidade atualizada (seção "Formulário de Contato", lide e Serviços de fora; data 05/12/2026).
- 05/12/2026: Contato: título do formulário "Mande uma mensagem" virou "Mande uma mensagem para nós" (Theo quer deixar claro para quem vai). E-mails do Web3Forms caíam no spam do Gmail; resolvido com filtro do Theo pelo assunto "Preço Aberto: mensagem pelo site" (não mudar esse assunto em `texto.js`).
- 05/12/2026: Contato, layout A (escolha do Theo): no computador, textos à esquerda e o card do formulário à direita, visível ao abrir e acompanhando a rolagem (`.pg-contato`, `.bloco-form`, fim do etiqueta.css). No celular continua um embaixo do outro. "formulário abaixo" virou "formulário desta página".
- 05/12/2026: Contato trocou para a opção C1 (Theo não gostou da A): os dois textos em cima, lado a lado (`.contato-duas`); o card do formulário embaixo; no fim, "Perguntas comuns" com 4 perguntas que abrem (sugerir produto, pedir mercado ou bairro, quando chega a resposta, o que acontece com o e-mail). Largura 960px. No celular tudo empilhado.
- 05/12/2026: Contato: título "Fale com o projeto" virou "Fale com a gente" (escolha do Theo); card do formulário mais alto (padding 36px, caixa de mensagem com 240px; 200px no celular; o Theo testou 320px e achou grande demais).
- 05/12/2026: Contato: título do card voltou a "Mande uma mensagem" (escolha do Theo).
- 05/12/2026: Contato: os dois textos de cima ficaram mais curtos (1 parágrafo cada; saíram a frase do link do produto e a da coleta devagar).
- 05/12/2026: Contato, perguntas comuns trocadas (escolha do Theo): o preço é o mesmo da loja?; por que falta um produto num mercado?; posso sugerir um produto ou um mercado?; meu e-mail fica guardado?
- 05/12/2026: Contato: +3 perguntas comuns (de quanto em quanto tempo os preços mudam?; como o site escolhe o mais barato?; por que só 100 produtos?). Total 7.
- 05/12/2026: Contato, animação ao enviar (escolha do Theo depois de 5 versões em vídeo, em `docs/enviar/`): botão com rodinha "Enviando"; deu certo, fica verde com ✓ "Enviada" (0,7 s); os campos somem, um envelope pequeno aparece e voa; a confirmação "Mensagem enviada" toma o card (a linha "A resposta vai para (e-mail)" saiu em 06/12/2026, pedido do Theo), com botão "Escrever outra mensagem". Erro: volta o botão e mostra o aviso. Classes `enviando`, `enviada`, `foi` no form (texto.js + fim do etiqueta.css, keyframes `ct-*`). Menos movimento: sem voo. Testado com resposta simulada do Web3Forms (nenhum e-mail real enviado).
- 06/12/2026: Contato: botão "Enviar mensagem" da largura do card, com o aviso do e-mail centralizado embaixo dele (computador e celular).
- 06/12/2026: Contato aceita mensagem de qualquer tamanho (só bloqueia vazia); antes pedia 5 letras.
- 06/12/2026: comparação por tamanho. O coletor passa a ler os links `tamanho_diferente`; `tools/montar_site.py` converte o preço para o tamanho da cesta (preço do kg, litro ou unidade, com o tamanho tirado do nome da página) e grava `tamanhos` no JSON. Produto e lista mostram o tamanho de cada mercado; Método explica. P021 no Pão de Açúcar (integral) virou `nao_achado`.
- 06/12/2026: página do produto mostra o preço do kg, do litro, do rolo ou da unidade embaixo de cada mercado (some quando a cesta já é 1 kg, 1 L ou 1 unidade).
- 06/12/2026: comparação por tamanho desfeita a pedido do Theo (coletor, montar_site, links, Método e lista voltaram como antes). Ficou só o preço do kg, litro ou unidade embaixo de cada mercado na página do produto (classe `.por-medida`).
- 06/12/2026: busca do mais barato no mapa do início trocada pela ideia B (etiquetas riscadas, sem cartão): rotas juntas, cada loja com o preço, riscadas da mais cara à mais barata; etiquetas procuram lugar livre (arrumar() em mapa.js, --dx/--dy no CSS). Protótipos e vídeos em docs/busca/ (não versionado).
- 07/12/2026: busca no mapa do início: etiquetas das perdedoras descem e somem (classe `eliminada`, sem risco); o lugar de cada etiqueta é decidido uma vez e não muda (escolherEtiquetas); aparecem quantas couberem sem cobrir outra, a mais barata sempre. Caminho laranja = ideia 4 do Theo: pinta por cima da rota cinza da mais barata (a mesma do começo) e depois o mapa gira devagar (caminho() em mapa.js). Sem giro com movimento reduzido.
- 07/12/2026: brilho na chegada: quando a linha laranja chega na mais barata, chegada() em mapa.js põe um anel e 7 faíscas (`.chegada-brilho`, dentro da marca, antes da etiqueta para ficar atrás dela) e a etiqueta dá um pulinho (classe `chegou`). Dura menos de 1 s. Nada disso com movimento reduzido. Não usar o nome `.faisca`: já é das faíscas do botão do CEP.
- 08/12/2026: rotas encostam nos pontos: a rota da rua terminava na rua (até ~70 m da loja). ligar() em mapa.js corta a rota no lugar da rua mais perto do ponto de saída e da loja (nos primeiros/últimos 400 m, pulando vaivém) e emenda um trecho reto até o ponto. O degradê da rota inteira para em 2 (não 0.9999), senão a pontinha final ficava sem cor.
- 08/12/2026: cards de números no celular: as etiquetas do início (faixa-numeros, main.js) e os cards `.resumo .cartao` / `.numeros .cartao` (produto, inflação, 404; ligarCards({ alvos: ETIQUETAS, umaVez: true }) em cards.js) também entram no celular, mas uma vez só (não zeram ao sair da tela), para a rolagem seguir lisa. O resto do celular continua sem animação ao rolar.
- 08/12/2026: aviso do topo da Inflação (`.aviso-preco` com `data-depois`) fica escondido até entrar, 0,8 s depois, logo após o subtítulo (base.js); antes ele aparecia antes de tudo.
- 08/12/2026: gráfico "Mês a mês" no celular (gráfico estreito, < 720 px): sem caixa flutuante por cima. Tocar/arrastar mostra a linha-guia com o mês no alto (`.guia-mes`) e a legenda passa a mostrar a alta até aquele mês (azul, classe `no-mes`); tocar fora volta ao último mês (mostrarMes/esconderMes em inflacao.js). No computador continua a caixa ao lado.
- 08/12/2026: mapa da Inflação no celular não recebia toque (celular.css põe `.maplibregl-map{pointer-events:none}` em todos os mapas desde 25/11). Agora `#mapaInfl{pointer-events:auto}`: tocar escolhe o bairro e mostra a dica por 3,5 s; arrastar continua rolando a página (dragPan e pinça seguem desligados nele). inflacao.js e mapa-rota.js passaram a importar a mesma versão de mapa.js que o início.
- 08/12/2026: mapa da Inflação no celular agora anda com o dedo: dragPan e pinça (sem girar) ligados em inflacao.js, com setMaxBounds (cidade + 35% de lado, 15% em cima/embaixo) para não se perder. Tocando nele a página não rola; rola tocando fora. O teste automático (CDP) não entrega eventos de dedo ao mapa: o arraste foi conferido com mouse em tela estreita.
- 08/12/2026: toque no mapa da Inflação sem falhar: o toque é reconhecido pelos eventos touchstart/touchend do próprio mapa (até 14 px de tremida e 650 ms), sem depender do clique do navegador, e procura o distrito num quadrado de 20 px em volta do dedo (escolherEm em inflacao.js). clickTolerance 8.
- 08/12/2026: mapa da Inflação no computador: o distrito sob o mouse ganha borda branca, fio escuro e fica um pouco mais escuro (camadas `sob-mouse*`, destacar() em inflacao.js). Ideia 1 de 4 mostradas ao Theo (as outras: foco, levanta, mesmo preço; vídeos em docs/busca/destaque-*.mp4, fora do git).
- 08/12/2026: testado e desfeito a pedido do Theo: destacar o distrito tocado no celular. O destaque fica só no mouse do computador.
- 08/12/2026: mapa da Inflação escolhe um distrito só (computador e celular): `estado.distrito`, contorno preto só nele (filtroEscolhido), rótulo e linha do gráfico com o nome do distrito (nomeAqui) e "Preços de X." quando os preços vêm de outro bairro. Lista, CEP e ranking marcam o distrito do próprio bairro (distritoDe; Jardim Íris → Pirituba, Planalto Paulista → Moema). Só o bairro fica guardado, não o distrito. Contorno preto fino (1,2 px de longe, 2 px de perto), pedido do Theo.
- 08/12/2026: no celular (hover: none) a dica não flutua mais sobre o mapa da Inflação: o lugar escolhido (nome, alta, "Preços de X") aparece logo abaixo do mapa em `#mapaToque`, preenchido em escolher() e sempre visível. No computador a dica flutuante continua. Atenção: o iPhone manda um "mousemove" falso depois do toque; por isso o mousemove do mapa só age com `(hover: hover) and (pointer: fine)`. O teste por CDP não reproduz esse mousemove falso.
- 08/12/2026: no celular as animações ao rolar começam mais cedo e duram menos (pedido do Theo). Em `aparecer.js`, até 860 px, a folga de baixo do observador cai para um terço (-12% vira -4%). Cards (cards.js) e etiquetas da faixa (main.js) com timeScale 1,4 e 1,35 e atrasos menores; o desenho do gráfico da Inflação dura 65%. Os imports de aparecer.js agora levam `?v=`.
- 08/12/2026: etiqueta da cesta média (página inicial): o preço começa a rolar aos 0,15 s da queda (antes 0,5 s). zerarTag agora usa `zerarRolagem()` (base.js), que zera também o valor guardado da rolagem; antes, da segunda vez em diante o preço ficava em 0 e pulava para o valor final sem rolar.
- 08/12/2026: mapa sob demanda (pedido do Theo: site mais leve e rápido). O MapLibre (JS e CSS) saiu do HTML de index, inflacao e lista; `mapa.js` baixa os dois com top-level await na primeira vez que é importado (o CSS entra antes do CSS do site). Página inicial: `mapa` virou uma fachada que guarda cena, CEP escolhido e gestos até o mapa chegar (`abrirMapa()`); no computador o mapa baixa logo, em paralelo; no celular (foto da cidade, `.mapa-fotos` do HTML) só ao tocar no campo do CEP ou ao escolher um bairro. Em mapa.js, com CEP antes do mapa pronto, a foto fica até o load. Inflação e Lista: o mapa baixa quando chega a uma tela de distância (aoAparecer com margem 100% embaixo); na Lista, `pedirMapa()` repete o último pedido de rota quando o mapa chega.
- 08/12/2026: aviso quando os preços não carregam. `carregar()` (base.js) espera até 25 s; se o fetch falha ou volta com erro, `naoCarregou()` transforma a tela de espera em aviso ("Não conseguimos carregar os preços.", texto do Theo) com o botão "Tentar de novo" (recarrega) e a página para ali. CSS em etiqueta.css (`html.falhou`). Antes a tela sumia em 30 s e a página ficava vazia.
- 09/12/2026: avisos do CEP (pedido do Theo). `ligarCep()` (base.js) lê o que está nas 8 caixinhas (`campo.dataset.caixas`, gravado em cep-caixas.js) e diz o erro certo: nada digitado, caixinha vazia no meio, "Falta N número(s) no CEP. Complete e tente de novo." ou "Esse CEP fica fora da cidade de São Paulo." (textos do Theo). O zero do começo só é posto em CEP de 7 números vindo do preenchimento automático e se com ele o CEP cai na capital; nas caixinhas nunca (antes 04533-05_ virava 00453-305 e dava "fora da capital", e 2000-000_ era aceito como 02000-000). O aviso de erro virou uma caixa vermelha clara com "!" (`.cep-msg.erro`, estilo.css), nas três páginas. Não usar `:empty`/`:not(:empty)` em texto que muda pelo JS: o Safari do iPhone não reavalia e a caixa não aparecia (corrigido no mesmo dia). Na página inicial o aviso fica no meio entre o botão laranja (5 px de borda embaixo, afunda ao apertar) e o card da cesta: `.abre > .cep-form .cep-msg.erro`, margem 31 px no celular e 19 px no computador (pedido do Theo). O chacoalho do botão saiu de main.js para `chacoalhar()` em cep-caixas.js e agora vale também na Lista e na Inflação.
- 09/12/2026: busca de produtos tolerante (pedido do Theo). `buscar(produtos, consulta)` em base.js serve às quatro buscas (Início e Lista via `ligarBusca` em cesta.js, Produtos, Produto): palavra por palavra em qualquer ordem, no nome, marca e tamanho; começo de palavra; hífen como espaço; "5 kg" = "5kg"; outros nomes (`OUTROS_NOMES`: bolacha, massa, pasta de dente, mussarela...); um erro de digitação (dois em palavras de 8+ letras). Se algo casa sem erro, só isso aparece; o grupo (limpeza, carnes) só entra se nada casar. Mensagem nova: "Não achamos esse produto. Confira como escreveu ou tente outra palavra."; na Lista, "Esse produto já está na sua lista.". Todos os imports de cesta.js agora levam o mesmo `?v=`.
- 09/12/2026: busca, 2ª rodada (simulação de 50 pessoas e 400 pesquisas pedida pelo Theo; antes 48 falhavam, depois 2). Em `buscar()`: número só gruda em unidade ("5 quilos" = "5kg", "2 litros" = "2l"; antes "tipo 1 Tio João" virava "1tio"); número por extenso; mais nomes populares em `OUTROS_NOMES` (miojo, farofa, catchup, toddy, danone, bombril, baygon, bife, peixe, filé de frango) e palavras de embalagem ignoradas (caixinha, lata, dúzia); se nenhum produto tem todas as palavras, vale o que tem a maior parte (pelo menos metade, pesando o tamanho da palavra) e a lista vem com `.parcial` (as páginas mostram "Não achamos exatamente isso. Estes são parecidos"); "com X"/"sem X" exclui o contrário; erro de digitação só com a 1ª letra certa e 5+ letras (4 letras: só letras invertidas); 1 letra devolve null (não filtra). Teclado: `ligarSetas()` em cesta.js (Enter escolhe a 1ª, setas, Esc), usada na Lista, Início e Produto; em Produtos, Enter fecha o teclado. A classe do aviso é `.parecidos` (`.dica` já é a caixinha do mapa).
- 09/12/2026: revisão profunda, passo 1 de 6 (plano aprovado pelo Theo: 1 conta justa na Lista, 2 supermercado e atacarejo separados, 3 diferença em reais, 4 aviso de produtos faltando, 5 "seu mercado" com estrela, 6 seção no Método; um de cada vez, foto antes de publicar, pouco texto à vista no celular, explicação atrás de um toque). Passo 1: `calcular()` em cesta.js usa a conta do mapa. Régua = mediana do item entre as redes que o vendem no ponto; `fator` = soma dos preços da rede / soma das réguas, nos itens que ela tem e que 3+ redes vendem; item que falta entra no `total` como régua × fator (`soma` = só os preços reais). Rede com menos da metade da lista tem `entra: false` e fica no fim. Antes vencia quem tinha menos faltas (na Lista básica de Pinheiros o St Marche, o mais caro, ganhava). A dupla de lojas usa a mesma estimativa. Texto: "Faltam N itens nesta rede. O total inclui uma estimativa deles."; Método atualizado.
- 09/12/2026: passo 2 (1ª parte): supermercado e atacarejo separados. `ATACAREJOS` (atacadao, tenda), `tipoDe(rede)` e `GRUPOS` em base.js. No resultado do CEP (`escolher()` em main.js), `#redesLista` virou um `div` com dois `.grupo-redes` (h3 + `ol.redes`), cada um com o seu "mais barata" e o "+ R$" contra o mais barato do grupo. O "?" (`.ajuda`) ao lado de "Atacarejos" abre a frase explicativa, que começa fechada (o Theo pediu pouco texto à vista). `redesNoPonto[i].melhorPor` guarda o mais barato de cada tipo; a dica do mapa e o texto de Compartilhar usam os dois. Faltam: a Lista, "Hoje na cidade", a foto do Salvar como foto e o laranja do mapa ao escolher bairro.
- 09/12/2026: passo 2 (2ª parte): `calcular()` devolve `melhorPor` (o mais barato de cada tipo entre as redes que entram). Na Lista e no card "Sua lista" do Início, o total grande é o do supermercado mais barato (rótulo "Supermercado mais barato"), com a linha `.outro-tipo` "Atacarejo mais barato: X, R$"; "Contra o supermercado mais caro" compara só supermercados; trocas, rota, compartilhar e foto seguem o supermercado. "Total em cada rede" (Lista), "Sua lista em cada mercado" (Início) e "Hoje na cidade" (agora "Mercados") vêm em dois grupos (`.grupo-titulo`); em "Hoje na cidade" os bairros contam a mais barata do seu grupo. No card "Sua lista", item sem preço no mercado mostra só "—" (o Theo não quer o texto "indisponível" e preferiu o traço a esconder o item). A caixa "Em duas lojas" ainda pode juntar supermercado e atacarejo. Sal Cisne: o Carrefour não vende pela internet (busca do site, 09/12; anotado em links.csv).
- 09/12/2026: o aviso "Faltam N itens nesta rede. O total inclui uma estimativa deles." saiu do texto vermelho e foi para dentro do card de Aviso (pedido do Theo): na Lista, como primeira `.aviso-linha` do `#vAviso`, antes da data (`#vFalta` saiu); no card da lista do Início, `#totFalta` virou `.aviso-preco`, depois da linha do atacarejo.
- 09/12/2026: passo 3 (diferença em reais): nos rankings "Total em cada rede" (lista.js) e "Sua lista em cada mercado" (main.js, `desenharRanking`), embaixo do preço vem "+ R$" contra o mais barato do grupo (o 1º mostra "mais barato" em laranja); os itens que faltam foram para baixo do nome. O resultado do CEP já tinha o "+ R$" desde o passo 2.
- 09/12/2026: passo 4 ("Como calculamos"): embaixo dos rankings da Lista (`#vComoLinha`) e do Início (`#rankNota`) há o link "Como calculamos os itens que faltam", que leva para `metodo.html#itens-que-faltam`; só aparece se falta item em algum mercado que entra na disputa. O Theo não quis explicação aberta na tela (nem no Aviso, nem em caixa azul embaixo): ela mora na seção nova 06 do Método, "Como os mercados são comparados", com exemplo em 4 passos (números redondos). As seções seguintes do Método viraram 07 a 09. O passo 6 pode completar essa seção.
- 09/12/2026: passo 5 ("seu mercado"): estrela (`.estrela`, helpers `meuMercado`, `estrela`, `ligarEstrelas`, `contraMeu` em cesta.js) em cada linha de "Total em cada rede" (Lista) e "Sua lista em cada mercado" (Início). Guarda a rede em `pdd:meu`, só no navegador; tocar de novo desmarca. Uma linha de dica em cima do ranking. Com mercado marcado: na Lista, a linha "Contra o seu mercado" no cartão de cima (contra o mais barato do mesmo grupo); no Início, "Seu mercado: X, R$ N a mais" embaixo do total. Muda sem redesenhar as barras.
- 09/12/2026: avisos: o "Faltam N itens nesta rede..." saiu da Lista e do Início (os rankings já mostram quantos faltam em cada mercado). O aviso da data ("Preços lidos no site...") foi para o fim do cartão de cima da Lista, em letra pequena (`.nota-foto`), sem a barra laranja.
- 09/12/2026: a caixa "Em duas lojas" (que tinha ficado no card do Início depois de sair da Lista em 27/11) saiu; a conta `dupla`/`vale` e `ECONOMIA_MINIMA` foram apagadas de cesta.js. O site compara só uma loja.
- 09/12/2026: passo 6 (fim do plano de 6 passos): a seção 06 do Método, "Como os mercados são comparados" (`#comparar`), ficou completa: o que é o total, "Quando um mercado não tem um produto" (`#itens-que-faltam`, exemplo em 4 passos) e "Grupos, diferenças e o seu mercado" (`#grupos-e-seu-mercado`, um `dl.contas` com supermercados e atacarejos, diferença em reais, quem fica de fora, contra o mais caro e seu mercado). Saiu o "Comparador de lista" repetido de dentro de "Pesos, IPCA, trocas e mapa do início". A Privacidade cita o mercado da estrela entre o que fica no navegador.
- 09/12/2026: resultado do CEP em dois grupos também no mapa e na foto. Mapa (`mapa.js`): `venc` = a mais barata de cada grupo (vem de `valores.vencedoras` em main.js; `valores.tipo` dá o tipo); as duas etiquetas ficam (`.melhor`), as duas rotas se pintam juntas, supermercado em laranja e atacarejo em azul (`AZUL`, classe `.azul`; o Theo pediu azul no lugar de roxo). Com duas, o mapa não gira depois (girando, uma etiqueta saía da tela) e tem mais margem (`margem()`; `venc` é declarado antes dela). Resultado: legenda `#resLegenda` ("Supermercados e atacarejos são comparados à parte. Por isso o mapa tem duas cores:"), bolinha de cor nos títulos dos grupos e o atacarejo mais barato da lista em azul. "Salvar como foto" do CEP (`desenharCartao`): dois grupos (linhas `{grupo}`), destaque "Supermercado mais barato", barra do atacarejo mais barato azul e rodapé "A mesma cesta em 8 supermercados e 2 atacarejos" (antes dizia 100 produtos).
- 09/12/2026: celular com "reduzir movimento": não há fotos do mapa (`FOTO` falso em mapa.js), mas a foto da cidade que vem no HTML (`.mapa-fotos`) ficava por cima do mapa ao vivo para sempre, e o resultado do CEP parecia a cidade de longe. Agora, com o mapa pronto, `.mapa-fotos` ganha `.fora` quando `FOTO` é falso.
- 10/12/2026: o link "Como calculamos os itens que faltam" (embaixo dos rankings da Lista e do Início) saiu, pedido do Theo. A explicação continua no Método (`#itens-que-faltam`), sem link para ela nessas páginas.
- 10/12/2026: no card da lista do Início, o "Seu mercado" (estrela) virou uma caixinha (`#totMeu`, `.meu-caixa`) embaixo do total grande: nome e total do seu mercado numa linha, e embaixo "R$ N a mais que o X" (o mais barato do mesmo grupo) ou "É o supermercado mais barato". O Theo quis que dê para ver quanto custa no mercado de sempre; o total grande continua o do mais barato.
- 10/12/2026: saiu a frase "Do mais barato ao mais caro, para a mesma cesta." do resultado do CEP (`#resSub`), pedido do Theo.
- 10/12/2026: estrela do "Seu mercado" amarela (`--amarelo` #FFC21A, contorno #D99A00). Ao marcar, gira 144° crescendo e solta um anel e 10 bolinhas (`festejar` em cesta.js, classes `.gira` e `.faiscas`, 0,6 s). Com "reduzir movimento", só muda a cor. Pedido do Theo: animação bem visível.
- 10/12/2026: card de cima da Lista refeito (pedido do Theo: estava poluído à direita e vazio embaixo). Saiu o `dl.fatos`; agora `dl.comparar` (à direita, dois quadros: "Contra o seu mercado" e "Contra o supermercado mais caro", número grande) e `dl.onde` (faixa embaixo: Bairro e Loja mais próxima, alinhados às duas colunas). Sem estrela, o quadro do seu mercado fica tracejado (`.sem-meu`) com o botão "Escolher meu mercado" (`#vEscolher`), que abre "Total em cada rede".
- 10/12/2026: primeira visita (nada em `pdd:lista`): a lista já começa com a lista básica (`criarLista(dados, { exemplo })` em cesta.js; quem limpou tem `[]` e fica vazia; visita por link `?l=` começa só com os itens do link). Sem CEP, faixa azul `.aviso-bairro` ("Exemplo com os preços da Bela Vista...") com o botão "Digitar meu CEP" (`#vSemCep` na Lista, `#cupomSemCep` no cupom do Início), que leva às caixinhas do CEP (`cepCodigo.foco()`). Escolha do Theo entre 3 opções.
- 10/12/2026: quadros da Lista com o nome no título: "Contra o seu mercado favorito: X" (`#vMeuRot`) e "Contra o supermercado mais caro: Y" (`#vEcoRot`); embaixo "cobra R$ N por esta lista". Dois-pontos em vez de traço (regra sem travessão), escolha do Theo.
- 10/12/2026: mapa do Início mais rápido (pedido do Theo). Um script no `<head>` do index.html, só no computador ou com "reduzir movimento" (no celular a cidade é foto), já pede no começo `maplibre-gl.js`, `mapa.js` (modulepreload, com `?v=`), `mapa-estilo.json` e abre a conexão com tiles.openfreemap.org. A entrada do mapa caiu de 1,8 s para 0,8 s. Medido: mapa visível ~1,4 s antes. Ao trocar a versão, o `?v=` desse script também muda (o sed pega).
- 10/12/2026: página de estatísticas só do Theo (`estatisticas.html`, fora do menu, noindex; `?exemplo` mostra dados inventados). Banco no Supabase (projeto novo `preco-aberto`): rodar `supabase/preco-aberto.sql` no SQL Editor, criar a conta do Theo em Authentication e inserir em `dono`. O contador anônimo (`assets/js/contagem.js`, importado por base.js) só envia no github.io e quando `SUPABASE_URL` e `SUPABASE_CHAVE` (anon/publishable, nunca a secret) estão preenchidos; o navegador do Theo fica marcado (`pdd:dono`) e não conta. Eventos: pagina, cep (só o bairro), item, basica, troca, estrela, foto, compartilhar, produto, mensagem. O Contato manda pelo Web3Forms e também grava em `mensagens`; vale se um dos dois der certo. Números da coleta vêm de `data/execucoes.csv`. Privacidade atualizada (contagem anônima, Supabase, 12 meses). Ainda falta o Theo criar o projeto e mandar URL e chave.
- 10/12/2026: Supabase ligado. Projeto `preco-aberto` (região East US, Ohio; a Privacidade diz que os dados ficam nos EUA), endereço e chave publishable em `assets/js/contagem.js`. SQL rodado, conta do Theo criada e posta em `dono`, cadastro de contas novas fechado. Testado com a chave pública: grava, mas não lê, não muda e não vê o resumo.
- 10/12/2026: estatísticas sem a parte "Números da coleta" (pedido do Theo); o "Copiar resumo" também ficou sem a linha da coleta.
- 10/12/2026: tela de entrar das estatísticas ocupa a página (classe `entrando` no body esconde o título; cartão grande com a cesta) e a página carrega `etiqueta.css`, então o botão Entrar e os outros ganham a tecla laranja 3D do site (sobe com brilho, afunda ao apertar; parado com reduzir movimento).
- 10/12/2026: conserto. Os botões Compartilhar e Salvar como foto apareciam "NaN": a marca da contagem (`data-conta`) era a mesma dos números que sobem contando. Agora a contagem usa `data-evento`.
- 10/12/2026: conserto. "Escolher meu mercado" (Lista) às vezes não rolava e parava com o 1º mercado atrás do menu fixo: o scrollIntoView brigava com o Lenis. Agora usa `irPara` (Lenis), espera o details abrir e para logo abaixo do menu. `irPara` chama `lenis.resize()` antes de rolar.
- 10/12/2026: ajuste do mesmo botão: o alvo da rolagem desconta o deslocamento da animação de entrada (data-surge) do painel, que ainda podia estar no meio; o painel para 16 px abaixo do menu.
- 10/12/2026: botão "?" dos atacarejos (Início) virou tecla clara 3D de 30 px, com área de clique 10 px além do círculo (`::before`); sobe no hover (só mouse), afunda no clique e fica azul afundado enquanto a explicação está aberta. O hover laranja geral de `button:hover` não pega mais nele no celular.
- 10/12/2026: o aviso "Preços lidos no site de cada mercado em DD/MM..." saiu do card de cima da Lista (`#vAviso`), a pedido do Theo. Continua no Início (`#resAviso`) e no Produto.
- 10/12/2026: transição do "Ver meu bairro" no celular sem travar. Montar o mapa ao vivo trava a tela (até 1,6 s com CPU 4x mais lenta) e acontecia no meio da transição. Agora, no celular (`soFoto`), tocar no CEP só baixa os arquivos (`baixarMapa`: preload do maplibre e do estilo, modulepreload do mapa.js); o mapa é montado 1,8 s depois de escolher o bairro (`montarDepois`) ou após 4 s parado no CEP (`seParado`). A foto da cidade se desfaz por cima do mapa ao vivo (`.mapa-fotos.fora` com transição em celular.css) e o título, o CEP e a linha de cima saem com fade.
- 10/12/2026: estrela com animação também ao desmarcar (`soltar` em cesta.js, classe `.solta`): encolhe com meio giro para trás, um anel amarelo se fecha e o amarelo se esvazia (0,46 s). Vale para a clicada de novo e para a antiga quando outra é marcada. Com reduzir movimento, só a cor.
- 10/12/2026: entradas ao rolar mais rápidas (pedido do Theo). `aoAparecer` divide a folga de baixo por 2,5 no computador (no celular continua por 3); blocos `data-surge` 0,55 s (era 0,9), `data-fila` 0,4 s (era 0,6), cards com `timeScale` 1,6 (celular 1,8) e atraso 0,05 por card, títulos `data-titulo` 0,45 s com passo 0,04, subtítulos 0,6 s começando em 'top 95%'. O import do desfoque.js deixou a versão fixa antiga e segue a do site.
- 10/12/2026: mapa do Início depois do CEP (pedido do Theo). Disputa com todas as lojas com rota no quadro (`linhasDoBairro`), etiquetas menores no celular, lugares mais longe com fio (`.fio`), e o lugar de cada etiqueta deixa livres os pontos das lojas seguintes: 5 a 7 mercados no celular, 6 a 7 no computador. No celular o mapa do resultado não se mexe (`gestos` vazio, sem `pointer-events` no #mapa) e o veredito usa `enquadrarCelular`: só os dois caminhos, na faixa acima do card, girando o mapa quando o caminho fica maior, com lugar para o nome do bairro. As etiquetas vencedoras evitam as rotas (`daRotas`) e o bairro (peso 40); o fio não cruza o bairro. Conserto: o span da etiqueta agora é achado por `caixaDaEtiqueta` (antes `firstElementChild`, que virava o brilho da chegada e impedia o ajuste final no computador).
- 11/12/2026: tirado o fio das etiquetas do mapa do Início (o Theo achou o traço sem sentido). Toda etiqueta fica colada no ponto dela (até 16 px); a disputa mostra 4 a 6 mercados no celular e 6 a 7 no computador.
- 11/12/2026: no celular, o mapa do resultado do CEP anda só para os lados com um dedo (`deslizar` em mapa.js; `touch-action: pan-y` em `#mapa.desliza`, então para cima e para baixo a página rola) e aproxima com dois dedos. Desvios das rotas: `tools/buscar_lojas_e_rotas.py desvios` grava em rotas.json outro caminho quando o supermercado e o atacarejo mais baratos dividem ruas; mapa.js e main.js (`kmNoMapa`) já usam, o arquivo novo vai quando a busca terminar.
- 11/12/2026: celular, 'Ver meu bairro' com zoom na hora (pedido do Theo: o mapa demorava para aproximar). vooDaFoto (main.js) anima a própria foto da cidade (transform, roda fora do JavaScript) até o bairro, já no tamanho do enquadramento das lojas; FOTO_H é a conta que leva longitude e latitude ao ponto da foto (refazer se a foto celular-cidade.jpg mudar). O mapa ao vivo é montado 1 s depois do toque (antes 1,8 s), desenha embaixo da foto (chegarDoVoo em mapa.js, com a fila do bairro pausada), volta para a câmera do fim do voo (comoAFoto), a foto some em 0,25 s e a câmera segue até as lojas.
- 11/12/2026 (substitui o zoom da foto, que o Theo achou pixelado e sem fluidez): no celular o mapa ao vivo é montado ao tocar no campo do CEP e fica embaixo da foto da cidade, com a câmera igual à foto (comoAFoto em mapa.js, naTela/FOTO_H em main.js; preparar(true/false) ao entrar e sair do campo). Ao apertar 'Ver meu bairro', entrarDaFoto prepara o bairro embaixo da foto, a foto some em 0,25 s e o próprio mapa voa 2,6 s até as lojas (igual ao computador, curva que acelera e freia devagar).
- 11/12/2026: publicados os desvios (rotas.json, `tools/buscar_lojas_e_rotas.py desvios`): 129 caminhos por outras ruas em 22 bairros, para o supermercado e o atacarejo mais baratos não aparecerem um em cima do outro. Pares que só dividem a mesma estrada (sem outra rua razoável) ficaram como estavam. Frase nova no Método.
- 11/12/2026: etiquetas do mapa do Início (pedido do Theo: mais mercados na disputa; etiqueta não pode cobrir o caminho). lugarPara testa todas as posições a até 16 px do ponto, de 6 em 6 px. No celular: disputa com etiquetas de duas linhas (nome e preço), lojas isoladas antes das agrupadas, e o enquadramento da disputa escolhe giro/zoom com mais etiquetas (maisEtiquetas); no veredito escolhe giro/zoom em que as duas etiquetas não cobrem caminhos nem o nome do bairro (comEspaco), e ajustarVencedora pesa 6 vezes cobrir caminho. Resultado nos 25 bairros com dados reais: disputa com 5 a 9 etiquetas de 8 a 10, nenhuma etiqueta final sobre caminho.
- 11/12/2026: Contato (pedido do Theo): erro do formulário no mesmo card vermelho com ! dos outros erros (.contato-estado[data-tipo=erro]) e o botão Enviar chacoalha (ct-treme, 0,42 s); a cada tentativa errada o card entra de novo e o botão chacoalha de novo. Com movimento reduzido, só o card.
- 11/12/2026: Contato: erros do formulário no card vermelho com ! e botão Enviar chacoalhando; textos dos erros de e-mail (vazio: "Escreva o seu e-mail para receber a resposta."; incompleto: "Coloque o seu e-mail completo, como nome@exemplo.com."); exemplo do campo "Ex.: voce@exemplo.com".
- 11/12/2026: celular e teclado (pedido do Theo: o teclado cobria o campo do CEP). Novo assets/js/teclado.js, carregado por base.js e estatisticas.js: em tela de toque, quando um campo de digitar ganha foco, espera o teclado abrir (visualViewport resize, ou 450 ms) e rola só o que falta para o campo e o nome dele aparecerem abaixo do topo fixo; mostra o formulário inteiro (botão incluído) se couber; nas buscas, o campo vai para perto do topo, para as sugestões caberem.
- 11/12/2026: produto que abre a partir do card tocado (ideia do Theo). Transição entre páginas do navegador (@view-transition em estilo.css; Chrome e Safari recentes): assets/js/abrir.js marca a linha tocada (produto-card) e o nome (produto-nome) no pageswap e pula qualquer outra troca de página; o <head> de produto.html (pagereveal) põe o nome e a marca no topo antes do primeiro quadro e marca .pg-topo e o h1. Classe do-card no <html> desliga a entrada do título. Linha com fundo laranja claro cresce até o topo (0,5 s), a lista some em 0,2 s e o resto da página entra depois. Movimento reduzido: sem transição.
- 12/12/2026: três animações pequenas (escolhidas pelo Theo): as caixas com "+" (details.abre-lista) abrem deslizando com ::details-content e interpolate-size (0,28 s; sem suporte, abrem como antes); em Produtos, ao trocar de grupo, as 12 primeiras linhas sobem uma depois da outra (não ao digitar na busca); no produto, "Adicionar à sua lista" dá um pulinho, solta um "+1" e o link da lista entra deslizando. O Theo recusou duas animações grandes testadas: cupom impresso com carimbo na Sua lista e cidade em 3D na Inflação por bairro.
- 12/12/2026: animação grande escolhida pelo Theo: as 100 bolinhas no alto da página Produtos (assets/js/bolinhas.js, estilo em etiqueta.css). Cada produto é uma bolinha na cor do grupo; três botões juntam por grupo, pelo mercado que cobra menos (no bairro do CEP ou na mediana) e pela diferença entre o mais caro e o mais barato (histograma com 11 faixas; o tamanho da faixa se ajusta para 9 em cada 10 produtos caberem nas 10 primeiras). Ao trocar, as bolinhas voam (GSAP); entram caindo e quicando uma vez por visita; tocar abre o produto; com mouse, passar por cima mostra nome e preço. Recusadas pelo Theo: a corrida dos mercados na Sua lista e a comparação de dois bairros (não fazer de novo).
- 12/12/2026: as 100 bolinhas ficam só no computador (pedido do Theo). Até 860 px de largura a seção some pelo CSS (etiqueta.css) e o produtos.js nem monta as bolinhas; se a janela crescer, elas são montadas na hora.
- 12/12/2026: transição ao abrir um produto mais limpa (pedido do Theo): sem o fundo laranja (vt-fundo) e sem a linha tocada crescendo junto (o nome "produto-card" saiu de abrir.js, produto.html e estilo.css), porque deixavam um retângulo laranja e o texto antigo por baixo. Agora só o nome voa até o título; o nome pequeno some em 0,12 s e o título grande cresce sem cruzar com ele.
- 12/12/2026: Sua lista, CEP certo (pedido do Theo): no celular o cartão do mais barato fica embaixo e parecia que nada mudava. Depois da festa das caixinhas (~1,65 s; sem festa, 0,25 s) a tela desce até .vencedor, só se o nome e o preço dele não estiverem à vista (no computador não rola). irPara (base.js) sem Lenis agora rola suave (behavior smooth), salvo immediate.
- 14/12/2026: CEP vira o distrito certo (pedido do Theo: "se eu for do itaim, quero que apareça itaim, não santo amaro"). assets/ceps.json (feito por tools/preparar_ceps.mjs: CEPs do OpenStreetMap pela Overpass + contornos exatos do GeoSampa) liga ~7.800 CEPs aos 96 distritos; CEP fora da tabela usa o vizinho de número mais perto (90% de acerto no teste). base.js: lugarDoCep, lugarSalvo (quem tinha só cep+ponto guardados ganha o distrito), nomeDoLugar, bonito; guarda grava também "distrito". Os preços continuam do ponto de coleta do distrito (geo.distritos.properties.ponto) e as páginas dizem qual. IBGE CNEFE (ftp) não respondeu; dá para trocar a fonte depois. Parte 2 combinada, ainda não feita: o coletor ler a loja que atende cada distrito, sem ler a mesma loja duas vezes; conversar com o Theo antes de mexer no coletor.
- 14/12/2026: parte 2, etapa 1 (mapa das lojas). O Theo escolheu: Tenda entra, bem devagar, e começar só pelo mapa, mostrando a tabela antes de mudar a coleta e o site. data/distritos_ceps.csv (um CEP por distrito, de tools/preparar_ceps.mjs) + coletor/mapa_lojas.py (Atacadão e Nagumo: a loja que o site oferece para o CEP; Hirota: a mais perto; Tenda: 3 produtos marcadores comparados, na mesma hora, com um ponto de cada região) + fluxo mapa-lojas.yml (dia 3 de cada mês, 23h17, grupo "coleta"; de dia o Tenda às vezes iguala os preços das regiões). Grava data/distritos_lojas.csv e data/mapa_lojas_log.txt. Na coleta de 14/12: Atacadão 11 lojas nos 25 pontos, Nagumo 7, Hirota 5, Tenda 5 regiões. Etapas 2 (coleta lê cada loja do mapa uma vez) e 3 (site usa a loja do distrito) ainda não feitas.
- 15/12/2026: mapa das lojas mais robusto. Em 14/12 o GitHub pulou a rodada das 23h17; o Atacadão de dia responde "Não foi possível consultar lojas para este CEP" (de noite funciona); a referência do Tenda às vezes não abre. Agora: fila própria ("mapa-lojas"), espera a coleta terminar, para à 01h45 (--ate), rodadas agendadas só fazem o que falta nos últimos 20 dias (--so-faltando 20), referência do Tenda tenta outro ponto, para a rede após 3 distritos seguidos sem loja. Agenda: dias 3, 4 e 5 de cada mês às 23h17; primeira rodada 15/12 às 23h17 com reserva 16/12 (tirar o cron "17 2 16,17 12 *" depois). coletor/mapa_lojas_teste.txt vazio = envio de código não roda teste.
- 15/12/2026: mapas por distrito (pedido do Theo, 4 fotos). As rotas saem do distrito da pessoa, não do ponto de coleta: `tools/buscar_lojas_e_rotas.py distritos` grava `assets/rotas-distritos/<distrito>.json` (96 arquivos, rotas e desvios, partida no CEP do distrito em `data/distritos_ceps.csv`; distrito com ponto copia as rotas do ponto). O site baixa só o arquivo do distrito (`rotasDoDistrito` em base.js). Início e lista mostram o nome do distrito no mapa; o mapa da Início destaca um distrito por vez com o nome dele e "preços de X"; o mapa da inflação ganhou a divisa branca de cada distrito (números continuam os do ponto de coleta, só reais). Versão 20261215a. O cálculo leva horas no OSRM de demonstração (os desvios são a parte lenta); `pedir` agora tenta de novo quando o servidor não responde.
- 17/12/2026: mapa das lojas pronto para Hirota, Nagumo e Tenda (28 distritos com loja ou região que nenhum ponto lê: Hirota Nazaré, 7 lojas do Nagumo, uma 5ª região do Tenda na zona sul). O Atacadão recusa a coleta desde 15/12 ("Não foi possível consultar lojas para este CEP", de noite também; de um computador comum funciona); o Theo pediu para tentar até 20/12 e pausar se continuar. Parte 2, etapa 2 feita: a coleta ganhou a parte "Distritos" (`--zona Distritos`, `lojas_dos_distritos()` em coletor/coletar.py): Hirota e Tenda toda noite, Nagumo revezando 2 lojas por noite (o Theo escolheu revezar: tudo toda noite somaria 3 h). cep_id dessas linhas = nome do distrito. Etapa 3 (site usar a loja do distrito) ainda não feita. Tirado o cron temporário do mapa das lojas. No Mac, o Nagumo não abre a janela de trocar de loja (nem num ponto normal); no GitHub funciona.
- 17/12/2026: parte 2, etapa 3 publicada (versão 20261217a). dados-previa.json ganhou "distritos" (distrito -> rede -> {de: linha de um ponto ou nome do distrito lido em "extras", loja}) e "extras" (leituras da parte Distritos, até 14 dias). cesta.js: fonteDe/linhaDe/lojasDoLugar; calcular, trocas e precosDoProduto recebem o distrito; main.js: redesEm(i, d), redesNoLugar, redesDe. A nota do resultado, o cartão da Lista e a página de produto dizem que redes usam a loja do distrito. Consertado: a prévia parava de ser montada quando uma rede ficava sem preço na última noite (Atacadão desde 15/12).
- 17/12/2026: Theo escolheu o Plano 5 (Plano 1 de arrumação da coleta + 100 produtos + 3 mercados). Plano 1 feito (publicar em 18/12 de manhã, depois da coleta): `coleta.yml` com uma parte por rede (Unico, tenda, nagumo, atacadao, hirota; `--redes X --com-distritos`), todas ao mesmo tempo. `coletar_rede` não lê a mesma loja duas vezes na noite (loja esperada por `chaves_dos_pontos`: Hirota pela conta, Nagumo/Atacadão pela última loja em execucoes.csv); Tenda: 1ª leitura de cada região inteira, nos outros pontos 5 marcadores (`marcadores_tenda`) e, se baterem, repete; Nagumo lê cada loja a cada 2 noites (`REVEZAR`) e `montar_site.py` usa a leitura de até 2 dias (`DIAS_ATRAS`). Candidatos a mercados e produtos em `docs/plano5-candidatos.md` (Theo escolhe). Com 200 produtos, o Nagumo a cada 2 noites pode passar das 5 h da parte: talvez a cada 3.
- 17/12/2026: Theo escolheu os mercados do Plano 5 (Dia, Sam's Club, Oba Hortifruti) e os 100 produtos (os 120 candidatos menos os 20 sugeridos); ver o topo de `docs/plano5-candidatos.md`.
- 17/12/2026: mercados do Plano 5 confirmados: Sam's Club, Oba Hortifruti e Barbosa (o Dia não tem página de produto com preço). Resultado da conferência no topo de `docs/plano5-candidatos.md`.
- 18/12/2026: Plano 5, primeiro mercado novo: **Barbosa** entrou na coleta (preço único, navegador; 87 dos 100 produtos em `data/links.csv`; no preço do Clube Barbosa entra o preço cheio). O Sam's Club saiu (só 22 dos 100). Pendências: o texto "10 supermercados" (index, sobre, og.png) passa para 11 no lançamento; buscar as lojas do Barbosa para o mapa (`tools/buscar_lojas_e_rotas.py lojas barbosa`, depois rotas e distritos). O Oba ainda falta.
- 18/12/2026: mapa do Barbosa. 13 lojas do OpenStreetMap em `data/lojas.csv`; novo modo `tools/buscar_lojas_e_rotas.py rede <rede>` acrescenta só a rede nova em `assets/rotas.json` (lojas no fim da lista, os números das antigas não mudam) e em `assets/rotas-distritos/`, com os desvios dela com os atacarejos. `rotasDoDistrito(distrito, rotas)` em base.js tira a rota de uma loja que o rotas.json guardado no navegador ainda não tem (antes a lista do bairro quebrava). Versão 20261218a.
- 18/12/2026: Plano 5, **Oba** entrou na coleta (classe `Oba` em coletor/coletar.py, parte própria `oba` em coleta.yml). Preço por região de entrega: o coletor digita o CEP na janela da página e escolhe entrega agendada. CEP onde o site avisa que não entrega (C13, C14, C15, C18, C25) vira `sem_entrega` em execucoes.csv (exceção `SemEntrega`; não conta como falha, alerta.py ignora). 51 produtos (P046 e P052 saíram pela regra dos 40%). Mapa: 11 lojas do OSM, rotas com `buscar_lojas_e_rotas.py rede oba`. `FORA_DA_REFERENCIA = {"oba"}` em montar_site.py: o Oba não entra na mediana que compara bairros (escolha do Theo). Consertado em main.js: o quadro "Sua lista em cada mercado" quebrava num ponto sem nenhum atacarejo (Sé). Versão 20261218b.
- 19/12/2026: primeira noite do Barbosa (87/87) e do Oba (20 pontos ok com 51/51; 4 sem_entrega: C13, C14, C15, C25, e C18 teve entrega). **Atacadão pausado** (escolha do Theo, 6 noites recusando): tirado da matriz em coleta.yml; para voltar, pôr "atacadao" de novo. Nagumo: a página do arroz (P001) dá erro 500 e derrubou 3 lojas; agora ler_paginas só derruba o CEP se as 3 primeiras páginas falharem (ou se a falha for no CEP). Hirota: robots.txt deu 403 na noite de 19/12 (de dia responde 200); o Theo pediu para deixar mais uma noite e avisar se bloquear de novo.
- 19/12/2026: Plano 5, 100 produtos novos, **bloco 1** (23 produtos): `data/produtos_plano5.csv` (fora do site até os 100 ficarem prontos; aí passam para produtos.csv e mudam os textos "100 produtos" de index, sobre, produtos, produto, metodo, contato, bolinhas.js, metodo.js) e 276 linhas novas em `data/links.csv`. Detalhes no fim de `docs/plano5-candidatos.md`. Hirota recusou o navegador automático (403) de dia também: links do Hirota não procurados. Nagumo continua a cada 2 noites (conferir o tempo da parte com os produtos novos).
- 19/12/2026: **Hirota pausado** (escolha do Theo): o site recusa o navegador automático (403) de noite e de dia. Saiu da matriz em `coleta.yml`; Método avisa. Para voltar, pôr "hirota" de novo na lista `parte`. Depois de 2 dias (DIAS_ATRAS) ele some da comparação, como o Atacadão; o Método diz isso.
- 20/12/2026: Plano 5, **bloco 2** (24 produtos, P126 a P150 sem P143) em `data/produtos_plano5.csv` e `data/links.csv`; detalhes no fim de `docs/plano5-candidatos.md`. Total de produtos novos: 47.
- 20/12/2026: **Nagumo a cada 3 noites** (`REVEZAR`), porque a parte levou 4 h 30 com 2 noites; `DIAS_ATRAS` no site foi de 2 para 3; Método atualizado.
- 20/12/2026: avisos para o Theo: (1) o **Barbosa falhou inteiro** na coleta de 20/12 no GitHub ("pagina sem produto" nos 110), mas no computador de teste leu normal à tarde; (2) o **Sonda** mostrou página de bloqueio no teste da tarde, no computador de teste (na coleta da noite leu 96 de 96). Ver a coleta de 21/12 antes de mexer.
- 20/12/2026: Plano 5, **bloco 3 em andamento**: 9 produtos com links em 8 redes; faltam as linhas do Sonda e do Nagumo (ver `docs/plano5-candidatos.md`). Total de produtos novos na coleta: 56.
- 20/12/2026: Plano 5, **bloco 4 em andamento**: 24 carnes, frutas e verduras com links em 7 redes; faltam as linhas do Sonda e do Nagumo (blocos 3 e 4). Total de produtos novos na coleta: 80; faltam 20 (bloco 5).
- 20/12/2026: Plano 5, **bloco 5 em andamento**: 21 produtos com links em 8 redes. Com isso há 101 produtos novos na coleta; falta procurar os blocos 3, 4 e 5 no Sonda e no Nagumo e tirar o mais fraco para fechar 100 (ver `docs/plano5-candidatos.md`).
- 20/12/2026 (noite): **consertos antes da coleta**. (1) Coleta de reserva não lê de novo o que terminou com 95% ou mais (`terminou_bem` em `coletor/coletar.py`): o arroz do Nagumo sumiu do site e as 21 lojas eram relidas inteiras em cada reserva. (2) Redes de preço único param depois de 5 páginas seguidas sem nada lido. (3) Barbosa: a falha agora anota o título e o começo do texto da página, para descobrir por que só falha no GitHub (de 19 para 20/12 passou de 87 lidos para 0). (4) Tenda na Sé (C04): o site diz "Não localizamos nenhuma loja próxima" e só oferece retirada; agora é `sem_entrega`, como o Oba, e o Método avisa. (5) Links trocados: arroz Camil do Nagumo (link novo), presunto do Santa Luzia e Omo 1,6 kg do Mambo (saíram do site), e 6 do Carrefour que não abrem há dias. O Carrefour mudou os endereços para `/produto/...` (os antigos redirecionam) e várias páginas somem e voltam com o estoque; essas ficaram como estão. **Sonda e Nagumo (blocos 3 a 5) ficam para 21/12**, depois que a coleta mostrar que os dois aceitam as visitas.
- 21/12/2026: **coleta de 21/12 conferida; três redes pausadas** (`PAUSADAS` em `coletor/coletar.py`, regra "se bloquear, parar e avisar"). (1) **Pão de Açúcar**: 403 depois de ~100 páginas, na noite e de novo na reserva da manhã. (2) **Sonda**: página de bloqueio depois de 100 de 119. As duas passaram a ler ~190 e ~120 páginas por noite com os produtos novos do Plano 5 (cesta antiga + nova); antes liam ~90 sem problema. (3) **Barbosa**: desde 20/12 o produto não abre nos servidores do GitHub (a loja aparece "N/A"), mas abre normal no Brasil; a API do site fica atrás da Cloudflare e a página carrega a verificação Turnstile. Não contornar. Também: coleta de reserva não volta, no mesmo dia, a uma rede que bloqueou (`bloqueou_hoje`). O resto foi bem: Tenda 26 pontos ok (Sé = sem entrega), Oba ok, Nagumo 10 lojas (3 com 1 falta), Carrefour 171/175, Mambo, St Marche e Santa Luzia 100%. Busca dos blocos 3 a 5 no Sonda segue parada; decidir com o Theo como voltar.
- 21/12/2026: **escolhas do Theo** depois dos bloqueios: (1) **Pão de Açúcar e Sonda voltam na coleta de 23/12**, com pausa de 6 a 10 s entre páginas (`PAUSADAS` com data de volta); (2) **Barbosa fora da coleta** (Método avisa). Um commit do mesmo dia fez a coleta ler só os produtos do Plano 5, por engano (o Plano 5 soma 100 produtos aos 100 antigos, a cesta final tem 200); desfeito no mesmo dia, antes da coleta da noite.
- 21/12/2026: Plano 5, **Nagumo dos blocos 3 a 5 feito**: 54 linhas novas em `data/links.csv` (busca do próprio site, 8 a 12 s entre buscas, sem sinal de bloqueio; as 52 páginas escolhidas abertas uma a uma). 49 achados ou variantes; não achados: morango (não apareceu na busca), uva sem semente (a página não abriu no teste); água tônica Schweppes só em lata de 220 ml. Falta o Sonda (volta em 23/12). Cobertura em 8 redes (sem Oba e Barbosa): os mais fracos são o sabão Tixan (P159) e o cereal Nescau (P224), 5 de 8 com o Sonda ainda por buscar. A busca do Carrefour respondeu 403 ao navegador automático (21/12): não usar; as 4 páginas que sumiram (P008, P031, P036, P078) ficam como estão.
- 21/12/2026: **cesta nova fechada em 100** (escolha do Theo): saiu o sabão em pó Tixan Ypê 800 g (P159), o mais fraco (5 de 8 redes). Tirado de `data/produtos_plano5.csv` e de `data/links.csv`; os preços já lidos ficam em `data/precos/`. O cereal Nescau (P224) fica, com 5 de 8 e o Sonda por buscar.
- 22/12/2026: coleta de 22/12: **Nagumo respondeu 429** (pedidos demais) na 10ª loja (C22, 164 de 190 páginas), depois de 9 lojas ok; pausado (`PAUSADAS`) até o Theo decidir como voltar. Com os produtos novos, cada loja do Nagumo passou de 140 para 190 páginas. Resto: Tenda 25 ok + Sé sem entrega, Oba 21 ok, St Marche ok, Carrefour 170/175 (as 4 de sempre + P092), Mambo 190/191, Santa Luzia 106/108 (P046 e P166 "sem dados de produto"). Pão de Açúcar e Sonda voltam na coleta de 23/12.
- 22/12/2026: **Nagumo volta na coleta de 24/12** (escolha do Theo: menos lojas por noite): `REVEZAR = {"nagumo": 4}`, cada loja a cada 4 noites (~7 a 8 lojas por noite em vez de 10); com DIAS_ATRAS = 3 o preço de cada loja nunca passa de 3 dias. Método atualizado. Na troca de 3 para 4, algumas lojas podem ficar um ou dois dias sem preço na prévia.
- 22/12/2026: `tools/montar_site.py`: (1) redes de preço único também usam a leitura de até DIAS_ATRAS dias numa noite sem leitura (com o Pão de Açúcar e o Sonda pausados em 22/12, os dois sumiram da prévia); (2) `REDES_FORA = {"barbosa"}`: rede que saiu da coleta por escolha do Theo não entra no site. Conferência das páginas (público e `?previa`): nenhum erro no console; o CEP 01310-100 mostra o resultado normal.
- 22/12/2026: links do Carrefour que deram 404 (achados pelo sitemap do próprio Carrefour, sem a busca, que dá 403): P036 virou o de baunilha 450 g (variante, como no Santa Luzia); P078 só tem 380 ml (tamanho_diferente, fica fora, porque a comparação por tamanho foi desfeita em 06/12); P008 e P031 saíram do site (nao_achado). P092 (tomate) voltou a abrir, sem mudança. Santa Luzia P046 e P166 abrem sem dados de produto: esperar a coleta de 23/12.
- 23/12/2026: Atacadão, Barbosa e Hirota fora do site (escolha do Theo). `REDES_FORA` em `tools/montar_site.py` = {atacadao, barbosa, hirota}; o JSON leva `redes_fora`, e `lojasNoMapa()` (base.js) tira as lojas deles do mapa e da conta de lojas (274 → 200). Textos "10 supermercados" → 9 (index, sobre, og.png refeita), Método (nove redes, selos "Pausado", Tenda único atacarejo), README. Exemplo público ficou com 5 redes. Método: contagem de links só com os produtos da cesta do site. Versão 20261223a. Se o Atacadão ou o Hirota voltarem: tirar de `REDES_FORA`.
- 23/12/2026: decisão do Theo: os 200 produtos (juntar `produtos_plano5.csv` em `produtos.csv`, textos "100 produtos" → 200, og.png) entram no site no mesmo dia em que `dados=real` for ligado (item 7), na prévia e no público juntos. Motivo: os preços de exemplo só existem para os 100 antigos.
- 23/12/2026: **rede nova: Hortifruti Natural da Terra** (`hortifruti`, escolha do Theo: "uma rede só", lida por CEP como o Oba). Zaffari descartado: a loja da internet só entrega em Porto Alegre. Como funciona (classe `Hortifruti` em `coletor/coletar.py`): abre a página no naturaldaterra.com.br e digita o CEP na janela do site; "não atendemos" = sem_entrega (C01 a C04, C21 a C23); "loja ideal" = abre a mesma página no hortifruti.com.br e digita o CEP lá (não segue o botão com `?cep=`, que o robots.txt proíbe). Preço = o que a página mostra depois do CEP (`PdpProductPrice_price`; o schema.org traz sempre o preço padrão e não serve); "R$ X/Kg" = preço do quilo; sem bloco de preço e botão "Not Available" = indisponível. `por_loja = True`: a loja é o site + a região do cookie `vtex_segment` (regionId); em 23/12 eram 3 regiões: Hortifruti 859EBC (15 pontos), Natural da Terra 90EF23 (C11) e F7C800 (C12, C13). Parte própria no `coleta.yml` (~1h30). Fora do preço de referência (`FORA_DA_REFERENCIA`, como o Oba). Links: 200 linhas em `data/links.csv` (141 lidos: 63 da cesta velha, 78 da nova), achados pelo sitemap e conferidos pelo nome (ld+json). Método: linha na tabela e parágrafo. **Falta:** conferir a primeira coleta; textos "9 supermercados" → 10 quando os preços dela aparecerem na prévia; lojas do grupo no mapa (`tools/buscar_lojas_e_rotas.py`). Achado de passagem: no `Oba.ler_produto` a espera pelo preço (`wait_for_function`) tem o mesmo erro de montagem do JS que o Hortifruti tinha (a espera não acontece); não mexido porque o Oba está lendo bem.
- 23/12/2026: busca por mais mercados; **decisão do Theo: ficar com os 10** (9 + Hortifruti Natural da Terra). Conferidos e descartados: Dia (site sem loja; compra só por app/iFood), Davó e Violeta Express (loja VipCommerce como a do Hirota, recusam o navegador automático com 403), Yamauchi e Spani (403), Merqueo (Cloudflare), Chama (só iFood), Empório Santa Maria (site só de clube), Ricoy (faliu em 08/2026), Varanda (loja VTEX liberada, mas só 523 produtos gourmet: ~26 dos 200 da cesta). Opção não usada: pedir autorização por e-mail (como a St Marche) ao Davó ou ao Hirota.
- 23/12/2026: **coleta de 23/12 conferida.** Hortifruti Natural da Terra: primeira coleta ok (rodou na reserva das 08h43, por volta das 9h; 15 pontos no Hortifruti e 3 no Natural da Terra, 7 sem entrega; ~25% dos produtos indisponíveis, sobretudo carnes e alguns itens de mercearia; P146 deu 404 só no Natural da Terra). Tenda 25 ok; Mambo, St Marche e Santa Luzia completos; Pão de Açúcar voltou (186/187); Carrefour 170/172 (P176 e P198 com 404); Oba 106/109 (P016, P058 e P204 com 404). **Sonda bloqueou de novo** na página 100 (mesmo com 6 a 10 s) e **Nagumo respondeu 429 de novo** (C22, loja 057-ANELVIAR, página 137, na 2ª loja da noite). **Erro achado:** a pausa (`PAUSADAS`) não valia nas partes da coleta (tenda, nagumo, oba, hortifruti), porque elas sempre passam `--redes`; o Nagumo rodou em 23/12 por isso. Agora a pausa só é ignorada com `--mesmo-pausada`. Sonda e Nagumo ficam pausados sem data (regra: bloqueou, para e avisa) até o Theo decidir. O Método ainda diz "Liberado" para os dois.
- 23/12/2026: **Sonda e Nagumo fora** (escolha do Theo: "esquece os dois"). `PAUSADAS` sem data, `REDES_FORA` em `tools/montar_site.py` com os dois, parte "nagumo" fora da matriz do `coleta.yml`. Textos "9 supermercados" → 8 (index, sobre, og.png), Método (tabela, "Oito redes", parágrafos do Sonda e do Nagumo no passado, distritos só com o Tenda), README. Prévia: 8 redes (carrefour, hortifruti, mambo, oba, pao-de-acucar, santa-luzia, st-marche, tenda); público (exemplo): 4. Mesmo dia, testes: Hirota ainda 403; **Atacadão abre de novo** (site refeito, em new.atacadao.com.br; robots libera; mostra preço com a loja padrão Vila Maria; o coletor falha porque o jeito de escolher a loja mudou); **Extra Mercado abre** no navegador automático (em 17/12 pedia verificação); Assaí ainda 403.
