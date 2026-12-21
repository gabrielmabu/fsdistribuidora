# Diário

Uma entrada por rodada, a mais nova em cima, com a prova (comando, resultado, link pra ver).


## 2026-12-21 — Correções do dono depois do primeiro uso (Dev + Teste)

- **Pedido do dono:** "Essa rota não saiu hoje (o financeiro deve seguir com o fechamento independente da quantidade de
  águas lançadas ou conferencia para não travar o processo)"; "No fechamento do caixa de cada rota deve ter um resumo
  dos clientes com qtde de cada produto, valor da compra e forma de pagamento"; "Gerenciamento de clientes e preços,
  transferência de rota e cadastro deve ser atributo também do financeiro"; "Motorista cadastra o cliente também com o
  preço, financeiro pode editar o cadastro"; "na maioria das vezes o retorno do garrafão é igual a entrega, então repete
  automático e deixa disponível para alteração"; e "tem que dar para inativar os clientes também".
- **Regra que mudou por decisão do dono:** o teste "o caixa só fecha depois da volta conferida" saiu e entrou "o caixa
  fecha sem esperar a conferência da volta, e a rota que não saiu fecha com zero" (fechado, não entra mais pedido; a
  conferência do caminhão ainda pode ser feita). No e2e, "rota ainda na rua não fecha" virou "rota ainda na rua já pode
  fechar o caixa, com o aviso da conferência". No pedido da Dona Lourdes do e2e, o vazio agora vem 2 (igual às cheias)
  e o motorista diminui pra 1.
- **Entrou:** resumo "Clientes do dia" no caixa de cada rota; "Clientes e preços" no menu do financeiro com "Cadastrar
  cliente novo" (nome, endereço, telefone, rota, preços) e "Cadastro, rota e preço" em cada cliente; "Inativar" e
  "Reativar" (o inativo some do pedido do motorista e da lista; fica no filtro "Inativos", com o histórico e o que
  deve); o cliente novo do motorista com telefone e preço combinado; os vazios acompanham as cheias até o motorista
  mexer. Coluna nova `clientes.ativo` (vazio = ativo, pra planilha e bases antigas).

## 2026-12-21 — O site abre ligado direto na planilha (Dev)

- **Pedido do dono:** "ainda ta pedindo endereço da planilha aqui no meu celular tira isso" e, avisado de que sem
  criptografia de verdade fica inseguro, "segue inseguro mesmo mas faz oq eu pedi".
- **Entrou:** `planilha/endereco.txt` com o endereço; `npm run sistema` grava em `docs/sistema/js/modo.js`. Celular
  novo vai direto pra escolha do nome. Teste novo (falhava antes): "o sistema publicado já abre ligado à planilha, sem
  pedir o endereço no celular". O e2e da planilha continua conferindo a tela de ligar (monta o site sem endereço).
- **Achado:** o `docs/sistema` e o `docs/app` estavam montados desde 17/12, sem o cancelar, o pix que não caiu, o
  preço da tabela e o sem sinal. Remontados.
