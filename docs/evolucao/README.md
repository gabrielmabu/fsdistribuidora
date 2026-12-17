# A evolução da Fila Viva

Uma seção por rodada, a mais nova em cima: o que foi identificado, o que foi implementado e os prints
das telas principais naquela versão. No app: `/evolucao`. Gerado por `npm run evolucao` — não edite à mão.

## 2026-12-17 10:52 — Dev + Teste: Desempenho das rotas e dos clientes

Commit `2243b36 (a rodada sobe no commit seguinte)`

**Identificado**

- Dono pediu a visão de desempenho de cada rota e também dos clientes (básico de ERP)
- Teste: dono a 327px na aba Clientes — a faixa dizia "1 pararam de comprar"; virou "1 parou de comprar" com conferência no e2e que falhava antes, e o filtro por rota e as recusas de rota e data ganharam teste da API

**Implementado**

- public/shared/desempenho.js: indicadores das 7 rotas (águas e por dia, faturamento, ticket, clientes, recebido na hora × fiado, vales, despesas, resultado, avariadas, cheias que faltaram, diferença de caixa) e aviso da rota que destoa
- ranking dos clientes com avisos: parou de comprar, fiado que cresce, comodato alto pra pouca compra
- GET /api/desempenho/rotas e /api/desempenho/clientes
- tela #/desempenho com abas Rotas e Clientes, período Hoje, 7 dias, 30 dias, atalho no topo do dono e do financeiro
- demonstração: Mercado Bom Preço parou há 24 dias, Rota 5 destoa nas despesas da rota

**Pra ver no app:** https://gabrielmabu.github.io/fsdistribuidora/app/#/desempenho — toque numa rota pra ver todos os indicadores; aba Clientes mostra quem parou de comprar

**Design (régua: Material Design 3):** 0 problemas de acessibilidade (0 graves, 0 de contraste) · 0 alvos de toque pequenos · 0 textos cortados · 0 telas rolando de lado · 9 tamanhos de letra fora da escala · 45 espaços fora da grade

**Saúde do código:** 2846 linhas · maior arquivo public/js/app.js (560) · 43 testes do servidor · 104 conferências no navegador · 18 rotas (0 sem teste aparente)

**Código:** +628 −14 em 15 arquivo(s) ([o que mudou](2026-12-17-1052-dev/mudancas.diff))

<img src="2026-12-17-1052-dev/8-caixa-rotas.jpg" width="160" alt="Caixa das rotas"> <img src="2026-12-17-1052-dev/10-caixa-fechado.jpg" width="160" alt="Caixa fechado com diferença"> <img src="2026-12-17-1052-dev/11-pendencias.jpg" width="160" alt="Quem cobrar"> <img src="2026-12-17-1052-dev/13-dre.jpg" width="160" alt="DRE do mês"> <img src="2026-12-17-1052-dev/14-desempenho-rotas.jpg" width="160" alt="Desempenho das rotas"> <img src="2026-12-17-1052-dev/15-desempenho-clientes.jpg" width="160" alt="Desempenho dos clientes">

## 2026-12-17 10:18 — Dev + Designer: DRE do mês, Confronto da volta e padrões comuns

Commit `1d32d58 (a rodada sobe no commit seguinte)`

**Identificado**

- Dono: não havia tela de DRE pra saber se o mês deu lucro, e o botão Despesas a pagar ficava no fim do Quem cobrar, depois de 30 pendências
- Produto: a DRE pedia vendas, compra de água, variáveis, vales e fixas no mesmo mês, por competência, com o mês anterior e o caixa
- Designer: o juiz 1859 acusava no Confronto o resultado fora do topo, a linha que não bate depois e esperado/contado empilhados; nas Rotas do conferente e no Caixa das rotas, nenhuma ação por rota nem resumo no topo

**Implementado**

- public/shared/resultado.js: a DRE do mês por competência (receita por marca, compra de água, margem, variáveis, vales, fixas, lucro) e o caixa do mês, empresa toda ou uma rota, GET /api/resultado
- public/js/resultado.js: a tela DRE do mês a 327px com o lucro numa frase inteira na faixa, filtro de mês e rota e uma linha por conta com o mês anterior
- dono e financeiro chegam pela fileira DRE do mês + Despesas a pagar no topo da tela deles
- demonstração com 2 meses de 7 caminhões de ~700 águas (revendas, compra de água, imposto, folha) e lucro positivo
- Confronto no padrão comum: resultado na faixa, esperado
- contado
- diferença lado a lado, as que não batem primeiro, de onde vem com link
- Rotas do conferente e Caixa das rotas com a faixa de etapas e uma ação por rota; conta do cliente com a faixa e a lista em linhas; caixa fechado com o próximo passo no topo; contagem da volta com o progresso, número grande e o botão ao alcance do polegar

**Pra ver no app:** https://gabrielmabu.github.io/fsdistribuidora/app/#/pendencias — toque em DRE do mês, no topo

**Design (régua: Material Design 3):** 0 problemas de acessibilidade (0 graves, 0 de contraste) · 0 alvos de toque pequenos · 0 textos cortados · 0 telas rolando de lado · 9 tamanhos de letra fora da escala · 36 espaços fora da grade

