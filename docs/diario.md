# Diário

Uma entrada por rodada, a mais nova em cima, com a prova (comando, resultado, link pra ver).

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