- **Erro meu:** um push foi pra `main` com o e2e vermelho (o verificar passou por um `grep`, que devolveu 0). Era o
  teste de cancelar no e2e da planilha conferindo antes do cancelamento chegar; consertado (espera a frase "foi
  cancelado") e rodado 3 vezes verde. Armadilha 2 no CLAUDE.md.

## 2026-12-21 — O que faltava pra testar na rua: cancelar, pix que não caiu, preço da tabela, regras na planilha e sem sinal (Dev + Teste)

- **Pedido do dono:** "pode fazer tudo que falta" (depois de rodar o configurar com as rotas e os preços das listas).
- **Cancelar o pedido lançado errado:** na lista do dia, cada pedido tem "Lançou errado?", que explica e cancela
  (os garrafões e o valor saem da conta do cliente; é só lançar de novo, certo). Só antes da conferência da volta,
  com o caixa aberto e sem pagamento recebido depois no escritório; o motorista só cancela da rota dele.
- **Pix que não caiu:** em "Quem cobrar", o pix a confirmar tem "O pix não caiu?": o pedido volta a ser fiado pelo
  valor todo (um lançamento negativo de pix, com a frase do porquê). O caixa da rota e o dinheiro a entregar não
  mudam; o que entrou no mês também não.
- **Preço da tabela:** o dono muda em "Clientes e preços" → "Mudar o preço da tabela". Vale para quem não tem preço
  combinado e só nos pedidos seguintes (o pedido guarda o valor do dia).
- **Regras na planilha:** o `planilha/Codigo.gs` confere de novo, linha por linha, o que cada papel grava: o
  motorista só a viagem, o pedido e o vale da rota dele (antes da volta conferida) e o cliente novo da rota; o
  conferente só as viagens; o financeiro tudo menos pessoas, rotas e preços. O lote é conferido inteiro antes de
  gravar a primeira linha.
- **Sem sinal:** no modo planilha, o pedido feito sem internet fica guardado no aparelho (cartão "pedido guardado no
  aparelho: não lance de novo") e sobe sozinho quando o sinal volta, com a data do dia em que foi feito. Se a
  planilha recusar ao chegar (a volta já conferida, por exemplo), o motorista lê o porquê e descarta.
- **Testes novos (falhavam antes):** "pedido cancelado devolve os garrafões na conta do cliente", "pedido não se
  cancela depois da conferência da volta nem com pagamento recebido depois", "pix que não caiu volta a ser cobrado",
  "preço novo vale só para os pedidos seguintes", "na planilha, motorista não grava pedido de outra rota"; no e2e,
  "planilha: pedido feito sem rede chega depois", "planilha: o motorista cancela o pedido lançado errado", "o pix que
  não caiu volta a ser cobrado" e "o dono muda o preço da tabela", tudo a 327px.

## 2026-12-17 18:10 — Entrada com o nome: senha padrão no escritório, motorista direto (Dev + Teste)

- **Pedido do dono:** "pra facilitar vamos deixar dono, financeiro e conferente com senha padrão \"fs2027\", os
  demais (os motoristas), pode deixar entrando direto sem senha" (guardado em `produto.decidido_pelo_dono.senha`).
- **Entrou:** a entrada vira "Quem está entrando?": a lista dos nomes (escritório e motoristas com a rota); a senha só
  aparece pra dono, financeiro e conferente; o aparelho lembra o último nome. Mesma regra no servidor, na
  demonstração e no `planilha/Codigo.gs` (`estado` devolve a lista sem senha; `entrar` recebe `pessoa_id` e `senha`).
  Pessoas sem campo de PIN; o primeiro acesso só pede o nome do dono. 5 senhas erradas seguem travando 1 minuto.
- **Testes:** os que conferiam o PIN (fraco, repetido, de cada pessoa) saíram junto com a regra que o dono tirou; no
  lugar, "dono, financeiro e conferente entram com a senha padrão; o motorista entra direto, sem senha", "senha errada
  não entra e cinco seguidas travam por um minuto", o motorista promovido a conferente passa a pedir a senha, e no e2e
  "o motorista não precisa de senha" e "o aparelho lembra o último nome escolhido". "motorista não abre o caixa da
  empresa" continua igual.
- **Risco anotado** em `docs/planilha.md`: a senha está no código público e o motorista entra sem senha, então a chave
  de verdade é o endereço do app da planilha.

## 2026-12-17 16:40 — Acesso por PIN, resto do polimento e o banco na planilha do Google (Dev + Teste)

- **Pedido do dono:** "termina só o desenvolvimento do app e vamos colocar o banco de dados no google sheets, servindo o
  mesmo site gratuito do github"; e "apaga os dados fictícios e preenche o máximo que puder com essas bases antigas".
- **Entrou:**
  - **Acesso por PIN** (`public/shared/acesso.js`): dono, financeiro, conferente e motorista; PIN de 4 a 6 números (sem
    1111 nem 1234), 5 erros seguram 1 minuto; o motorista só vê e lança na rota dele; cada lançamento guarda quem fez
    (`quem_id`) e as telas mostram o nome. Tela de entrar, primeiro acesso (o dono cria o PIN dele), cadastro da equipe.
  - **Polimento** da lista do juiz cego: início com a frase do que é e os 4 papéis; pedido numa linha, "Novo vale"
    secundário, botão de foto em português; saldo anterior com a data; caixa fechado e confronto com uma cor só.
  - **Clientes e preços** (`public/shared/clientes.js`, `public/js/clientes.js`): busca, sem rota primeiro, rota e preço
    combinado por cliente; o pedido usa o preço do cliente.
  - **Banco na planilha** (`planilha/Codigo.gs`, `public/js/planilha.js`, `npm run sistema` → `docs/sistema/`): o
    passo a passo do dono em `docs/planilha.md`. `docs/app/` continua a demonstração.
  - **Migração** (`scripts/migrar_bases.py`): 3 bases → 247 clientes (7 grafias juntadas), preço mais recente de
    cada um, 5.434 vendas no histórico (2026-05-02 a 2026-07-31). As bases não têm rota: todos entram sem rota.
- **Prova:** `node loop/cli.js verificar` verde; testes "motorista não abre o caixa da empresa", "planilha: dois
  celulares gravando não apagam um ao outro", e2e "a tela inicial diz o que é no topo e tem uma ação principal sem
  rolar". O caso congelado `pedido-com-vazios` agora entra com o PIN do motorista (congelado de novo: o corpo ganhou
  telefone e preços).

## 2026-12-17 10:52 — Desempenho das rotas e dos clientes (Dev + Teste)

- **Pedido do dono** (`produto.decidido_pelo_dono.gestao` e `.desempenho`): "uma visão de performance pra entender os
  indicadores de desempenho de cada rota" e "Esse desempenho tem que ser das rotas mas também tem que ser dos clientes".
- **Entrou:**
  - `public/shared/desempenho.js` (215 linhas), por `Dominio.estender`, reaproveitando `Dominio.Resultado.doPeriodo`:
    por rota no período — águas vendidas e por dia de rota, faturamento, pedidos e ticket médio, clientes atendidos,
    recebido na hora × fiado em aberto (%), vales e despesas da rota (% do faturamento), resultado (vendas − vales −
    despesas da rota), avariadas trocadas, cheias que faltaram na volta e diferença do caixa; ordenadas pelo resultado,
    com o aviso em frase da rota que destoa da média (fiado, vales ou despesas ≥ 2× a média e 1 ponto acima) e das faltas
    de carga e de caixa. Por cliente: ranking pelo faturamento (geral ou de uma rota) com águas, pedidos, ticket, dias
    desde o último pedido, fiado em aberto e há quantos dias, comodato; avisos de quem parou de comprar (dias sem pedido
    > 2× o intervalo médio dele, com 3 dias de pedido ou mais e 10 dias ou mais), fiado que cresce e comodato alto pra
    pouca compra (10 ou mais garrafões e menos da metade disso em águas no período);
  - **API** `GET /api/desempenho/rotas?de&ate` e `GET /api/desempenho/clientes?de&ate&rota` (em `saude.rotas.lista`);
  - **tela** `#/desempenho` e `#/desempenho/clientes` (e `#/financeiro/desempenho…`, `public/js/desempenho.js`):
    abas Rotas | Clientes, período em pílulas (Hoje, 7 dias, 30 dias), faixa com o resultado das 7 rotas, avisos em
    frase, uma linha por rota com o resultado e 4 números-chave; o toque abre o detalhe com os 14 indicadores
    (`details`/`summary`). Clientes: 20 no ranking e "Ver os outros", tocar no cliente ou no aviso abre a conta;
  - atalho "Desempenho" no topo do dono (Quem cobrar) e do financeiro, embaixo de "DRE do mês" e "Despesas a pagar";
  - **demonstração**: o Mercado Bom Preço (Rota 2) comprava toda semana no pix e está há 24 dias sem pedido; a Rota 5
    trocou a embreagem (R$ 6.500,00, no último dia do mês anterior, pra não virar prejuízo no mês curto da DRE) e
    destoa nas despesas da rota. Nada entra no Quem cobrar (os testes dele contam as pendências da demonstração).
  - Telas novas em `app.telas` ("Desempenho das rotas", "Desempenho dos clientes", padrão `ranking`);
    `capacidades.json`: `vendas-por-rota` vira "tem" e entra `desempenho-clientes`, as duas com prova literal.
  - Caso congelado `pedido-com-vazios` mudou de propósito (os pedidos da demonstração nova sobem o id: 1170 → 1177):
    conferido com `repetir --ver` e congelado de novo.
- **Apoio Teste** (dono, 327px, aba Clientes): a faixa dizia "1 pararam de comprar" → agora "1 parou de comprar";
  conferência nova no e2e que falhava antes (desfeito o conserto, acusa). Ampliado: teste da API do filtro por rota e
  das recusas em frase (rota 99, data inválida, período de mais de um ano).
- **Testes:** "desempenho por rota soma vendas, fiado, vales e diferenças de cada rota" e "desempenho por cliente mostra
  quem parou de comprar", com os números feitos à mão em junho de 2026; e2e "dono compara o desempenho das 7 rotas",
  "dono vê os clientes que pararam de comprar" e sem rolagem lateral a 327px, no servidor e na demonstração.
- Guia web: details-summary (não consultada nesta rodada pelo limite do plano; `details`/`summary` é Baseline).
- **Pra ver:** https://gabrielmabu.github.io/fsdistribuidora/app/#/desempenho — toque numa rota pra ver todos os
  indicadores; a aba Clientes mostra quem parou de comprar.
- **Portão:** PASSA (testes do servidor 39 → 43, conferências 93 → 104, capacidades 24.5 → 27). Rodada em
  `docs/evolucao/2026-12-17-1052-dev`.
- **Prova:** `node loop/cli.js verificar` → VERDE npm test · VERDE npm run e2e ("tudo certo") · VERDE repetir · tudo verde.
- Commit desta entrada.

## 2026-12-17 10:18 — DRE do mês, Confronto da volta e padrões comuns (Dev + Designer)

- **Pedido do dono** (`produto.decidido_pelo_dono.gestao` e `.prioridade`): "ainda não temos uma tela tipo uma DRE,
  receitas e despesas para saber se deu lucro". E, no meio da rodada, o rumo corrigido pelo dono: o designer
  continua, mas pole TUDO o que está pendente na própria rodada (só volta se entrar tela nova).
- **Entrou (DRE):**
  - `public/shared/resultado.js` (181 linhas), por `Dominio.estender`: `Dominio.Resultado.doPeriodo(db, de, ate, rota)`
    soma por **competência** (a venda no dia do pedido, a despesa no vencimento, paga ou não, o vale no dia dele,
    como variável da rota) e o **caixa** (dinheiro e pix confirmado na hora, recebimentos depois na data deles,
    despesas pagas por `paga_em`, vales). Rota filtrada: só as vendas, os vales e as despesas dela. Serve já ao
    Desempenho das rotas (qualquer intervalo, qualquer rota);
  - **API** `GET /api/resultado?mes=AAAA-MM&rota=…` (também em `saude.rotas.lista`), com o mês anterior ao lado;
  - **tela "DRE do mês"** (`#/dre` do dono, `#/financeiro/dre` do financeiro, `public/js/resultado.js`): a faixa
    com o lucro grande e a frase inteira ("Lucro de R$ 120.171,10 em dezembro (o mês ainda não fechou). Em novembro,
    lucro de R$ 313.213,32."), em vermelho e "Prejuízo" quando é prejuízo; o filtro de mês (12 meses) e de quem
    (empresa toda ou uma rota); uma linha por conta na ordem do dono — Vendas Crystal, Vendas Iaiá, Receita,
    Compra de água, Margem (com % da receita), Despesas variáveis, Vales dos motoristas, Despesas fixas, Lucro — com
    o valor à direita (`.lista.com-valor`) e o mês anterior embaixo; e o caixa do mês (entrou, saiu, saldo);
  - **o topo do dono**: "DRE do mês" e "Despesas a pagar" numa fileira só, compactos, logo abaixo do título do
    Quem cobrar (saiu o botão do fim da lista); o financeiro tem a mesma fileira no Caixa das rotas;
  - **demonstração**: dois meses de rota (o anterior inteiro e o atual até ontem), 7 caminhões de ~700 águas de
    segunda a sábado, as vendas grandes em 4 revendas por rota (os clientes da porta não mudam de extrato), um vale
    de diesel por dia, o caixa fechado batendo, e por semana a compra de água (R$ 9,00 a Crystal, R$ 7,80 a Iaiá) e
    o Simples (6%); a folha de 14 pessoas e as fixas do mês anterior. Tudo pago: o A pagar e o Quem cobrar continuam
    os mesmos. DRE de hoje: lucro de R$ 120 mil em dezembro (até 17/12) e R$ 313 mil em novembro (21% da receita);
  - o caso congelado `pedido-com-vazios` aceito de propósito (`loop congelar`): só os ids do pedido e da viagem
    mudaram (90 → 1170), porque a demonstração agora tem o histórico.
- **Designer (polimento desta rodada, sem proposta nova):**
  - **Confronto da volta no padrão comum** (passo 1 da proposta `2026-12-17-0952-confronto-no-padrao-comum.md`): a
    faixa no topo com o resultado ("1 linha não bate: faltando 1 Crystal cheia"), verde ou vermelha; a tabela
    Linha | Esperado | Contado | Diferença com as que não batem primeiro e a diferença em palavra e ícone
    ("Falta 1", "Bate", "+1 achada na carga"); embaixo "De onde vem o esperado", com a carga da manhã e o link pros
    pedidos do dia, e as contas de cada marca como eram;
  - **Padrões comuns, passo 2**: Rotas do conferente (e do motorista) com a faixa "Na rua agora 2 de 7 · 3 sem
    carga · 2 com a volta conferida" e UMA ação por rota à direita ("Lançar carga", "Conferir", "Ver"); conta do
    cliente com a faixa (garrafões com o cliente, o que deve, quantos pedidos e o último) e o extrato em linhas
    com o saldo à direita;
  - **da lista do juiz 1859**: Caixa das rotas com a faixa do dia ("A entregar hoje") e uma ação por rota ("Fechar
    caixa" cheia na que espera o fechamento); caixa fechado com o resultado e o próximo passo no topo ("Agora:
    acertar a falta de R$ 20,00 com Wellington antes da rota de amanhã"); "Observação (opcional)" no fechamento;
    contagem da volta com o número grande, "3 de 8 campos contados" e o botão de gravar preso no alcance do polegar;
  - o que ficou da lista virou UM item "(design) Resto do polimento" logo depois dos itens do dono. O juiz cego
    desta rodada quem roda é o orquestrador, sobre a pasta `docs/evolucao/2026-12-17-1018-dev`; o "Pronto quando"
    do Confronto e do passo 2 também pede o veredito dele.
- **Guia web:** responsive-table (a 327px o mês anterior desce pra 2ª linha de cada conta, junto do valor; na
  tabela do confronto, `table-layout: fixed` com as colunas medidas).
- **Testes novos:** `test/resultado.test.js` — "DRE do mês: vendas menos custos e despesas dá o lucro" (junho de
  2026 feito à mão: receita 390,00 − água 90,00 = margem 300,00; − freio 40,00 − vale 150,00 − fixas 33.224,27 =
  prejuízo de 33.114,27; caixa: entrou 230,00, saiu 240,00, o pix só no caixa de julho), "DRE da rota: só as
  vendas, os vales e as despesas dela" (Rota 3: lucro de R$ 80,00), a demonstração com lucro e ~630 águas por
  caminhão por dia, e as recusas com frase. No navegador (`test/e2e-resultado.js`, no servidor e na demonstração):
  "dono vê o lucro do mês na DRE", a ordem das contas, a conta que fecha na tela, os valores alinhados à direita,
  "DRE sem rolagem lateral a 327px", a rota filtrada, os dois atalhos no topo sem tirar a 1ª pendência da tela,
  "financeiro abre a DRE pelo topo da tela dele", o caixa das rotas e o caixa fechado; no `test/e2e.js`, "confronto
  mostra o resultado no topo e a linha que não bate primeiro" e "rotas do conferente mostram o resumo no topo e uma
  ação em cada rota". Nenhum teste apagado nem afrouxado. `capacidades.json`: `dre` falta → tem.
- **Pra ver:** https://gabrielmabu.github.io/fsdistribuidora/app/#/pendencias — toque em "DRE do mês", no topo (e
  troque "De quem" pra Rota 3). O Confronto: https://gabrielmabu.github.io/fsdistribuidora/app/#/conferente/6
- **Prova:** `node loop/cli.js verificar` → VERDE `npm test` (39 testes, 0 falhas), VERDE `npm run e2e` ("tudo
  certo", 93 conferências), VERDE `loop repetir` ("nada mexeu"); "tudo verde". Portão: **PASSA** — "nada piorou em
  relação a 2026-12-17-0953-dev" (testes do servidor 35 → 39, conferências no navegador 81 → 93, rotas da API 15 →
  16, capacidades com prova 23.5 → 24.5). Commit desta entrada.

## 2026-12-17 09:53 — Despesas fixas, variáveis e futuras: o A pagar (Dev + Arquiteto, chamado pelo vigia)

- **Pedido do dono** (`produto.decidido_pelo_dono.despesas` e `.gestao`): "precisamos ter também despesas fixas,
  variáveis, e pagamento ou despesas futuras" / "nem vi o lançamento das despesas fixas e variáveis inclusive as
  despesas futuras que estão programadas para a gente ter previsibilidade".
- **Entrou:**
  - `public/shared/despesas.js` (192 linhas), ligado por `Dominio.estender` como `caixa.js` e `cobranca.js`, no
    servidor e na demonstração (sql.js). O `Dominio.estender` agora aceita também o `esquema` do módulo: a tabela
    `despesas` nasce com `CREATE TABLE IF NOT EXISTS` e o banco antigo ganha a tabela ao abrir;
  - **o modelo já pensado pra DRE e pro Desempenho das rotas:** cada despesa guarda a categoria e o tipo dela
    (fixa: aluguel, salários, energia, internet, contador; **custo da mercadoria**: compra de água Crystal e Iaiá,
    separada por marca pra margem da DRE; variável: combustível, manutenção, impostos/IPVA, outras), o valor em
    centavos, o **vencimento** (competência), a data em que foi **paga** (caixa), e de quem é (empresa ou uma das
    7 rotas). `Dominio.Despesas.doPeriodo(db, de, ate, rota)` já devolve as do mês pra DRE somar;
  - **a fixa que repete todo mês**: ao lançar, a do mês seguinte já fica programada (dia 31 cai no último dia do
    mês curto); ao abrir o A pagar, a série se completa até o fim dos próximos 30 dias, sem repetir
    (`UNIQUE (origem_id, vencimento)`) — sem tarefa agendada;
  - **API**: `GET /api/despesas` (o a pagar, com filtro empresa ou rota), `POST /api/despesas`,
    `POST /api/despesas/:id/pagamento` (a baixa, com a data); as duas rotas novas em `saude.rotas.lista`;
  - **tela "A pagar"** (`#/despesas` pro dono, `#/financeiro/despesas` pro financeiro; o botão "Despesas a pagar"
    em Quem cobrar e no Caixa das rotas): a faixa do resumo no topo (total até o fim dos 30 dias, quantas vencidas,
    a semana, os 30 dias e o que já está programado depois), e três listas em linhas — **Vencidas, Esta semana,
    Próximos 30 dias** — com o total de cada uma; cada linha diz quando vence em palavras ("venceu há 3 dias",
    "vence em 12 dias (29/12)") e tem UMA ação, "Pagar", que abre a data (hoje) e confirma;
  - **"Lançar despesa"**: descrição, categoria (select agrupado: Fixas, Custo da mercadoria, Variáveis), valor,
    vencimento, de quem é (empresa ou a rota) e "Repete todo mês" (a categoria fixa já marca);
  - **demonstração** de uma distribuidora de 7 caminhões: energia do galpão vencida há 3 dias, troca de pneu da
    Rota 3, aluguel do galpão, compra de água Crystal e Iaiá, combustível da frota, salários, internet, IPVA das
    Rotas 5 e 7 (a da 7 depois dos 30 dias) e o contador já pago.
- **Os vales do motorista** continuam no caixa da rota: entram como despesa da rota na DRE e no Desempenho.
- **Teste:** API "despesa futura aparece a pagar até a baixa", "despesa fixa mensal gera a do mês seguinte" (os dois
  conferidos ao contrário: sem a geração da série e sem a baixa, falham), recusas com frase inteira, o a pagar da
  demonstração com o total de cada faixa e o filtro, e "um banco antigo (arquivo sem a tabela de despesas) ganha a
  tabela ao abrir"; o teste da lista de rotas da saúde agora compara os caminhos sem repetir (GET e POST
  `/api/despesas` são uma linha só) e confere que a lista não repete caminho. E2e (`test/e2e-despesas.js`, no
  servidor e na demonstração): **"dono lança despesa fixa e vê nos próximos 30 dias"**, a baixa da vencida, o
  financeiro chegando pela tela dele e as duas telas sem rolagem lateral a 327px.
- **Arquiteto (apoio):** o vigia acusou as mesmas 3 medidas da rodada de arquiteto anterior — nenhum juiz cego mediu
  desde a proposta de padrões comuns (atrito anotado). Proposta `docs/decisoes/2026-12-17-0952-confronto-no-padrao-comum.md`:
  o Confronto da volta (8 itens que não atendem, a pior tela, e os 4 só dele nenhum passo cobre) no padrão comum;
  número: juiz no Confronto 8 → ≤ 3, total nas mesmas 11 telas 43 → ≤ 38. **O passo 1 entrou na Prioridade alta
  logo depois dos três itens do dono** (despesas, DRE, desempenho das rotas), não no topo, porque o dono decidiu que
  os dele vêm primeiro. Vereditos: domínio em módulos segue aberta (passo 4 feito aqui; `dominio.js` 430, falta o
  passo 3); padrões comuns sem veredito (sem medida). Placar atualizado. `legacy-scan`: 0 achados.
- **Capacidades:** `despesas` falta → tem (prova "despesa futura aparece a pagar até a baixa"); cobertura 64% → 73%,
  essenciais 3 → 4 de 7.
- **Guia web:** `forms` (checkbox com o rótulo depois, `accent-color`, select pra lista longa, validação no envio),
  `capture-location-agnostic-data` (vencimento como dia do calendário em texto, sem fuso; o mês seguinte "aperta" o
  dia 31 no último dia — o Temporal ainda não é Baseline).
- **Pra ver:** https://gabrielmabu.github.io/fsdistribuidora/app/#/despesas — toque em "Lançar despesa" (escolha
  "Aluguel": o "Repete todo mês" já vem marcado) ou em "Pagar" na conta de energia vencida. Pasta:
  `docs/evolucao/2026-12-17-0953-dev` (print novo `12-a-pagar.jpg`).