**Saúde do código:** 2473 linhas · maior arquivo public/js/app.js (559) · 39 testes do servidor · 93 conferências no navegador · 16 rotas (0 sem teste aparente)

**Código:** +644 −36 em 17 arquivo(s) ([o que mudou](2026-12-17-1018-dev/mudancas.diff))

<img src="2026-12-17-1018-dev/2-pedido.jpg" width="160" alt="Pedido do motorista"> <img src="2026-12-17-1018-dev/3-conta-cliente.jpg" width="160" alt="Conta de garrafões do cliente"> <img src="2026-12-17-1018-dev/4-rotas-conferente.jpg" width="160" alt="Rotas do conferente"> <img src="2026-12-17-1018-dev/5-carga.jpg" width="160" alt="Carga da manhã"> <img src="2026-12-17-1018-dev/6-volta.jpg" width="160" alt="Conferência da volta"> <img src="2026-12-17-1018-dev/7-confronto.jpg" width="160" alt="Confronto da volta com as vendas"> <img src="2026-12-17-1018-dev/8-caixa-rotas.jpg" width="160" alt="Caixa das rotas"> <img src="2026-12-17-1018-dev/9-fechamento.jpg" width="160" alt="Fechamento de caixa"> <img src="2026-12-17-1018-dev/10-caixa-fechado.jpg" width="160" alt="Caixa fechado com diferença"> <img src="2026-12-17-1018-dev/11-pendencias.jpg" width="160" alt="Quem cobrar"> <img src="2026-12-17-1018-dev/13-dre.jpg" width="160" alt="DRE do mês">

## 2026-12-17 09:53 — Dev + Arquiteto: Despesas fixas, variáveis e futuras: o A pagar

Commit `27a2424 (a rodada sobe no commit seguinte)`

**Identificado**

- Pedido do dono (gestao e despesas): lançar despesas fixas, variáveis e futuras e ter previsibilidade do que vence
- Arquiteto: o vigia acusou as mesmas 3 medidas do juiz (nenhum juiz mediu desde a proposta anterior); o Confronto da volta é a tela com mais itens que não atendem (8) e nenhum passo cobre — proposta 2026-12-17-0952, passo 1 logo depois dos 3 itens do dono

**Implementado**

- public/shared/despesas.js (tabela despesas com categoria, tipo fixa/variável/mercadoria, valor, vencimento, paga_em, rota ou empresa, recorrência mensal) pelo Dominio.estender
- A pagar: vencidas, esta semana e próximos 30 dias com o total de cada faixa e a baixa Pagar em cada linha
- Lançar despesa: formulário curto; categoria fixa já marca repete todo mês e a do mês seguinte fica programada
- dados de demonstração de 7 caminhões (galpão, salários, água das duas marcas, combustível, IPVA, uma vencida)

**Pra ver no app:** https://gabrielmabu.github.io/fsdistribuidora/app/#/despesas — toque em Lançar despesa ou em Pagar na conta vencida

**Design (régua: Material Design 3):** 0 problemas de acessibilidade (0 graves, 0 de contraste) · 0 alvos de toque pequenos · 0 textos cortados · 0 telas rolando de lado · 8 tamanhos de letra fora da escala · 31 espaços fora da grade

**Saúde do código:** 2096 linhas · maior arquivo public/js/app.js (514) · 35 testes do servidor · 81 conferências no navegador · 15 rotas (0 sem teste aparente)

**Código:** +654 −26 em 19 arquivo(s) ([o que mudou](2026-12-17-0953-dev/mudancas.diff))

<img src="2026-12-17-0953-dev/2-pedido.jpg" width="160" alt="Pedido do motorista"> <img src="2026-12-17-0953-dev/3-conta-cliente.jpg" width="160" alt="Conta de garrafões do cliente"> <img src="2026-12-17-0953-dev/5-carga.jpg" width="160" alt="Carga da manhã"> <img src="2026-12-17-0953-dev/6-volta.jpg" width="160" alt="Conferência da volta"> <img src="2026-12-17-0953-dev/7-confronto.jpg" width="160" alt="Confronto da volta com as vendas"> <img src="2026-12-17-0953-dev/8-caixa-rotas.jpg" width="160" alt="Caixa das rotas"> <img src="2026-12-17-0953-dev/9-fechamento.jpg" width="160" alt="Fechamento de caixa"> <img src="2026-12-17-0953-dev/10-caixa-fechado.jpg" width="160" alt="Caixa fechado com diferença"> <img src="2026-12-17-0953-dev/11-pendencias.jpg" width="160" alt="Quem cobrar"> <img src="2026-12-17-0953-dev/12-a-pagar.jpg" width="160" alt="A pagar">

## 2026-12-16 19:24 — Dev + Produto: Troca de água avariada no cliente

Commit `6f1f50a (a rodada sobe no commit seguinte)`

**Identificado**

