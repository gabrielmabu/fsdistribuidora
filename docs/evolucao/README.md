# A evolução da Fila Viva

Uma seção por rodada, a mais nova em cima: o que foi identificado, o que foi implementado e os prints
das telas principais naquela versão. No app: `/evolucao`. Gerado por `npm run evolucao` — não edite à mão.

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