- **Portão:** PASSA — nada piorou em relação a 2026-12-16-1924-dev (testes do servidor 30 → 35, conferências no
  navegador 71 → 81, rotas da API 13 → 15, capacidades essenciais 3 → 4; acessibilidade, toque, contraste, texto
  cortado, rolagem lateral e arquivos acima de 600 linhas 0).
- **Prova** (`node loop/cli.js verificar`, commit desta entrada):

```
VERDE — npm run e2e
  ok — demonstração: financeiro também abre as despesas a pagar
  ok — nenhum erro de JavaScript na página
  tudo certo
VERDE — node loop/cli.js repetir
  IGUAL — pedido-com-vazios
  nada mexeu
tudo verde
```

## 2026-12-16 19:24 — Troca de água avariada no cliente (Dev + Produto)

- **Pedido do dono** (`produto.decidido_pelo_dono.avariadas`): "Água baixa e verde pode ser identificada no ato da
  entrega do cliente, onde é substituída na hora por uma boa que está na carga, ou na carga, essa volta no carro e
  ambas devem passar pela conferência no final da rota".
- **Entrou:**
  - no **Novo pedido** do motorista, atrás de um toque, "Troca de água avariada (baixa ou verde)": Crystal baixa,
    Crystal verde, Iaiá baixa, Iaiá verde. **A troca não é venda**: não cobra e não mexe no comodato (saiu um
    garrafão cheio da marca, voltou um da mesma marca). A boa sai da carga ("No caminhão" desconta) e a avariada
    volta no caminhão. Pedido só de troca é aceito (sem cobrança); a linha do pedido diz "Trocou avariada: …";
  - na **conferência da volta**, o resumo mostra "Avariadas trocadas nos clientes (voltam no caminhão)" antes de
    contar; o **confronto** mantém o total cheio = saída − vendidas e separa as avariadas pelas duas origens:
    "Avariadas trocadas nos clientes (lançadas nos pedidos)" e "Avariadas achadas na carga (contadas − trocadas)".
    A API dá também `esperado_boas` = saída − vendidas − trocadas. Se voltaram menos avariadas que as trocadas
    (uma boa no lugar), o total bate mas o confronto **não bate** ("Faltando N" na linha das achadas). As linhas de
    avariada só aparecem na marca que teve troca ou avariada;
  - **banco antigo** (arquivo `vai-e-volta.db` de antes) ganha as 4 colunas `troca_*` em `pedidos` ao abrir
    (`ALTER TABLE … ADD COLUMN`, só as que faltam);
  - **demonstração**: a Rota 6 voltou com 2 verdes Crystal trocadas nos clientes e 1 baixa achada na carga, e bate.