- Pedido do dono: água baixa ou verde trocada na hora no cliente por uma boa da carga, e as duas origens de avariada (troca no cliente e achada na carga) conferidas na volta
- Produto: nada a mudar no estudo (cobertura 64%, essenciais 3 de 7); a troca reforça conferencia-carga, que já é 'tem'; a Prioridade alta segue com 5 itens abertos, nada subiu

**Implementado**

- Pedido do motorista com 'Troca de água avariada (baixa ou verde)' por marca, sem cobrar e sem mexer no comodato; a boa sai da carga (No caminhão) e a linha do pedido diz 'Trocou avariada'
- Confronto da volta: total cheio = saída − vendidas; boas esperadas = saída − vendidas − trocadas; 'Avariadas trocadas nos clientes (lançadas nos pedidos)' e 'Avariadas achadas na carga (contadas − trocadas)'; avariada trocada que não voltou não bate
- Banco antigo em arquivo ganha as colunas da troca ao abrir (ALTER TABLE)
- Demonstração: a Rota 6 voltou com 2 verdes trocadas e 1 baixa achada na carga

**Pra ver no app:** https://gabrielmabu.github.io/fsdistribuidora/app/#/motorista/1 — toque em 'Troca de água avariada (baixa ou verde)' no Novo pedido; o confronto com as duas origens em #/conferente/6

**Design (régua: Material Design 3):** 0 problemas de acessibilidade (0 graves, 0 de contraste) · 0 alvos de toque pequenos · 0 textos cortados · 0 telas rolando de lado · 8 tamanhos de letra fora da escala · 29 espaços fora da grade

**Saúde do código:** 1752 linhas · maior arquivo public/js/app.js (512) · 30 testes do servidor · 71 conferências no navegador · 13 rotas (0 sem teste aparente)

**Código:** +183 −15 em 7 arquivo(s) ([o que mudou](2026-12-16-1924-dev/mudancas.diff))

<img src="2026-12-16-1924-dev/2-pedido.jpg" width="160" alt="Pedido do motorista"> <img src="2026-12-16-1924-dev/7-confronto.jpg" width="160" alt="Confronto da volta com as vendas"> <img src="2026-12-16-1924-dev/10-caixa-fechado.jpg" width="160" alt="Caixa fechado com diferença">

## 2026-12-16 19:18 — Dev + Arquiteto: Padrões comuns de tela e Quem cobrar compacto

Commit `6517bbe (a rodada sobe no commit seguinte)`

**Identificado**

- Quem cobrar: o resumo em cinco cartões e dois selects empilhados empurravam a primeira pendência pra fora da primeira tela, e cada pendência era um cartão de ~230px com botão de largura cheia
- Arquiteto: o juiz cego por tela caiu devagar (5,0 → 4,5 → 3,9) porque as rodadas atacaram uma tela por vez; os itens que mais derrubam se repetem em várias telas (ilustração em 8, nível das referências em 4, cor de destaque em 3, uma ação por item em 2) — proposta docs/decisoes/2026-12-16-1925-padroes-comuns-de-tela.md: três padrões comuns usados em todas as telas, juiz 43 → no máximo 30 nas mesmas 11 telas

**Implementado**

- Cabeçalho comum (fs.cabecalho): o título e a linha de quem/quando com o caminhão do ramo pequeno ao lado, em todas as telas de trabalho (rotas, dia do motorista, cliente novo, conta do cliente, conferência, caixa das rotas, caixa da rota, Quem cobrar)
- Etiqueta de situação neutra: o ícone e a palavra em cinza, sem faixa amarela, verde ou cinza; só a diferença de caixa ou de garrafão em vermelho
- Lista em linhas: as listas com valor (pedidos, caixa das rotas, Quem cobrar) num cartão só, com fio entre as linhas e o nome quebrando entre palavras, nunca no meio
- Quem cobrar compacto: o total numa faixa (A receber grande, os contadores e o pix numa linha cada), o tipo em pílulas numa fileira (radio de verdade, 48px), a rota num select ao lado do rótulo; cada pendência com o nome e o valor em cima, a situação com ícone, a rota e há quantos dias embaixo, e Receber ou Confirmar num botão pequeno de 48px na linha
- e2e: quem cobrar mostra a primeira pendência sem rolar e 5 numa tela; cada tela de trabalho tem o cabeçalho com a ilustração

**Pra ver no app:** https://gabrielmabu.github.io/fsdistribuidora/app/#/pendencias — o total numa faixa, os filtros em pílulas e as pendências em linhas com o botão Receber ao lado; o caminhão pequeno no cabeçalho de toda tela (ex.: #/financeiro)

**Design (régua: Material Design 3):** 0 problemas de acessibilidade (0 graves, 0 de contraste) · 0 alvos de toque pequenos · 0 textos cortados · 0 telas rolando de lado · 8 tamanhos de letra fora da escala · 29 espaços fora da grade

**Saúde do código:** 1698 linhas · maior arquivo public/js/app.js (496) · 27 testes do servidor · 66 conferências no navegador · 13 rotas (0 sem teste aparente)

**Código:** +313 −125 em 14 arquivo(s) ([o que mudou](2026-12-16-1918-dev/mudancas.diff))

