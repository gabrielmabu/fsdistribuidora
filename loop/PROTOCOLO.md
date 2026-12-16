# O protocolo do loop

**A regra primordial deste repositório:** explorar a arquitetura em loop *plug and play* — um time de agentes que
desenvolve um software sozinho, de rodada em rodada, medido por regras que vêm de fora — e escrever os protocolos
que deixam qualquer pessoa ligar isso no SEU projeto (de preferência um micro serviço pequeno) sem chave, sem
cadastro e sem reescrever nada. O app de salão (Fila Viva) é o banco de provas; o produto é o loop.

Toda mudança se pergunta: **isto é do loop (genérico, vai pro `loop/` e pra configuração) ou do app?** O que for
mecânica de loop e estiver escrito dentro do app é dívida, e entra no backlog com o rótulo `(loop)`.

## Os contratos

Um contrato é um formato de arquivo ou um comando com entrada e saída fixas. É ele que deixa trocar qualquer
peça (o app, o agente, o modelo, o serviço de print) sem mexer nas outras.

| # | Contrato | O que diz | Estado |
|---|---|---|---|
| 1 | `loop.config.json` → `produto` | o que o produto é, o nicho, quem usa, e o que o dono decidiu (vence sempre) | ✅ existe |
| 2 | `loop.config.json` → `design` | a régua (preset, tokens W3C ou Figma), as galerias, a tarefa de cada tela | ✅ existe |
| 3 | `rodada.json` | o registro de uma rodada: papel, o que achou, o que fez, prints, saúde, design, juiz, diff | ✅ existe (sem esquema escrito) |
| 4 | pacote do juiz cego | `itens.json` + imagens + `PEDIDO.txt` → `respostas.json` (atende / não atende / não se vê, com prova) | ✅ existe |
| 5 | portão | duas `rodada.json` → PASSA ou VOLTA PRO DEV com os motivos (código de saída 0/1) | ✅ existe |
| 6 | **como o loop VÊ o app** — `config.app` | o comando que sobe o app (numa porta livre) e as telas com PASSOS: ir, esperar, tocar, preencher, escolher, chamar a API e guardar um valor, tentar valores até algo aparecer, datas relativas (`{dia+1}`) — `loop/captura.js` | ✅ feito |
| 7 | **como o loop sabe que está verde** — `config.verificar` | os comandos e a marca de verde de cada um; verde é código 0 E a marca — `loop/verificar.js` | ✅ feito |
| 8 | **os papéis e a rotina** — `config.escala`, `config.projeto` | `loop/rotina.md` e `loop/papeis/*.md` sem nada do projeto; a escala diz o papel pela hora (`loop papel`) | ✅ feito |
| 8b | **o ciclo** — `config.ciclo` | depois de cada rodada o código diz CONTINUAR (com qual papel: a medida entra quando vence) ou PARAR (meta do juiz + a fila do backlog vazia — alta, depois média, depois baixa, com `[!]` pra bloqueado —, ou o mesmo item travado no topo) — `loop/ciclo.js`, `loop proxima` | ✅ feito |
| 10 | **o painel da corrida** — `config.painel` | o diário de bordo (`loop corrida inicio\|rodada\|passo\|fim_rodada\|fim`, em `corrida.json`) e uma página ao vivo que pluga em qualquer Express com uma linha (`loop/painel.js`): o que está sendo feito agora e o CRÉDITO consumido em tokens (o `total_tokens` de cada agente de rodada; nunca dinheiro), a média por rodada, a projeção até o limite e o limite de uso do plano — sem medida, "não medido" | ✅ feito |
| 11 | **a retomada e o vigia** — `config.ciclo.retomar_apos_min`, `config.vigia` | a tarefa de hora em hora é a rede de segurança: `loop corrida inicio` diz ESPERAR (outra corrida rodando), RETOMANDO (a anterior caiu — crédito do plano acabou — e fica registrada como caída) ou começa; o vigia (`loop/vigia.js`) é o juiz do próprio ciclo — rodadas sem código, juiz parado, portão devolvendo, corridas travadas/caídas — e o `proxima` põe o arquiteto pra mudar de abordagem, e na segunda vez manda pro dono (issue `vigia`) | ✅ feito |
| 12 | **sem servidor** — `config.projeto.documentos.site` | a tela única como página estática (`loop site`, sozinho a cada `registrar`) pro GitHub Pages: a única conta é o GitHub | ✅ feito |
| 9 | **as ferramentas MCP** | `rotina`, `proxima`, `verificar`, `registrar_rodada`, `corrigir_textos`, `portao`, `juiz_preparar`, `juiz_gravar`, `init`, `doutor`, `corrida`, `vigia`, `site` — `node loop/cli.js mcp`, stdio, sem dependência | ✅ feito |

## Como ligar num projeto

1. Copie a pasta `loop/` pro projeto (ou aponte pra ela) e escreva o `loop.config.json` na raiz: `produto`,
   `projeto`, `escala`, `verificar`, `app` (como subir e as telas), `saude` e `design`. O deste repositório é o exemplo.
2. `node loop/cli.js verificar` e `node loop/cli.js registrar --papel Dono --titulo "primeira medida"` — se os
   dois saem certos, o loop enxerga o projeto.
3. Uma tarefa agendada (de hora em hora) que diga ao agente: "leia e siga `loop/rotina.md`". Ou, num agente com MCP:
   `claude mcp add loop -- node loop/cli.js mcp`, e a primeira ferramenta da rodada é `rotina`.

Dependências: Node 22 e o Playwright (pros prints). Nenhuma chave, nenhum cadastro.

## O que ainda falta

1. **A prova**: ligar o loop num SEGUNDO projeto pequeno (um micro serviço) só com `loop.config.json`, sem tocar no
   `loop/`. O teste `test/loop.test.js` já faz isso com um app de mentira; falta um projeto de verdade.
2. O esquema do `rodada.json` e do `loop.config.json` escrito (JSON Schema), com um teste que valida os dois.
3. A página `/evolucao` mora no app (é a única parte visível que o app serve): virar uma página estática que o
   próprio loop gera, pra quem liga não precisar servir nada.
