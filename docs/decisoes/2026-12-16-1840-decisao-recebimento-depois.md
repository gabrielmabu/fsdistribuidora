# Decisão: o recebimento depois não mexe no caixa da rota

Decidido pelo loop — o dono pode trocar em `produto.decidido_pelo_dono`.

**A pergunta.** O dono pediu "dono (faz a cobrança de pagamentos pendentes ou parciais)" e "pagamentos não
confirmados ou pagos parcialmente caem e acompanhamento para o dono e financeiro". Quando o cliente paga dias depois
(no escritório, pro dono ou pro financeiro), esse dinheiro entra onde, se o caixa daquela rota já foi fechado?

**Opções.**
1. Somar no `recebido_centavos` do pedido: o dia da rota mudaria por baixo do fechamento (o "dinheiro a entregar" e
   a lista do financeiro mostrariam outro número que o fechado) — o motorista pareceria dever dinheiro que nunca levou.
2. Reabrir o caixa da rota: desfaz o que o financeiro conferiu; pior ainda.
3. **(escolhida)** Um registro à parte, `recebimentos` (pedido, valor, dinheiro ou pix, quem recebeu — dono ou
   financeiro —, a data em que chegou). O pedido guarda o que entrou **na porta**; o dia da rota e o fechamento só
   somam isso. A dívida do cliente (`devendo_centavos`, a lista de cobrança) desconta os dois. É o que os ERPs de
   distribuidora fazem: o acerto do entregador é um caixa, o contas a receber é outro.

**Consequências.** Quitado, o pedido vira "Pago"; pago em parte depois, um fiado vira "Pago em parte". O pix a
confirmar não se "recebe": se confirma (registro `pix_confirmado`, sem somar de novo). Pix que não caiu ainda não tem
botão — ficou na Prioridade média do backlog. O próximo passo natural é o caixa do escritório (quanto o dono e o
financeiro receberam por dia), que entra com o painel do dono.