<img src="2026-12-16-1918-dev/2-pedido.jpg" width="160" alt="Pedido do motorista"> <img src="2026-12-16-1918-dev/3-conta-cliente.jpg" width="160" alt="Conta de garrafões do cliente"> <img src="2026-12-16-1918-dev/4-rotas-conferente.jpg" width="160" alt="Rotas do conferente"> <img src="2026-12-16-1918-dev/5-carga.jpg" width="160" alt="Carga da manhã"> <img src="2026-12-16-1918-dev/6-volta.jpg" width="160" alt="Conferência da volta"> <img src="2026-12-16-1918-dev/7-confronto.jpg" width="160" alt="Confronto da volta com as vendas"> <img src="2026-12-16-1918-dev/8-caixa-rotas.jpg" width="160" alt="Caixa das rotas"> <img src="2026-12-16-1918-dev/9-fechamento.jpg" width="160" alt="Fechamento de caixa"> <img src="2026-12-16-1918-dev/10-caixa-fechado.jpg" width="160" alt="Caixa fechado com diferença"> <img src="2026-12-16-1918-dev/11-pendencias.jpg" width="160" alt="Quem cobrar">

## 2026-12-16 18:59 — Dev + Designer: Ilustração do ramo: o caminhão com os garrafões nos respiros, e o valor à direita nas listas

Commit `da00a8e (a rodada sobe no commit seguinte)`

**Identificado**

- As telas de respiro (boas-vindas, lista vazia, caixa fechado) só tinham texto e a logo; nas listas o valor ficava no meio da linha, com faixa colorida
- Designer: juiz da rodada 1541 com 50 não atende em 11 telas (11 ícones, 11 ilustração, 11 acabamento); a pior tela é Quem cobrar (7): nenhuma pendência na primeira tela a 327px — proposta Quem cobrar compacto, 7 → ≤ 3

**Implementado**

- public/ramo.svg: caminhão com 11 garrafões feito na rodada, nas cores da logo, decorativo, nas boas-vindas, nas listas vazias (pedidos, vales, pendências) e no caixa fechado
- Pedidos, caixa das rotas e quem cobrar com o ícone da situação na frente e o valor alinhado à direita, sem faixa colorida

**Pra ver no app:** https://gabrielmabu.github.io/fsdistribuidora/app/ — a tela inicial (o caminhão com os garrafões), Motorista > Rota 3 (lista vazia com a ilustração), Financeiro > Rota 7 (caixa fechado) e Motorista > Rota 1 (pedidos com o valor à direita)

**Design (régua: Material Design 3):** 0 problemas de acessibilidade (0 graves, 0 de contraste) · 0 alvos de toque pequenos · 0 textos cortados · 0 telas rolando de lado · 7 tamanhos de letra fora da escala · 21 espaços fora da grade

**Saúde do código:** 1650 linhas · maior arquivo public/js/app.js (496) · 27 testes do servidor · 64 conferências no navegador · 13 rotas (0 sem teste aparente)

**Código:** +413 −20 em 9 arquivo(s) ([o que mudou](2026-12-16-1859-dev/mudancas.diff))

<img src="2026-12-16-1859-dev/1-inicio.jpg" width="160" alt="Início"> <img src="2026-12-16-1859-dev/2-pedido.jpg" width="160" alt="Pedido do motorista"> <img src="2026-12-16-1859-dev/8-caixa-rotas.jpg" width="160" alt="Caixa das rotas"> <img src="2026-12-16-1859-dev/10-caixa-fechado.jpg" width="160" alt="Caixa fechado com diferença"> <img src="2026-12-16-1859-dev/11-pendencias.jpg" width="160" alt="Quem cobrar">

## 2026-12-16 15:51 — Dev + Teste: Ícones da F.S. Distribuidora: o conjunto em SVG nas 11 telas

Commit `3a15d82 (a rodada sobe no commit seguinte)`

**Identificado**

- As telas eram só texto e cartão: o juiz cego acusou falta de ícones nas 11 telas (50 itens não atendem)
- Teste: motorista com pressa toca em cima do ícone e não do texto — o ícone do Pix e do Almoço escolhem a opção, e o botão com ícone continua se chamando só pelo texto

**Implementado**

- public/icones.svg com 16 ícones feitos no projeto (garrafão, caminhão, prancheta, dinheiro, dono, pix, recibo, câmera, cliente, alerta, certo, relógio e os 4 tipos de vale), traço 2px, azul da logo
- Nos 4 papéis do início, nos cartões das rotas (caminhão + ícone da etapa), no resumo do dia, nas marcas e vazios do pedido, nos botões de lançar pedido e vale, na conferência, no caixa e em quem cobrar
- Testes: ícones dos papéis resolvem no servidor e na demonstração, sprite sem imagem embutida, toque no ícone

**Pra ver no app:** https://gabrielmabu.github.io/fsdistribuidora/app/ — a tela inicial (cada papel com o seu ícone) e Conferente de carga (um caminhão em cada rota e o ícone da etapa)

**Design (régua: Material Design 3):** 0 problemas de acessibilidade (0 graves, 0 de contraste) · 0 alvos de toque pequenos · 0 textos cortados · 0 telas rolando de lado · 6 tamanhos de letra fora da escala · 21 espaços fora da grade

