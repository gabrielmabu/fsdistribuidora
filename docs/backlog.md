# Backlog

A corrida pega o primeiro item aberto da Prioridade alta; vazia a alta, o da média; vazias as duas, o da baixa.
`[ ]` aberto · `[~]` fazendo · `[x]` feito (com a data e o commit) · `[!]` bloqueado (pede serviço pago, chave,
cadastro ou decisão do dono — a linha diz o quê).

## Prioridade alta

- [x] (2026-12-16, commit "Vales e fechamento de caixa em public/shared/caixa.js") (arquitetura) Vales e fechamento de caixa saem do `public/shared/dominio.js` para `public/shared/caixa.js`, pelo `Dominio.estender` (passo 2 da proposta `docs/decisoes/2026-12-16-1840-dominio-em-modulos.md`). Pronto quando: `npm test` e `npm run e2e` verdes sem mudar nenhum teste, e `dominio.js` abaixo de 400 linhas.
- [x] (2026-12-16, commit "Ícones da F.S. Distribuidora") (design) Um conjunto de ícones da F.S. Distribuidora em `public/icones.svg` (SVG feito no projeto, traço 2px, `currentColor`, azul da logo): garrafão, caminhão, prancheta, caixa, dono, pix, recibo, câmera, cliente, alerta — decorativos (`aria-hidden`) ao lado do texto nos 4 papéis da tela inicial, nos cartões das rotas, nos botões de lançar pedido e vale, nas marcas do pedido e no resumo do dia. Passo 1 da proposta `docs/decisoes/2026-12-16-1840-design-icones-do-ramo.md`. Pronto quando: o juiz cego cai de 35 pra no máximo 28 itens que não atendem (o de ícones passa nas 7 telas) e o e2e confere "a tela inicial mostra um ícone em cada papel".
- [ ] (design) Ilustração do ramo (caminhão com garrafões, em linha com a logo e os ícones de `public/icones.svg`) nos pontos de respiro: boas-vindas, lista vazia e caixa fechado; e as listas (pedidos, rotas, extrato) com o valor alinhado à direita e o ícone da situação na frente. Passos 2 e 3 da proposta `docs/decisoes/2026-12-16-1840-design-icones-do-ramo.md`. Pronto quando: o juiz cego deixa de acusar "ilustração vetorial no tema do negócio" nas telas com respiro e o e2e confere "a tela inicial mostra a ilustração do ramo".
- [x] (2026-12-16, commit "Escala real: 700 águas por caminhão") Escala real de ~700 águas por caminhão: carga da manhã e conferência da volta com o número digitado direto (o + e − ficam pro ajuste fino), limite por campo que aceite a carga real, e os dados de demonstração na escala do dono (cerca de 700 por placa, várias dezenas de pedidos). Serve: pedido do dono ("Sai em média 700 águas em cada um dos 7 caminhões"), tarefas 1 e 2. Pronto quando: teste da API "carga de 700 águas numa placa é aceita" e conferência no e2e "conferente digita 700 cheias".
- [x] (2026-12-16, commit "Logo da F.S. Distribuidora em SVG") Logo da F.S. Distribuidora refeita em SVG (a gota com a gota menor dentro, as ondas azuis em círculo e a gotinha ao lado, a partir de `docs/decisoes/referencias/logo-fs-distribuidora-original.jpg`) e o nome "F.S. Distribuidora" no topo do app, no título da página e no ícone (favicon); "Vai e Volta" sai da tela. Serve: pedido do dono ("refaz a logo em SVG e coloca o nome da empresa F.S. Distribuidora"). Pronto quando: conferência no e2e "topo mostra a logo e o nome F.S. Distribuidora" e o SVG em `public/logo.svg` sem imagem embutida.
- [x] (2026-12-16, commit "Vales do motorista com foto") Vales do motorista: combustível, diária, almoço ou reparo mecânico, com valor e foto do comprovante, deduzidos do dinheiro a entregar da rota. Serve: tarefa 3 (pedido do dono). Pronto quando: teste da API "vale com foto abate do dinheiro a entregar" e conferência no e2e "motorista lança vale com foto". A prova vai pro `capacidades.json` (vale-com-foto).
- [x] (2026-12-16, commit "Fechamento de caixa da rota pelo financeiro") Fechamento de caixa da rota pelo financeiro: dinheiro recebido − vales = dinheiro a entregar; o financeiro informa o contado e vê a diferença; rota fechada não aceita mais lançamento. Serve: tarefa 4 (pedido do dono). Pronto quando: teste "fechamento de caixa mostra a diferença entre o esperado e o contado" e conferência no e2e. A prova vai pro `capacidades.json` (fechamento-caixa).
- [x] (2026-12-16, commit "Quem cobrar: pendências de todas as rotas") Acompanhamento de pendências pro dono e o financeiro: fiado, pago em parte e pix a confirmar de todas as rotas, com o recebimento depois (total ou parte) e a confirmação do pix. Serve: tarefa 4 (pedido do dono). Pronto quando: teste "receber pendência baixa o saldo do cliente" e conferência no e2e "dono vê quem cobrar". A prova vai pro `capacidades.json` (cobranca, contas-a-receber, pix-a-confirmar).
- [ ] Despesas fixas, variáveis e futuras (a pagar, com vencimento), da empresa ou de uma rota, com baixa quando pagar. Serve: tarefa 5 (pedido do dono). Pronto quando: teste "despesa futura aparece a pagar até a baixa" e conferência no e2e. A prova vai pro `capacidades.json` (despesas).
- [ ] Painel do dono: vendas, recebido, a receber, vales e despesas por rota e da empresa toda, no dia e no mês. Serve: tarefa 5 (pedido do dono). Pronto quando: teste "resultado por rota soma vendas menos vales e despesas" e conferência no e2e. A prova vai pro `capacidades.json` (vendas-por-rota).
- [ ] (produto) Estoque do depósito: águas cheias e garrafões vazios de cada marca, com a entrada do fornecedor, a saída na carga e a volta conferida. Serve: tarefa 2. Pronto quando: teste "carga da manhã baixa o estoque e a volta devolve". Prova pro `capacidades.json` (estoque). (Subiu da média pelo estudo: a Prioridade alta ficou com menos de 5 itens e estoque é a primeira das próximas — essencial, 8 de 8 apps.)
- [ ] (produto) Acesso por papel: cada pessoa entra com um PIN e vê só as telas do seu papel; o lançamento guarda quem fez. Serve: todas. Pronto quando: teste "motorista não abre o caixa da empresa". Prova pro `capacidades.json` (acesso-por-papel). (Subiu da média pelo estudo: a Prioridade alta ficou com 4 itens abertos e acesso-por-papel é a primeira das próximas que ainda não estava nela — essencial, 6 de 8 apps, reclamada 1x.)