- **Decisão (com critério):** a origem "achada na carga" não é um campo novo pro conferente — ele conta as avariadas
  como já contava (baixa/verde) e o app tira as trocadas lançadas nos pedidos; um campo a mais na volta de ~700
  garrafões seria uma contagem a mais pra errar.
- **Caso congelado mudou de propósito:** `pedido-com-vazios` ganhou só os 4 campos `troca_*` = 0 no pedido (diff no commit).
- **Teste:** API "troca de avariada no cliente não cobra nem mexe no comodato", "a conferência espera as avariadas
  trocadas no cliente", "um banco antigo (arquivo sem as colunas da troca) ganha as colunas ao abrir" (este falha
  sem o `ALTER TABLE` — conferido ao contrário); e2e "motorista lança troca de água verde no pedido", "conferente vê
  as avariadas trocadas nos clientes antes de contar", "confronto separa as avariadas trocadas nos clientes das
  achadas na carga" e as duas de rolagem lateral a 327px.
- **Produto (apoio):** nada a mudar no estudo (cobertura 64%, essenciais 3 de 7); a troca reforça
  `conferencia-carga`, que já é "tem". A Prioridade alta segue com 5 itens abertos: nada subiu.
- **Guia web:** `forms` (fieldset com legend como primeiro filho), `content-first-noise-reduction` (a troca, que é
  exceção, atrás de um `details`).
- **Pra ver:** https://gabrielmabu.github.io/fsdistribuidora/app/#/motorista/1 — toque em "Troca de água avariada
  (baixa ou verde)" no Novo pedido; o confronto com as duas origens em #/conferente/6. Pasta: `docs/evolucao/2026-12-16-1924-dev`.
- **Portão:** PASSA — nada piorou em relação a 2026-12-16-1918-dev (testes do servidor 27 → 30, conferências no
  navegador 66 → 71; acessibilidade, toque, contraste, texto cortado e rolagem lateral 0).
- **Prova** (`node loop/cli.js verificar`, commit desta entrada):

```
  ok — nenhum erro de JavaScript na página
  tudo certo
VERDE — node loop/cli.js repetir
  IGUAL — pedido-com-vazios
  nada mexeu
tudo verde
```

## 2026-12-16 19:18 — Padrões comuns de tela e Quem cobrar compacto (Dev + Arquiteto, chamado pelo vigia)

- **Por que o arquiteto:** o vigia acusou "o juiz não melhora há 3 medidas (35 → 50 → 43)". Por tela foi 5,0 → 4,5 →
  3,9 (as medidas têm 7, 11 e 11 telas — atrito anotado), mas a queda é lenta porque as rodadas atacaram uma tela por
  vez. Em `design.juiz.por_tela` os itens que mais derrubam se repetem: ilustração em 8 telas, "nível das referências"
  em 4 (nome quebrado no meio da palavra, cartões altos), "uma cor de destaque" em 3 (selos amarelo/verde/vermelho),
  "uma ação por item" em 2. O de ícones, que entrou como conjunto em todas as telas, foi de 11 → 0 numa rodada.
- **Proposta do arquiteto:** `docs/decisoes/2026-12-16-1925-padroes-comuns-de-tela.md` — três padrões comuns usados
  em todas as telas de uma vez; **juiz 43 → no máximo 30 nas mesmas 11 telas** (3,9 → 2,7 por tela). Veredito da
  proposta de ícones do ramo: **cumpriu em parte** (ícones 11 → 0; total 50 → 43, não ≤ 28); placar atualizado.
  `legacy-scan` (public/js, public/shared, app.css): 0 achados.
- **Entrou (passo 1 da proposta + o item da fila "(design) Quem cobrar compacto"):**
  - **cabeçalho comum** `fs.cabecalho(título, apoio)`: o título e a linha de quem/quando com o caminhão do ramo
    pequeno (88px, decorativo) ao lado, em todas as telas de trabalho — rotas do motorista e do conferente, dia do
    motorista, cliente novo, conta do cliente, conferência, caixa das rotas, caixa da rota e Quem cobrar;
  - **etiqueta de situação neutra**: o ícone e a palavra em cinza, sem faixa colorida; só a diferença (falta/sobra
    de dinheiro ou de garrafão) em vermelho — a cor de destaque fica sendo só o azul;
  - **lista em linhas** nas listas com valor (pedidos, caixa das rotas, Quem cobrar): um cartão só com fio entre as
    linhas, ícone de 36px, e o nome quebrando entre palavras (`overflow-wrap: break-word`), nunca "Merca/do";
  - **Quem cobrar compacto**: o total numa faixa ("A receber" + o número grande na mesma linha; os contadores e o pix
    a confirmar embaixo), o tipo em pílulas numa fileira (radio de verdade com rótulo de 48px; o foco volta à pílula
    tocada), a rota num select ao lado do rótulo; cada pendência com o nome e "Deve R$ …" em cima, "de R$ …" e a
    situação com ícone, a rota e "(há N dias)" embaixo, e **Receber** (abre o formulário só quando tocado) ou
    **Confirmar** num botão de 48px à direita, com o nome do cliente no texto pro leitor de tela.