**Saúde do código:** 1625 linhas · maior arquivo public/js/app.js (489) · 25 testes do servidor · 60 conferências no navegador · 13 rotas (0 sem teste aparente)

**Código:** +277 −84 em 8 arquivo(s) ([o que mudou](2026-12-16-1551-dev/mudancas.diff))

<img src="2026-12-16-1551-dev/1-inicio.jpg" width="160" alt="Início"> <img src="2026-12-16-1551-dev/2-pedido.jpg" width="160" alt="Pedido do motorista"> <img src="2026-12-16-1551-dev/3-conta-cliente.jpg" width="160" alt="Conta de garrafões do cliente"> <img src="2026-12-16-1551-dev/4-rotas-conferente.jpg" width="160" alt="Rotas do conferente"> <img src="2026-12-16-1551-dev/5-carga.jpg" width="160" alt="Carga da manhã"> <img src="2026-12-16-1551-dev/6-volta.jpg" width="160" alt="Conferência da volta"> <img src="2026-12-16-1551-dev/7-confronto.jpg" width="160" alt="Confronto da volta com as vendas"> <img src="2026-12-16-1551-dev/8-caixa-rotas.jpg" width="160" alt="Caixa das rotas"> <img src="2026-12-16-1551-dev/9-fechamento.jpg" width="160" alt="Fechamento de caixa"> <img src="2026-12-16-1551-dev/10-caixa-fechado.jpg" width="160" alt="Caixa fechado com diferença"> <img src="2026-12-16-1551-dev/11-pendencias.jpg" width="160" alt="Quem cobrar">

## 2026-12-16 15:41 — Dev + Designer: Vales e fechamento de caixa em módulo próprio (caixa.js) e o botão da foto no estilo do app

Commit `6eb89fa (a rodada sobe no commit seguinte)`

**Identificado**

- dominio.js com 457 linhas misturava regras do dia, caixa e demonstração (passo 2 da proposta do arquiteto)
- Designer: o item de ícones falha nas 7 telas do juiz cego (7 dos 35); o campo de foto usava o botão cinza nativo

**Implementado**

- public/shared/caixa.js com vales e fechamento pelo Dominio.estender, carregado no servidor, na demonstração e no e2e; dominio.js 457 → 395 linhas, a demonstração idêntica byte a byte
- botão do arquivo da foto no estilo do app (::file-selector-button)
- proposta de design: ícones do ramo (juiz 35 → ≤ 28)

**Pra ver no app:** https://gabrielmabu.github.io/fsdistribuidora/app/ — Motorista › Rota 1 › Lançar vale: o botão da foto do comprovante agora é a pílula azul do app

**Design (régua: Material Design 3):** 0 problemas de acessibilidade (0 graves, 0 de contraste) · 0 alvos de toque pequenos · 0 textos cortados · 0 telas rolando de lado · 6 tamanhos de letra fora da escala · 20 espaços fora da grade

**Saúde do código:** 1598 linhas · maior arquivo public/js/app.js (482) · 24 testes do servidor · 57 conferências no navegador · 13 rotas (0 sem teste aparente)

**Código:** +153 −73 em 9 arquivo(s) ([o que mudou](2026-12-16-1541-dev/mudancas.diff))

<img src="2026-12-16-1541-dev/2-pedido.jpg" width="160" alt="Pedido do motorista"> <img src="2026-12-16-1541-dev/10-caixa-fechado.jpg" width="160" alt="Caixa fechado com diferença">

## 2026-12-16 15:36 — Dev + Arquiteto: Quem cobrar: pendências de todas as rotas pro dono e o financeiro

Commit `6bb9279 (a rodada sobe no commit seguinte)`

**Identificado**

- o dono e o financeiro não tinham onde ver o fiado, o pago em parte e o pix a confirmar das 7 rotas, nem como dar baixa quando o cliente paga depois
- Arquiteto: public/shared/dominio.js ia a ~555 das 600 linhas com a cobrança; proposta de módulos UMD que se registram (Dominio.estender), passo 1 feito com cobranca.js; legacy-scan 2 → 0

**Implementado**

- tela #/pendencias (Dono, 4º papel) e #/financeiro/pendencias: total a receber, pix a confirmar, filtro por rota e tipo, da mais antiga, com desde quando
- Registrar recebimento (tudo ou parte, dinheiro ou pix) e Confirmar pix; o recebimento depois fica em recebimentos e não mexe no caixa da rota já fechado
- API GET /api/pendencias, POST /api/pedidos/:id/recebimento e /confirmar-pix, com 4 testes e 7 conferências no e2e

**Pra ver no app:** https://gabrielmabu.github.io/fsdistribuidora/app/#/pendencias — toque em Registrar recebimento no Bar do Tião (Rota 2) ou em Confirmar pix

**Design (régua: Material Design 3):** 0 problemas de acessibilidade (0 graves, 0 de contraste) · 0 alvos de toque pequenos · 0 textos cortados · 0 telas rolando de lado · 6 tamanhos de letra fora da escala · 20 espaços fora da grade

