# A evolução da Fila Viva

Uma seção por rodada, a mais nova em cima: o que foi identificado, o que foi implementado e os prints
das telas principais naquela versão. No app: `/evolucao`. Gerado por `npm run evolucao` — não edite à mão.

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