## Prioridade média

- [ ] "Pix não caiu": na lista de cobrança, o pix a confirmar que não entrou na conta volta a ser dívida do cliente (sem mexer no caixa da rota já fechado). Serve: tarefa 4 (persona: cliente que paga no pix e o pix não cai). Pronto quando: teste "pix que não caiu volta a ser cobrado".
- [ ] Corrigir ou cancelar um pedido lançado errado antes da conferência da volta (persona: motorista com pressa que erra o número). Serve: tarefa 1. Pronto quando: teste "pedido cancelado devolve os garrafões na conta do cliente".

## Prioridade baixa

- [ ] (produto) Lançar sem internet e enviar quando o sinal voltar (zona rural). Serve: tarefa 1. Pronto quando: e2e "pedido feito sem rede chega depois".
- [ ] Preços de cada produto editáveis pelo dono (hoje são de exemplo). Serve: tarefa 5. Pronto quando: teste "preço novo vale só para os pedidos seguintes".

## Bloqueados

- [!] Nota fiscal eletrônica: precisa de certificado digital e credenciamento na SEFAZ (cadastro e custo) — decisão do dono.
- [!] Rota otimizada com mapa/GPS: precisa de serviço de mapas com chave ou pagamento — o dono não pediu.

## Ideias pra pesquisar (a rotina de produto preenche)