**Saúde do código:** 1561 linhas · maior arquivo public/js/app.js (482) · 24 testes do servidor · 57 conferências no navegador · 13 rotas (0 sem teste aparente)

**Código:** +499 −22 em 18 arquivo(s) ([o que mudou](2026-12-16-1536-dev/mudancas.diff))

<img src="2026-12-16-1536-dev/8-caixa-rotas.jpg" width="160" alt="Caixa das rotas"> <img src="2026-12-16-1536-dev/10-caixa-fechado.jpg" width="160" alt="Caixa fechado com diferença"> <img src="2026-12-16-1536-dev/11-pendencias.jpg" width="160" alt="Quem cobrar">

## 2026-12-16 15:29 — Dev + Produto: Fechamento de caixa da rota pelo financeiro

Commit `6c53069 (a rodada sobe no commit seguinte)`

**Identificado**

- O financeiro não tinha tela: o dinheiro que o motorista entrega não era conferido contra dinheiro − vales
- Decisão: o caixa só fecha depois da volta conferida (antes ainda pode entrar pedido)
- Produto: fechamento-caixa vira tem (cobertura 44% → 50%); acesso-por-papel subiu da média pra Prioridade alta (essencial, 6 de 8 apps)

**Implementado**

- POST /api/rotas/:id/fechamento: esperado = dinheiro − vales, contado, diferença e observação; rota fechada recusa pedido e vale
- Financeiro na tela inicial: #/financeiro (7 rotas com etapa e quanto entregam) e #/financeiro/:rota (resumo, dinheiro contado com a diferença ao vivo, Bate/Sobrando/Faltando, caixa fechado trava)
- Demonstração: Rota 6 conferida esperando o fechamento e Rota 7 fechada faltando R$ 20,00

**Pra ver no app:** https://gabrielmabu.github.io/fsdistribuidora/app/#/financeiro/6 — digite o dinheiro contado e toque em Fechar caixa

**Design (régua: Material Design 3):** 0 problemas de acessibilidade (0 graves, 0 de contraste) · 0 alvos de toque pequenos · 0 textos cortados · 0 telas rolando de lado · 6 tamanhos de letra fora da escala · 19 espaços fora da grade

**Saúde do código:** 1322 linhas · maior arquivo public/js/app.js (479) · 20 testes do servidor · 47 conferências no navegador · 10 rotas (0 sem teste aparente)

**Código:** +374 −19 em 12 arquivo(s) ([o que mudou](2026-12-16-1529-dev/mudancas.diff))

<img src="2026-12-16-1529-dev/4-rotas-conferente.jpg" width="160" alt="Rotas do conferente"> <img src="2026-12-16-1529-dev/8-caixa-rotas.jpg" width="160" alt="Caixa das rotas"> <img src="2026-12-16-1529-dev/9-fechamento.jpg" width="160" alt="Fechamento de caixa"> <img src="2026-12-16-1529-dev/10-caixa-fechado.jpg" width="160" alt="Caixa fechado com diferença">

## 2026-12-16 15:24 — Dev + Teste: Logo da F.S. Distribuidora em SVG e o nome no app

Commit `36ba347 (a rodada sobe no commit seguinte)`

**Identificado**

- O dono pediu a logo refeita em SVG e o nome F.S. Distribuidora no lugar de Vai e Volta
- O juiz cego acusou que faltava uma frase dizendo o que o app é e pra quem
- Teste: motorista com pressa no meio do pedido toca duas vezes na marca do topo e volta à tela inicial com a logo; a página de endereço perdido da demonstração diz F.S. Distribuidora; nenhum defeito achado, os dois caminhos viraram conferência no e2e

**Implementado**

- public/logo.svg e public/icone.svg desenhados à mão a partir da logo do dono: a gota com borda prata, a gota menor com o brilho, as ondas em círculo e a gotinha ao lado, sem imagem embutida
- Topo com o símbolo num selo branco + F.S. Distribuidora, título da aba, favicon SVG, theme-color e paleta no azul da logo (branco no topo 6,8:1)
- Tela inicial com a logo grande e a frase do que é e pra quem é
- Vai e Volta saiu da tela, das mensagens da API, do package.json e da demonstração
- Testes: 404 diz F.S. Distribuidora, SVGs válidos sem imagem nem data:, e2e da marca no servidor e na demonstração

**Pra ver no app:** https://gabrielmabu.github.io/fsdistribuidora/app/ — a logo no topo e na tela inicial

**Design (régua: Material Design 3):** 0 problemas de acessibilidade (0 graves, 0 de contraste) · 0 alvos de toque pequenos · 0 textos cortados · 0 telas rolando de lado · 6 tamanhos de letra fora da escala · 15 espaços fora da grade

**Saúde do código:** 1123 linhas · maior arquivo public/js/app.js (473) · 17 testes do servidor · 37 conferências no navegador · 9 rotas (0 sem teste aparente)

**Código:** +200 −20 em 13 arquivo(s) ([o que mudou](2026-12-16-1524-dev/mudancas.diff))