- **Teste:** e2e "quem cobrar mostra a primeira pendência sem rolar e 5 pendências numa tela" e "cada tela de
  trabalho tem o cabeçalho com a ilustração do ramo" (as duas falham no código de antes). Os três passos do e2e que
  escolhiam o tipo no select agora tocam a pílula (`label[for=f-tipo-…]`) — mesma conferência, nenhuma afrouxada.
  Medida honesta: a 327×740, com o botão de 48px em cada linha, cabem **3** pendências na primeira tela (a 1ª inteira
  sem rolar) e 5 numa tela de rolagem; o item pedia "5 na primeira tela" — o juiz da próxima rodada de designer diz
  se basta.
- **Guia web:** `card` (controles independentes como botões nativos, layout pelo espaço do componente),
  `content-first-noise-reduction` (o formulário secundário atrás de `details`).
- **Próximo da fila:** a troca de água avariada no cliente (pedido do dono) segue no topo; o passo 2 da proposta
  (lista em linhas e faixa de resumo nas Rotas do conferente e no extrato) entrou logo abaixo, com `(arquitetura)`.
- **Pra ver:** https://gabrielmabu.github.io/fsdistribuidora/app/#/pendencias — o total numa faixa, os filtros em
  pílulas e as pendências em linhas com o botão Receber ao lado; o caminhão pequeno no cabeçalho de toda tela
  (ex.: #/financeiro). Pasta: `docs/evolucao/2026-12-16-1918-dev`.
- **Portão:** PASSA — nada piorou em relação a 2026-12-16-1859-dev (conferências no navegador 64 → 66, toque,
  contraste, texto cortado e rolagem lateral 0).
- **Prova** (`node loop/cli.js verificar`, commit desta entrada):

```
  ok — nenhum erro de JavaScript na página
  tudo certo
VERDE — node loop/cli.js repetir
  IGUAL — pedido-com-vazios
  nada mexeu
tudo verde
```

## 2026-12-16 22:10 — Juiz cego da rodada 8 (ilustração do ramo)

- **Juiz cego** (orquestrador, como manda `loop/papeis/juiz.md`): dois juízes novos, 12 itens divididos, tira-teima com
  um terceiro: **43 não atendem** (a medição anterior, 2026-12-16-1541-dev, deu 50). `loop portao` de novo: **PASSA**.
- **Referências conferidas** (`design.referencias_visuais`): ref-1 (DBP Drive, a tela da entrega), ref-2 (mInventory,
  a contagem) e ref-3 (Ledger Book, o extrato do cliente) vieram e são telas de produto. ref-4, ref-5 e ref-6 eram as
  galerias de `design.busca.galerias` (duas buscas de imagem do Bing e uma busca do Dribbble) — páginas de resultado
  de busca e peças de propaganda, não telas: saíram (`design.busca.galerias` vazia), como o dono pediu.
- **Proposta do designer** no topo da Prioridade alta: `docs/decisoes/2026-12-16-1905-design-quem-cobrar-compacto.md`
  (tela "Quem cobrar": 7 → no máximo 3 não atende).

## 2026-12-16 19:00 — Ilustração do ramo: o caminhão com os garrafões nos respiros, e o valor à direita nas listas (Dev + Designer)

- **Entrou (passos 2 e 3 da proposta `docs/decisoes/2026-12-16-1840-design-icones-do-ramo.md`):** `public/ramo.svg`,
  uma ilustração **desenhada nesta rodada** (sem biblioteca de terceiros nem imagem embutida, nenhuma licença a citar):
  o caminhão da rota com 11 garrafões de 20L na carroceria (a fileira da frente no azul da Crystal, a de trás mais
  clara), a grade, a cabine com a gota da F.S. na porta e a gotinha da logo atrás — nas cores e no contorno escuro da
  logo (#0a56bd, #3aa6f5, #7fd8fc, #0b2545). Decorativa (`alt=""` e `aria-hidden="true"`), caminho relativo
  (funciona em `/fsdistribuidora/app/`), sempre ao lado de um texto que já diz tudo.
- **Onde aparece:** nas boas-vindas (a logo menor e o caminhão embaixo, antes da frase do que é o app); nas listas
  vazias (pedidos do dia, vales do dia, quem cobrar sem pendência) com a frase do que falta; e no caixa fechado (no
  financeiro e no aviso do motorista).
- **Listas com o valor à direita:** os pedidos do dia, o caixa das rotas e quem cobrar agora têm o **ícone da
  situação na frente** (pago, em parte, fiado, pix; ou a etapa da rota), o nome e o **valor alinhado à direita** na
  mesma linha (algarismos de largura igual), e a situação em palavras embaixo — **sem a faixa colorida** de fundo (a
  cor de destaque volta a ser só o azul; a diferença de caixa fica em vermelho no texto). O extrato do cliente não
  tem valor em dinheiro: ficou como estava.
- **Guia web:** icons e accessibility (Modern Web Guidance) — imagem decorativa com `alt=""`, SVG decorativo com
  `aria-hidden="true"`; card — a ilustração na proporção dela, sem esticar.
- **Pra ver:** https://gabrielmabu.github.io/fsdistribuidora/app/ — a tela inicial (o caminhão com os garrafões),
  Motorista > Rota 3 (lista vazia com a ilustração), Financeiro > Rota 7 (caixa fechado) e Motorista > Rota 1 (os
  pedidos com o valor à direita).
- **Apoio (designer):** referências da pasta conferidas uma a uma: ref-1 (DBP Drive, pedido), ref-2 (mInventory,
  contagem) e ref-3 (Ledger Book, extrato) são telas do produto funcionando — ficam em `design.visuais`; o print pela
  rede veio sem 403. ref-4, ref-5 e ref-6 vêm das galerias (Bing e Dribbble) e são vitrine de mockup/propaganda: não
  estão em `design.visuais`, então não há o que tirar (virou atrito). Placar: a proposta de ícones segue aberta — os
  passos 1 e 2 estão feitos, mas o juiz ainda não mediu depois deles (base 50 em 11 telas, meta ≤ 28); o juiz desta
  pasta, que o orquestrador roda, decide. Régua de plataforma lida (`form-factor-adaptation,accessibility`).
  **Proposta nova:** `docs/decisoes/2026-12-16-1905-design-quem-cobrar-compacto.md` — "Quem cobrar" é a pior tela
  (7 não atende) e não mostra nenhuma pendência na primeira tela a 327px; o passo 1 (resumo numa faixa, filtros em
  pílula, pendência em linha com fio e ação pequena) foi pro topo da Prioridade alta; número: 7 → no máximo 3.
- **Testes novos:** e2e "a tela inicial mostra a ilustração do ramo", "lista de pedidos vazia mostra a ilustração e a
  frase", "caixa fechado mostra a ilustração do ramo" e "lista de pedidos com o valor alinhado à direita e o ícone da
  situação na frente" (no servidor e na demonstração; a imagem carrega pelo caminho relativo, `alt` vazio,
  `aria-hidden`, o arquivo sem `<image`/`data:`, e todos os valores na mesma borda direita); a demonstração leva o
  `ramo.svg`; na API "a ilustração do ramo (public/ramo.svg) é SVG feito no projeto, sem imagem nem dado embutido".
- **Prova:** `node loop/cli.js verificar` → VERDE npm test (27, fail 0) · VERDE npm run e2e ("tudo certo") · VERDE
  repetir ("IGUAL — pedido-com-vazios · nada mexeu") · tudo verde. Portão: PASSA (nada piorou; testes 25 → 27,
  conferências 60 → 64). Rodada em `docs/evolucao/2026-12-16-1859-dev`. Commit desta entrada.

## 2026-12-16 19:05 — Ícones da F.S. Distribuidora: o conjunto em SVG nas 11 telas (Dev + Teste)

- **Entrou (passo 1 da proposta `docs/decisoes/2026-12-16-1840-design-icones-do-ramo.md`):** `public/icones.svg`, um
  sprite com **16 ícones desenhados nesta rodada** (sem biblioteca de terceiros, nenhuma licença a citar): garrafão
  20L, caminhão, prancheta, dinheiro, dono, pix (losango com setas, sem a marca oficial), recibo, câmera, cliente
  (casa), alerta, certo, relógio e os 4 tipos de vale (combustível, diária, almoço, reparo mecânico). 24×24, traço 2px
  de cantos redondos, `currentColor` — o azul #0a56bd da logo vem do CSS. Usados por `<use href="icones.svg#ic-…">`
  (caminho relativo, mesma origem: funciona no servidor e em `/fsdistribuidora/app/` no Pages), sempre decorativos
  (`aria-hidden="true"`, `focusable="false"`) ao lado de um texto que já diz tudo.
- **Onde aparecem:** os 4 papéis da tela inicial (caminhão, prancheta, dinheiro, dono, numa bola azul-clara); cada
  cartão de rota (motorista, conferente e financeiro) com o caminhão e o selo da etapa com o ícone dela; o resumo do
  dia; as marcas e os vazios do pedido; Pagamento (dinheiro/pix); os botões Lançar pedido, Lançar vale, Registrar
  carga, Conferir com as vendas e Fechar caixa; os tipos de vale e a foto do comprovante; as avariadas (alerta) e o
  confronto (certo/alerta); a conta do cliente; Quem cobrar (resumo, situação, confirmar pix, registrar recebimento).
  De quebra: na tabela do caixa fechado, o rótulo não espreme mais em três linhas (selo da diferença quebra em duas).
  Os itens 2 e 3 da proposta (ilustração do ramo, listas com valor à direita) ficam no backlog.
- **Guia web:** icons (Modern Web Guidance) — `<use>` com sprite externo só na mesma origem; decorativo com
  `aria-hidden` e o nome no controle; `currentColor` herdado pelo `<use>`.
- **Pra ver:** https://gabrielmabu.github.io/fsdistribuidora/app/ — a tela inicial (cada papel com o seu ícone) e
  Conferente de carga (um caminhão em cada rota e o ícone da etapa).
- **Apoio (teste):** persona "motorista com pressa": o dedo cai em cima do ícone, não do texto. Conferido no
  navegador a 327px: tocar no ícone do Pix escolhe o pix, no do Almoço escolhe o almoço, e os botões com ícone se
  chamam só pelo texto ("Lançar pedido", "Lançar vale"). Não quebrou — virou a conferência "tocar no ícone escolhe a
  opção…". Testes novos: "ícones do ramo aparecem nos papéis da tela inicial" (o `<use>` resolve: sprite pelo
  caminho relativo, símbolo existe, desenho com caixa > 0, `aria-hidden`) no servidor e na demonstração; "cada rota do
  conferente mostra o caminhão e o ícone da etapa"; e na API "o conjunto de ícones … sem imagem nem dado embutido"
  (também confere que todo ícone pedido pelas telas existe no sprite). Conferido ao contrário: com o id `ic-dono`
  trocado, os três acusam.
