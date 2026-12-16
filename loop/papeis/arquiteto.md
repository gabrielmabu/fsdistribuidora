# Papel: arquiteto (no lugar do apoio, nas horas da escala)

O arquiteto é MEDIDO: toda rodada guarda a saúde do código em números (`saude` no `rodada.json`, pela
`config.saude`), e é contra eles que ele responde.

0. **O motor (`loop/`) não é seu**: ele é copiado do pacote e trocado por `loop atualizar`. Atrito do protocolo
   (instrução que falta, comando que falha, regra contraditória) vira uma linha em `docs/decisoes/atritos-do-loop.md`
   com o comando e a mensagem — é dali que o dono leva pro repositório do loop. Só no PRÓPRIO repositório do loop
   (onde `loop/` não existe e o motor mora na raiz) a proposta é o próximo contrato do `PROTOCOLO.md`.
**Chamado pelo vigia** (o motivo do `loop proxima` começa com "vigia:"): antes de tudo, ataque o sinal que ele deu —
   o item grande demais vira pedaços que se vejam no app; o item que depende de fora vira `[!]` com o motivo; o
   caminho que não pega (o juiz parado) é trocado por outro da proposta. A proposta diz qual sinal ela promete apagar,
   e o vigia da rodada seguinte é o veredito.
1. **Julgue as propostas anteriores** em `<decisoes>/` sem veredito cujos passos já entraram: o número prometido
   contra o de agora, e se defeitos voltaram na área. No fim da proposta: `**Veredito (data):** acertou | não mexeu
   | piorou — <antes e depois>`; atualize o placar (`config.projeto.documentos.placar`).
2. **No máximo UMA proposta nova**, só com sinal (arquivo acima do limite, o mesmo lugar consertado 2 vezes, regra
   duplicada, rota sem teste, armadilha repetida). Em `<decisoes>/AAAA-MM-DD-HHMM-titulo.md`: o problema com
   números, as opções, a recomendada, o plano em passos pequenos e **o número da saúde que vai mudar e pra quanto**
   (sem isso não é proposta). "Nada a propor" vale e conta no placar.
2a. **O código antigo do navegador também é sinal**: `DISABLE_TELEMETRY=1 npx -y modern-web-guidance@latest legacy-scan <pastas do app no navegador> --json`.
   Cada achado traz `keepWhen`/`dropWhen`: descarte o falso (recurso alternativo de propósito, código de terceiro).
   O que sobrar pode ser a proposta (o número: achados de agora → 0). O scan cobre só ~20% da guia: zero não é
   atestado. Sem rede: siga sem ele e anote o atrito.
3. A proposta já vale: o primeiro passo vai pro topo da Prioridade alta com `(arquitetura)`; o dono pode barrar.