<img src="2026-12-16-1524-dev/1-inicio.jpg" width="160" alt="Início"> <img src="2026-12-16-1524-dev/2-pedido.jpg" width="160" alt="Pedido do motorista"> <img src="2026-12-16-1524-dev/3-conta-cliente.jpg" width="160" alt="Conta de garrafões do cliente"> <img src="2026-12-16-1524-dev/4-rotas-conferente.jpg" width="160" alt="Rotas do conferente"> <img src="2026-12-16-1524-dev/5-carga.jpg" width="160" alt="Carga da manhã"> <img src="2026-12-16-1524-dev/6-volta.jpg" width="160" alt="Conferência da volta"> <img src="2026-12-16-1524-dev/7-confronto.jpg" width="160" alt="Confronto da volta com as vendas">

## 2026-12-16 15:16 — Dev + Designer: Escala real: 700 águas por caminhão, digitadas direto

Commit `6592361 (a rodada sobe no commit seguinte)`

**Identificado**

- A carga real (~700 por caminhão, pedido do dono) não cabia: a API recusava acima de 999 por campo e o campo pedia 700 toques no +, sem total à vista
- A demonstração tinha 70 águas por placa e 3 pedidos, longe do dia do dono
- Designer: com dezenas de pedidos a tela do motorista vira uma lista longa; os campos de quantidade eram type=number (a guia pede text + inputmode=numeric)

**Implementado**

- Campo de quantidade digitável direto (o toque seleciona o 0, teclado numérico) com − e + pro ajuste fino; total ao vivo na carga ("700 águas") e na volta
- Tetos com critério: até 1.500 por campo e por caminhão na carga e na volta (~31 t), 300 por pedido de um cliente, 999 no comodato inicial, com recusa em frase inteira
- Demonstração na escala: 400+300 e 380+320 nas Rotas 1 e 2, 44 pedidos na Rota 1 gerados sem sorteio
- Lista de pedidos com os 8 recentes à vista e "Ver os outros N pedidos"

**Pra ver no app:** https://gabrielmabu.github.io/fsdistribuidora/app/#/conferente/3 — toque em Crystal 20L e digite 400, em Iaiá 20L e digite 300: o total mostra 700 águas; Registrar carga

**Design (régua: Material Design 3):** 0 problemas de acessibilidade (0 graves, 0 de contraste) · 7 alvos de toque pequenos · 0 textos cortados · 0 telas rolando de lado · 5 tamanhos de letra fora da escala · 15 espaços fora da grade

**Saúde do código:** 1111 linhas · maior arquivo public/js/app.js (469) · 14 testes do servidor · 29 conferências no navegador · 9 rotas (0 sem teste aparente)

**Código:** +176 −56 em 8 arquivo(s) ([o que mudou](2026-12-16-1516-dev/mudancas.diff))

<img src="2026-12-16-1516-dev/2-pedido.jpg" width="160" alt="Pedido do motorista"> <img src="2026-12-16-1516-dev/4-rotas-conferente.jpg" width="160" alt="Rotas do conferente"> <img src="2026-12-16-1516-dev/5-carga.jpg" width="160" alt="Carga da manhã"> <img src="2026-12-16-1516-dev/6-volta.jpg" width="160" alt="Conferência da volta"> <img src="2026-12-16-1516-dev/7-confronto.jpg" width="160" alt="Confronto da volta com as vendas">

## 2026-12-16 15:08 — Dev + Produto + conserto: Vales do motorista com foto do comprovante

Commit `b4fda5f (a rodada sobe no commit seguinte)`

**Identificado**

- O motorista paga combustível, diária, almoço e reparo com o dinheiro da rota e não havia onde lançar nem provar
- Portão voltou: alvos de toque pequenos 12 → 16 (os 4 radios novos do tipo do vale, de 20px)
- Produto: vale-com-foto passou de falta pra tem (prova: motorista lança vale com foto); cobertura 41% → 44%; estoque (primeira das próximas, essencial 8 de 8) subiu da média pra Prioridade alta; nada mais a mudar no estudo

**Implementado**

- Vale com tipo (combustível, diária, almoço, reparo mecânico), valor e foto obrigatória reduzida no celular pra JPEG de 800px, com miniatura que abre o comprovante
- O resumo do dia mostra Vales do dia e Dinheiro a entregar (dinheiro − vales); vale ainda entra depois da conferência da volta (é dinheiro, o caixa fecha no financeiro)
- POST /api/rotas/:id/vales com recusa em frase inteira (sem foto, foto que não é imagem, acima de 500 KB, valor zero ou acima de R$ 5.000)
- Conserto: todo radio do app (pagamento e tipo do vale) virou alvo de 48px com o círculo de 20px desenhado no meio

**Pra ver no app:** https://gabrielmabu.github.io/fsdistribuidora/app/#/motorista/1 — desça até Vales do dia, escolha Combustível, digite 20,00, anexe a foto e toque Lançar vale: o Dinheiro a entregar (no topo) cai de R$ 47,00 pra R$ 27,00; toque na miniatura pra ver o comprovante

**Design (régua: Material Design 3):** 0 problemas de acessibilidade (0 graves, 0 de contraste) · 7 alvos de toque pequenos · 0 textos cortados · 0 telas rolando de lado · 5 tamanhos de letra fora da escala · 13 espaços fora da grade