- **Juiz cego:** não roda no `registrar`; a medição desta rodada (meta da proposta: no máximo 28 "não atende"; a
  anterior, com 11 telas, deu 50 — 11 deles o item de ícones) fica pra quando o juiz for gravado na pasta.
- **Prova:** `node loop/cli.js verificar` → VERDE npm test (25) · VERDE npm run e2e (60 conferências, "tudo certo") ·
  VERDE repetir ("IGUAL — pedido-com-vazios · nada mexeu") · tudo verde. Portão: PASSA (nada piorou; testes 24 → 25,
  conferências 57 → 60). Rodada em `docs/evolucao/2026-12-16-1551-dev`. Commit desta entrada.

## 2026-12-16 18:55 — Vales e fechamento de caixa em módulo próprio, e o botão da foto no estilo do app (Dev + Designer)

- **Entrou (arquitetura, passo 2 da proposta `docs/decisoes/2026-12-16-1840-dominio-em-modulos.md`):** os vales do
  motorista e o fechamento de caixa saíram de `public/shared/dominio.js` para `public/shared/caixa.js`, que se
  registra pelo `Dominio.estender` (rotas `POST /api/rotas/:id/vales` e `/fechamento`, e a parte dele da
  demonstração: o almoço da Rota 1, o combustível das Rotas 6 e 7 e o caixa da 7 fechado faltando R$ 20,00). O
  domínio passa a emprestar `viagemDoDia`, `diaDaRota`, `caixaAberto` e `fechamentoDa` pelo `Dominio.interno`. O
  módulo carrega no servidor (`server.js` faz `require` do domínio, do caixa e da cobrança, nessa ordem), na
  demonstração (`public/index.html`, um `<script>` a mais) e no e2e. **`dominio.js`: 457 → 395 linhas** (a meta do
  item era abaixo de 400; a da proposta, 300, fica pro passo 3, a demonstração).
- **Comportamento igual:** nenhum teste mudou; o caso congelado deu "nada mexeu" sem recongelar; e as respostas da
  API da demonstração (rotas, dia das 7 rotas, pendências e 20 clientes) saíram **idênticas byte a byte** às de antes
  (comparadas com uma cópia do commit anterior, tirando só os horários de criação).
- **O que o dono vê:** o botão da foto do comprovante (Lançar vale) deixou de ser o cinza quadrado do sistema e virou
  a pílula azul-clara do app (`::file-selector-button`). Guia web: browser-ui-theming (estilizar o botão do arquivo,
  não trocar o campo). O texto do botão segue o idioma do celular ("Escolher arquivo" num celular em português; o
  print da medida sai em inglês porque o navegador dela é em inglês).
- **Pra ver:** https://gabrielmabu.github.io/fsdistribuidora/app/ — Motorista › Rota 1 › Lançar vale: o botão da
  foto do comprovante.
- **Apoio (designer):** não havia proposta de design anterior pra julgar (placar: 2 rodadas, 1 proposta). Régua de
  plataforma lida (form-factor-adaptation, accessibility). Proposta `docs/decisoes/2026-12-16-1840-design-icones-do-ramo.md`:
  o item de ícones falha nas 7 telas do juiz cego; passo 1 (no topo da Prioridade alta, `(design)`) é um sprite de
  ícones feito no projeto, `currentColor` no azul da logo — **juiz 35 → no máximo 28**. Ícone só feito na rodada ou
  de biblioteca aberta com a licença no diário.
- **Prova:** `node loop/cli.js verificar` → VERDE npm test (24) · VERDE npm run e2e (57 conferências, "tudo certo") ·
  VERDE repetir ("IGUAL — pedido-com-vazios · nada mexeu") · tudo verde. Portão: PASSA (nada piorou). Rodada em
  `docs/evolucao/2026-12-16-1541-dev`. Commit desta entrada.

## 2026-12-16 18:40 — Quem cobrar: pendências de todas as rotas pro dono e o financeiro (Dev + Arquiteto)

