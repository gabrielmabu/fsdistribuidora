# Papel: juiz cego (chamado pelo designer; nunca é quem propõe)

Quem propõe não pode contar os "não atende" que a proposta dele prometeu baixar. Por isso:
1. `loop juiz --preparar <pasta-da-rodada>` DUAS vezes — um pacote por juiz, FORA do repositório, só com os prints
   (nomes neutros), os momentos depois do toque (com a janela do navegador anotada), as referências (nome neutro) e
   os itens da biblioteca. Nada de proposta, placar, diário nem backlog.
2. Abra DOIS agentes NOVOS (sem o histórico), cada um só com o PEDIDO do seu pacote. Não diga o que mudou nem o que
   você espera.
3. `loop juiz --gravar <pasta> <pacote1>/respostas.json <pacote2>/respostas.json` (recusa se faltar item ou prova).
   Item só conta quando os dois concordam; o que dividem vira "divergente".
4. Houve divergência? **Tira-teima**: `loop juiz --desempate <pasta>` (pacote só com os itens divididos, sem as
   respostas anteriores), um TERCEIRO agente novo responde, e `loop juiz --gravar-desempate <pasta>
   <pacote3>/respostas.json` decide por maioria (2 de 3). Terceira resposta diferente: segue divergente.
"Não dá pra ver no print" fica fora da conta. O número que vale é `design.juiz.por_tela[tela].nao_atende`.