**Saúde do código:** 1043 linhas · maior arquivo public/js/app.js (442) · 12 testes do servidor · 23 conferências no navegador · 9 rotas (0 sem teste aparente)

**Código:** +448 −16 em 11 arquivo(s) ([o que mudou](2026-12-16-1508-dev/mudancas.diff))

<img src="2026-12-16-1508-dev/2-pedido.jpg" width="160" alt="Pedido do motorista">

## 2026-12-16 15:07 — Dev + Produto: Vales do motorista com foto do comprovante

Commit `b4fda5f (a rodada sobe no commit seguinte)`

**Identificado**

- O motorista paga combustível, diária, almoço e reparo com o dinheiro da rota e não havia onde lançar nem provar
- Produto: vale-com-foto passou de falta pra tem (prova: motorista lança vale com foto); cobertura 41% → 44%; estoque (primeira das próximas, essencial 8 de 8) subiu da média pra Prioridade alta; nada mais a mudar no estudo

**Implementado**

- Vale com tipo (combustível, diária, almoço, reparo mecânico), valor e foto obrigatória reduzida no celular pra JPEG de 800px, com miniatura que abre o comprovante
- O resumo do dia mostra Vales do dia e Dinheiro a entregar (dinheiro − vales); vale ainda entra depois da conferência da volta (é dinheiro, o caixa fecha no financeiro)
- POST /api/rotas/:id/vales com recusa em frase inteira (sem foto, foto que não é imagem, acima de 500 KB, valor zero ou acima de R$ 5.000)

**Pra ver no app:** https://gabrielmabu.github.io/fsdistribuidora/app/#/motorista/1 — desça até Vales do dia, escolha Combustível, digite 50,00, anexe a foto e toque Lançar vale: o Dinheiro a entregar cai de R$ 47,00 pra R$ 0,00 (no topo); toque na miniatura pra ver o comprovante

**Design (régua: Material Design 3):** 0 problemas de acessibilidade (0 graves, 0 de contraste) · 16 alvos de toque pequenos · 0 textos cortados · 0 telas rolando de lado · 5 tamanhos de letra fora da escala · 14 espaços fora da grade

**Saúde do código:** 1037 linhas · maior arquivo public/js/app.js (442) · 12 testes do servidor · 23 conferências no navegador · 9 rotas (0 sem teste aparente)

**Código:** +277 −9 em 8 arquivo(s) ([o que mudou](2026-12-16-1507-dev/mudancas.diff))

<img src="2026-12-16-1507-dev/1-inicio.jpg" width="160" alt="Início"> <img src="2026-12-16-1507-dev/2-pedido.jpg" width="160" alt="Pedido do motorista"> <img src="2026-12-16-1507-dev/3-conta-cliente.jpg" width="160" alt="Conta de garrafões do cliente">

## 2026-12-16 15:02 — Montagem: Vai e Volta: pedido do motorista com garrafões em comodato e conferência de carga

**Identificado**

- o dono pediu controle de vendas e despesas por rota (7) com Crystal e Iaiá em garrafão retornável
- estudo do ramo: 8 apps, 17 capacidades, comodato de vasilhame em só 3 deles

**Implementado**

- pedido na rota: cheias e vazios por marca, pagamento tudo/parte/fiado em dinheiro ou pix
- conta corrente de garrafões do cliente
- carga da manhã por placa e conferência da volta (cheias, baixa, verde, vazios) contra as vendas
- demonstração no navegador pro Pages

**Pra ver no app:** https://gabrielmabu.github.io/fsdistribuidora/app/#/motorista/1 — lance um pedido com vazios; #/conferente/2 pra conferir a volta

**Design (régua: Material Design 3):** 0 problemas de acessibilidade (0 graves, 0 de contraste) · 12 alvos de toque pequenos · 0 textos cortados · 0 telas rolando de lado · 5 tamanhos de letra fora da escala · 12 espaços fora da grade

**Saúde do código:** 878 linhas · maior arquivo public/js/app.js (341) · 9 testes do servidor · 16 conferências no navegador · 8 rotas (0 sem teste aparente)

**Código:** +12409 −0 em 87 arquivo(s) ([o que mudou](2026-12-16-1502-montagem/mudancas.diff))

<img src="2026-12-16-1502-montagem/1-inicio.jpg" width="160" alt="Início"> <img src="2026-12-16-1502-montagem/2-pedido.jpg" width="160" alt="Pedido do motorista"> <img src="2026-12-16-1502-montagem/3-conta-cliente.jpg" width="160" alt="Conta de garrafões do cliente"> <img src="2026-12-16-1502-montagem/4-rotas-conferente.jpg" width="160" alt="Rotas do conferente"> <img src="2026-12-16-1502-montagem/5-carga.jpg" width="160" alt="Carga da manhã"> <img src="2026-12-16-1502-montagem/6-volta.jpg" width="160" alt="Conferência da volta"> <img src="2026-12-16-1502-montagem/7-confronto.jpg" width="160" alt="Confronto da volta com as vendas">