- **Entrou:** o pedido do dono ("dono (faz a cobrança de pagamentos pendentes ou parciais)" e "pagamentos não
  confirmados ou pagos parcialmente caem e acompanhamento para o dono e financeiro"). O **Dono** virou o 4º papel da
  tela inicial e abre `#/pendencias` ("Quem cobrar"); o Financeiro chega à mesma lista pelo botão "Pendências a
  receber de todas as rotas" (`#/financeiro/pendencias`). A tela mostra no topo o total a receber, o pix a confirmar,
  quantos clientes, fiados e pagos em parte; filtra por rota e por tipo; lista do mais antigo pro mais novo (cliente,
  rota, "desde 07/12 (há 9 dias)", situação, "Deve R$ x de R$ y"). Em cada pedido: **Registrar recebimento** (tudo ou
  uma parte, dinheiro ou pix — o valor já vem com o que falta) ou **Confirmar pix**. Recebimento acima do que deve é
  recusado com a frase ("O valor passou do que o cliente deve nesse pedido (R$ 58,00): confira.").
- **Decisão (com critério):** o recebimento depois **não mexe no caixa da rota**. Ele mora numa tabela à parte,
  `recebimentos` (valor, dinheiro ou pix, quem recebeu, a data em que chegou); o pedido guarda o que entrou na porta,
  e o dia da rota e o fechamento continuam somando só isso — o caixa já fechado não muda por baixo e o motorista não
  "deve" o que nunca levou. A dívida do cliente desconta os dois. Registro em
  `docs/decisoes/2026-12-16-1840-decisao-recebimento-depois.md`. "Pix não caiu" ficou na Prioridade média.
  API nova: `GET /api/pendencias` (`?rota=` e `?tipo=fiado|parcial|pix`), `POST /api/pedidos/:id/recebimento` e
  `POST /api/pedidos/:id/confirmar-pix`.
- **Demonstração:** além do fiado, parcial e pix de hoje (Rotas 1, 6 e 7), entraram pendências de dias atrás nas
  Rotas 2, 4 e 5 (Salão Bela Flor há 9 dias, Bar do Tião com R$ 50,00 pagos depois no balcão, pix da Clínica
  Sorriso a confirmar): 35 pendências em 6 rotas. O caso congelado `pedido-com-vazios` mudou de propósito só nos
  números de pedido e viagem (85 → 90, 5 → 8: a demonstração cresceu) e foi congelado de novo. As conferências do e2e
  que contavam 3 papéis agora contam 4 e exigem o Dono.
- **Pra ver:** https://gabrielmabu.github.io/fsdistribuidora/app/#/pendencias — toque em "Registrar recebimento" no
  Bar do Tião (filtre a Rota 2) ou em "Confirmar pix" num pix a confirmar.
- **Apoio (arquiteto):** proposta `docs/decisoes/2026-12-16-1840-dominio-em-modulos.md` — o `dominio.js` iria a ~555
  das 600 linhas com a cobrança; o domínio agora aceita módulos UMD que se registram (`Dominio.estender`, nos dois
  lados, sem build) e a cobrança nasceu em `public/shared/cobranca.js` (passo 1). Número prometido: maior arquivo de
  `public/shared` 457 → no máximo 300 no passo 3; o passo 2 (caixa.js) foi pro topo da Prioridade alta. Guia web
  `legacy-scan`: 2 achados → 0 (`toReversed()` no extrato, `structuredClone` na API da demonstração). Nenhuma
  proposta anterior pra julgar. Placar atualizado.
- Guia web: accordion
- **Prova** (`node loop/cli.js verificar`): `npm test` → `# fail 0` (24 testes, com "receber pendência baixa o saldo
  do cliente", "confirmar pix tira o pedido das pendências", "recebimento depois não mexe no caixa da rota já
  fechado" e o filtro por rota e tipo) · `npm run e2e` → `tudo certo` (com "dono vê quem cobrar", "dono registra o
  recebimento pela tela e o saldo baixa", "confirmar pix tira o pedido da lista", "financeiro também abre as
  pendências de todas as rotas" e "demonstração: dono vê quem cobrar e confirma um pix") · `repetir` → `nada mexeu`
  · `tudo verde`. Portão: PASSA (testes 20 → 24, conferências 47 → 57, rotas da API 10 → 13, guia web 2 → 0,
  capacidades 16 → 20,5, essenciais cobertas 2 → 3). Commit desta entrada.

## 2026-12-16 18:30 — Fechamento de caixa da rota pelo financeiro (Dev + Produto)

- **Entrou:** o pedido do dono ("financeiro (faz o fechamento do caixa no fim de cada rota)"). O Financeiro ganhou o
  seu papel na tela inicial: `#/financeiro` mostra as 7 rotas do dia com a etapa (agora com "Caixa fechado") e quanto
  cada uma deve entregar; `#/financeiro/:rota` mostra o resumo (dinheiro, pix, vales, a receber e **dinheiro a
  entregar = dinheiro − vales**), o campo "Dinheiro contado (R$)" com a diferença ao vivo enquanto digita, observação
  opcional e "Fechar caixa". Fechado, a tela mostra a entregar, contado e a diferença ("Bate", "Sobrando R$ x",
  "Faltando R$ x"), a observação e a hora, e trava: a API recusa pedido e vale nessa rota ("O caixa dessa rota já foi
  fechado pelo financeiro: não dá mais pra lançar vale nela hoje.") e a tela do motorista tira o formulário de vale.
- **Decisão (com critério):** o caixa só fecha **depois da volta conferida**. Antes da conferência ainda pode entrar
  pedido, e o dinheiro esperado mudaria por baixo do fechamento; é também a ordem do dia real (o caminhão volta, o
  conferente conta, o financeiro recebe o dinheiro). Sem a conferência a tela diz isso e leva à conferência.
  API nova: `POST /api/rotas/:id/fechamento` (tabela `fechamentos`, uma por viagem, guarda dinheiro, vales, esperado,
  contado e diferença do momento). As telas do financeiro moram em `public/js/financeiro.js` (o `app.js` ficaria
  perto das 600 linhas).
- **Demonstração:** Rotas 6 e 7 voltaram e foram conferidas (20 pedidos cada, ~700 águas na carga, um vale de
  combustível); a 6 espera o fechamento e a 7 já fechou faltando R$ 20,00. O caso congelado `pedido-com-vazios`
  mudou de propósito só nos números de pedido e viagem (45 → 85, 3 → 5: a demonstração cresceu) e foi congelado de
  novo. As conferências do e2e que contavam 2 papéis na tela inicial agora contam 3 e exigem o Financeiro.
- **Pra ver:** https://gabrielmabu.github.io/fsdistribuidora/app/#/financeiro/6 — digite o dinheiro contado e toque
  em "Fechar caixa" (a Rota 7 em `#/financeiro/7` mostra um caixa já fechado com diferença).
- **Apoio (produto):** `fechamento-caixa` virou "tem" com a prova "fechamento de caixa mostra a diferença entre o
  esperado e o contado" (cobertura 44% → 50%). A Prioridade alta ficou com 4 itens abertos: subiu da média o
  acesso por papel (a primeira das próximas que ainda não estava na alta — essencial, 6 de 8 apps). Nada a mudar
  no estudo.
- Guia web: forms
- **Prova** (`node loop/cli.js verificar`): `npm test` → `# fail 0` (20 testes, com "fechamento de caixa mostra a
  diferença entre o esperado e o contado", "o caixa só fecha depois da volta conferida" e "rota fechada não aceita
  pedido nem vale") · `npm run e2e` → `tudo certo` (com "financeiro fecha o caixa da rota e vê a diferença", "rota
  fechada não aceita mais vale na tela do motorista" e "demonstração: financeiro vê o caixa fechado da Rota 7
  faltando R$ 20,00") · `repetir` → `IGUAL — pedido-com-vazios`, `nada mexeu` · `tudo verde`. Portão: PASSA (testes
  17 → 20, conferências 37 → 47, rotas da API 9 → 10, capacidades 14 → 16). Commit desta entrada.

## 2026-12-16 18:25 — Logo da F.S. Distribuidora em SVG e o nome no app (Dev + Teste)

- **Entrou:** o pedido do dono ("refaz a logo em SVG e coloca o nome da empresa F.S. Distribuidora"). `public/logo.svg`
  (símbolo + "F.S. Distribuidora") e `public/icone.svg` (só o símbolo) desenhados à mão a partir da logo da empresa
  (`docs/decisoes/referencias/logo-fs-distribuidora-original.jpg`), planos, sem o efeito 3D: a gota grande com borda
  prata e contorno escuro, a gota menor azul-clara com o brilho em arco, as ondas azuis em faixas formando o círculo
  (passando por cima do pé da gota, como na original), a vela azul à esquerda, a gotinha solta e o respingo à
  direita. Só path/circle, gradiente simples, nenhuma imagem nem `data:` embutido. O nome na logo é `<text>` com fonte
  arredondada do sistema (Nunito/Arial Rounded, cai pra sans bold) — virar contorno à mão não cabia na rodada.
- **No app:** o topo mostra o símbolo num selo branco (as ondas azuis sumiriam no azul do topo) + "F.S. Distribuidora";
  a aba ganhou título, favicon SVG e `theme-color`; a paleta foi pro azul da logo (`--primaria: #0a56bd`, branco
  sobre ele 6,8:1, AA). A tela inicial abre com a logo grande (`alt="F.S. Distribuidora"`) e a frase do que o app é e
  pra quem é (o juiz cego tinha acusado a falta). "Vai e Volta" saiu da tela, das mensagens da API (`dominio.js`,
  `server.js`), do `package.json` (`fs-distribuidora`), da página 404 da demonstração e do `ver_texto` da config.
- **Pra ver:** https://gabrielmabu.github.io/fsdistribuidora/app/ — a logo no topo e na tela inicial.
- **Apoio (teste):** persona "motorista com pressa": no meio do pedido (`#/motorista/1`) tocou duas vezes na marca do
  topo e voltou à tela inicial com a logo; a página de endereço perdido da demonstração diz F.S. Distribuidora e a
  demonstração leva os dois SVGs. Nenhum defeito; os caminhos viraram conferência no e2e (servidor e demonstração).
- Guia web: icons
- **Prova** (`node loop/cli.js verificar`): `npm test` → `# fail 0` (17 testes, com "a frase de 404 diz F.S.
  Distribuidora" e "logo e ícone são SVG de verdade, sem imagem nem dado embutido") · `npm run e2e` → `tudo certo`
  (com "servidor: topo mostra a logo e o nome F.S. Distribuidora" e "demonstração: topo mostra a logo e o nome F.S.
  Distribuidora") · `repetir` → `IGUAL — pedido-com-vazios`, `nada mexeu` · `tudo verde`. Portão: PASSA (toque
  pequeno 7 → 0, testes 14 → 17, conferências 29 → 37). Commit desta entrada.

## 2026-12-16 15:40 — Escala real: 700 águas por caminhão, digitadas direto (Dev + Designer)

- **Entrou:** a carga da manhã e a conferência da volta na escala do dono ("Sai em média 700 águas em cada um dos 7
  caminhões"). O campo de quantidade agora se digita direto: teclado numérico (`type=text` + `inputmode=numeric`), o
  toque seleciona o 0 e "700" o substitui; o − e o + ficam pro ajuste fino. A carga mostra o total ao vivo
  ("Total no caminhão: 700 águas") e a volta, "Contados no caminhão: N garrafões".
- **Decisão (tetos, com critério):** um garrafão cheio pesa ~21 kg, então 700 são ~15 t (caminhão truck). Carga e
  volta aceitam até **1.500 por campo e no caminhão todo** (~31 t, mais do que qualquer caminhão de entrega leva);
  o **pedido de um cliente fica em 300** por campo (um condomínio grande ou um evento; acima é dedo escorregando);
  o comodato inicial do cliente novo fica em 999. Recusas em frase inteira ("A carga somou 1.600 águas: passa de
  1.500, mais do que cabe num caminhão. Confira os números.").
- **Demonstração na escala:** Rota 1 com 400 Crystal + 300 Iaiá e **44 pedidos** (41 clientes novos gerados pelo
  número do cliente, sem sorteio: o mesmo em todo lugar), Rota 2 com 380 + 320. A lista de pedidos mostra os 8 mais
  recentes e "Ver os outros N pedidos" (toque de 48px), pra tela não virar uma rolagem sem fim.
- **Caso congelado:** `pedido-com-vazios` mudou de propósito só no id do pedido (4 → 45: os 44 da demonstração vêm
  antes); conferido com `repetir --ver` e congelado de novo. A tela 7 (confronto) ganhou os números da demo nova.
- **Pra ver:** https://gabrielmabu.github.io/fsdistribuidora/app/#/conferente/3 — toque em Crystal 20L e digite 400,
  em Iaiá 20L e digite 300: o total mostra "700 águas"; toque "Registrar carga" e confira a volta digitando 700.
- **Apoio (designer):** régua de plataforma lida (`form-factor-adaptation,accessibility`: alvo de 44/48px, nada de
  cabeçalho dentro do `<summary>` — seguido). Nas prints, a tela do motorista com 44 pedidos ficou legível com os 8 à
  vista. Referências: as buscas de site falharam (o DuckDuckGo pediu prova de humano), seguiu a biblioteca. **Juiz
  cego não rodou**: o agente da rodada não tem a ferramenta de abrir agentes (atrito anotado). Nada a propor.
- Guia web: forms
- **Prova** (`node loop/cli.js verificar`): `npm test` → `# fail 0` (14 testes, com "carga de 700 águas numa placa é
  aceita") · `npm run e2e` → 37 conferências, `tudo certo` (com "conferente digita 700 cheias") · `repetir` →
  `IGUAL — pedido-com-vazios`, `nada mexeu` · `tudo verde`. Portão: PASSA. Commit desta entrada.

## 2026-12-16 15:20 — Vales do motorista com foto do comprovante (Dev + Produto)

- **Entrou:** no dia do motorista, o bloco "Vales do dia": tipo (Combustível, Diária, Almoço, Reparo mecânico),
  valor em R$, foto do comprovante obrigatória (câmera do celular; a tela reduz pra JPEG de 800px antes de enviar) e
  observação. A lista mostra a miniatura, que abre a foto. O resumo ganhou "Vales do dia" e **"Dinheiro a entregar"
  = dinheiro recebido − vales** (pode ficar negativo: aí a empresa deve ao motorista). API `POST /api/rotas/:id/vales`
  com recusa em frase inteira (sem foto, foto que não é imagem, acima de 500 KB, valor zero ou acima de R$ 5.000).
  Demonstração: a Rota 1 já tem um vale de almoço de R$ 25,00 com foto.
- **Decisão:** vale **ainda entra depois da conferência da volta** — a conferência é da carga; o vale é dinheiro, e
  quem fecha o caixa é o financeiro (próximo item, que trava tudo na rota fechada). Teste: "vale ainda entra depois
  da conferência da volta".
- **Portão:** voltou 1 vez (alvos de toque pequenos 12 → 16: os 4 radios novos de 20px). Conserto: todo radio do
  app virou alvo de 48px com o círculo de 20px desenhado no meio (com volta ao radio nativo em alto contraste).
  Depois: PASSA, alvos pequenos 12 → 7.
- **Pra ver:** https://gabrielmabu.github.io/fsdistribuidora/app/#/motorista/1 — desça até "Vales do dia", escolha
  Combustível, digite 20,00, anexe a foto e toque "Lançar vale": o "Dinheiro a entregar" cai de R$ 47,00 pra
  R$ 27,00; toque na miniatura pra ver o comprovante.
- **Apoio (produto):** `vale-com-foto` passou a "tem" (prova: "motorista lança vale com foto"); cobertura 41% → 44%.
  A Prioridade alta ficou com 4 itens: estoque (a primeira das próximas, essencial, 8 de 8 apps) subiu da média.
- Guia web: forms
- **Prova** (`node loop/cli.js verificar`): `npm test` → `# fail 0` (12 testes) · `npm run e2e` → 30 conferências,
  `tudo certo` · `repetir` → `IGUAL — pedido-com-vazios`, `nada mexeu` · `tudo verde`. Portão: PASSA. Commit desta entrada.

## 2026-12-16 15:10 — Montagem: Vai e Volta (pedido com garrafões + conferência de carga)

- **Entrou:** o app mínimo. Motorista escolhe a rota (7), lança o pedido com cheias e vazios recolhidos de cada marca
  (Crystal 20L e Iaiá 20L) e o pagamento (tudo, uma parte ou fiado; dinheiro ou pix — pix fica "a confirmar"); a
  conta corrente de garrafões em comodato do cliente muda na hora; cliente novo entra com os garrafões que já estão
  com ele. Conferente lança a carga da manhã pela placa e confere a volta (cheias boas, avariadas baixa e verde,
  vazios), e a tela confronta com os pedidos: "Faltando 1", "Bate". Demonstração estática pro Pages (a mesma API no
  navegador, sql.js). Estudo do ramo: 8 apps, 17 capacidades (`docs/capacidades.json`), cobertura 41%.
- **Decisões:** `docs/decisoes/2026-12-16-montagem.md` (tarefas, o que fica de fora, nome "Vai e Volta"). O pedido
  do dono no chat está em `loop.config.json` → `produto.decidido_pelo_dono`. Sem teto de rodadas (o dono não deu).
- **Pra ver:** https://gabrielmabu.github.io/fsdistribuidora/app/#/motorista/1 — escolha um cliente, toque + nas
  águas e nos vazios, "Pagou uma parte", e "Lançar pedido"; depois "Ver conta do cliente". Conferência:
  `#/conferente/2`.
- **Apoio:** nenhum (montagem).
- Guia web: forms
- **Prova** (`node loop/cli.js verificar`): `npm test` → `# fail 0` (9 testes) · `npm run e2e` → 23 conferências, `tudo certo` ·
  `repetir` → `IGUAL — pedido-com-vazios`, `nada mexeu` · `tudo verde`. Portão: PASSA (primeira rodada). Commit desta entrada.

## 2026-12-18 — Rotas e preços pelas listas do dono

- O dono mandou as folhas de rota (fotos) e depois a lista de clientes de cada motorista com o preço. Com isso, 157 dos 247 clientes ganharam rota (Wellington, Carioca, William, Léo, Renato, Nino e André) e o preço de cada cliente passou a ser o da lista: "vale o preço da lista, pode baixar" (`produto.decidido_pelo_dono.preco`).
- Como entrou: correções de dados no projeto do Apps Script, fora do repositório (têm nome de cliente), chamadas pelo gancho `correcoes_()` do `planilha/Codigo.gs`. Cada uma roda uma vez e não mexe no que alguém já mudou à mão. Testadas numa planilha falsa (`test/planilha-falsa.js`) antes de publicar.
- Os 90 sem rota ficam com o dono, que escolhe a rota em "Clientes e preços" (o filtro "Sem rota" abre primeiro).
