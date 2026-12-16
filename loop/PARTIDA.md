# Partida: ligar o loop num projeto (o texto pra dar a qualquer Claude)

Você vai montar e desenvolver um app com um **time de agentes em loop**: um orquestrador (você) que repete rodadas
— cada uma num agente novo — até a meta, medido por regras que vêm de fora e não de quem é medido. Ninguém precisa
ter visto este loop antes: tudo que importa está nesta pasta. Sem chave, sem cadastro, sem serviço pago.

## 0. Tudo pelo GitHub (dá pra fazer do celular)

O GitHub é a única conta: guarda o código, mostra a evolução (Pages) e é por ele que o agente entrega.

1. **Crie o repositório** (github.com › New, pode ser vazio).
2. **Conecte o GitHub ao Claude, uma vez só**: em https://claude.ai/connect-github, entre com a conta do GitHub e
   instale o app "Claude" escolhendo esse repositório (ou "All repositories"). É essa integração que faz os commits e
   o push — nenhuma chave, nenhum token vai pro chat.
3. **Abra uma sessão de agente com o repositório escolhido**: claude.ai/code (no navegador ou no app do Claude),
   selecione o repositório e comece. Numa sessão que já está aberta, basta pedir "conecte o repositório
   <usuário>/<nome>" — com o app instalado, o agente anexa sozinho.
   **O ramo:** o Claude Code na web abre num ramo próprio (`claude/...`). O loop commita a cada rodada e o Pages lê
   a `main`, mas a sessão só faz push no ramo dela sem autorização EXPLÍCITA do dono. **A frase do dono no chat é a
   autorização**: se a mensagem dele já diz "pode trabalhar direto na main", trabalhe na `main` desde o início
   (`git checkout -B main` e `projeto.ramo: "main"`). Se não diz, **pergunte UMA vez, ANTES do primeiro commit** — não
   no fim da montagem — e espere a resposta. Sem a autorização, trabalhe no ramo da sessão e diga ao dono pra apontar
   o Pages pra ele.
4. **Cole este texto**, já com o nicho, a autorização da `main` e o teto de rodadas (o crédito do plano agradece):
   > leia https://github.com/gabrielmabu/loop/blob/main/PARTIDA.md e siga para criar um app de **<nicho>** neste
   > repositório. Pode trabalhar direto na main. No máximo 3 rodadas por corrida.

   "No máximo N rodadas" vira `ciclo.max_rodadas_por_corrida: N` (no `init`: `--rodadas N`). Sem teto, a corrida vai até
   a meta: num ensaio, uma corrida só chegou a 21 rodadas e 5 milhões de tokens.
5. **Ligue o Pages uma vez**: no repositório, Settings › Pages › Deploy from a branch › `main`, pasta `/docs`.
6. **A tarefa de hora em hora quem cria é o agente**, sozinho, no passo 1 abaixo — o dono não faz nada.

Daí pra frente o dono só acompanha a página do Pages e escreve em `docs/visao.md` (pelo próprio GitHub) quando
quiser mudar o rumo — o que ele escreve vence.

## 1. Ligar (uma vez)

Numa pasta vazia (ou no repositório do projeto), com Node 22 e git:

```bash
git init                                    # se ainda não for um repositório
npx github:gabrielmabu/loop init "<o nicho, ex.: pet shop>" --rodadas 3   # o teto que o dono deu (sem ele: até a meta)
node loop/cli.js doutor                     # o que falta neste computador, com o comando de cada coisa
```

Logo depois, **crie você mesmo a tarefa agendada de hora em hora**, presa a ESTA sessão (que já tem o repositório),
com a ferramenta de agendamento que você tiver (`create_trigger`, `CronCreate`, `/schedule` ou parecida) — no minuto
que a própria ferramenta pedir —, com este texto:

> Siga loop/rotina.md, "A corrida": `git pull`, `node loop/cli.js corrida inicio` e obedeça (ESPERAR encerra o
> turno; RETOMANDO fecha ou guarda o que a rodada caída deixou; senão começa), e repita `node loop/cli.js proxima`
> até PARAR.

Não é ela que dá o ritmo (a corrida repete sozinha até a meta): é a rede de segurança — quando o crédito do plano
acaba no meio, a corrida cai, e é a tarefa da hora seguinte que percebe e recomeça. Sem nenhuma ferramenta de
agendamento, diga ao dono, numa linha, onde criar e o texto acima; é a única coisa que você pede a ele.

O `init` também liga o loop como **ferramenta MCP** (`.mcp.json`, já aprovado em `.claude/settings.json`): da
próxima sessão em diante — a tarefa de hora em hora inclusive — o Claude Code abre com `mcp__loop__proxima`,
`__verificar`, `__registrar_rodada`… e usa no lugar dos comandos. Nesta primeira sessão, use o terminal.

O `init` copia o motor pra `./loop/` e escreve `loop.config.json`, `CLAUDE.md` e `docs/` (visão, régua, backlog,
diário, placar). O `doutor` diz o que instalar (Playwright e Chromium pros prints, axe-core pra acessibilidade).

## 2. A visão (do dono)

`docs/visao.md` é do dono. Se ele escreveu, siga. Se ainda são só as perguntas, **não pare pra perguntar**: a
montagem decide com critério de mercado e registra em `docs/decisoes/` — o loop é feito pra andar sozinho, e o que o
dono escrever depois vence.

**Duas réguas de fora guiam o app desde a montagem**, sem chave nem cadastro:
- **Produto — o estudo do ramo** (`docs/capacidades.json`): o que 8 a 10 apps do nicho oferecem, em quantos, e o que
  quem usa reclama. Cada capacidade que o app diz ter precisa de prova nos testes; `node loop/cli.js capacidades
  --tabela` dá a cobertura e a ordem do que falta, e o portão acusa quando ela cai.
- **Front — a guia web** (Modern Web Guidance, de Chrome, Edge, Firefox e MDN): antes de mexer em HTML, CSS ou JS do
  navegador, o agente consulta `npx -y modern-web-guidance@latest search "<padrão>"` (com `DISABLE_TELEMETRY=1`).

## 3. A corrida

Leia `loop/rotina.md` inteira e siga "A corrida" à risca:

1. `node loop/cli.js proxima` — o CÓDIGO diz CONTINUAR (com qual papel e qual item) ou PARAR. Num projeto novo a
   primeira resposta é **montagem** (`loop/papeis/montagem.md`): o app mínimo, os testes e o `config.app`.
2. CONTINUAR → uma rodada (Passos 0 a 3 da rotina), de preferência num agente novo; feche com `node loop/cli.js
   verificar` verde, `node loop/cli.js registrar …` (prints e números), `node loop/cli.js portao`, o diário e um commit.
3. De volta ao `proxima`, até ele dizer PARAR (a meta: o juiz cego dentro do teto e o backlog vazio — alta, média,
   baixa). Sem teto de rodadas, a não ser que o dono ponha um número em `ciclo.max_rodadas_por_corrida` pra frear
   o crédito — aí o `proxima` diz PARAR nele, e a tarefa de hora em hora continua dali.

## 4. Pra ver (sem servidor nenhum)

Cada `registrar` refaz `docs/index.html` (e cada `corrida`, o resumo que ela lê): a corrida no alto, os prints de cada rodada embaixo, só
arquivos. Suba o repositório pro GitHub e ligue **Settings › Pages › Deploy from a branch › `main`, pasta `/docs`** —
a página fica em `https://<usuário>.github.io/<repositório>/`, abre no celular e se atualiza a cada commit. É a única
conta necessária (GitHub). Rodando local: `npm start` e `/evolucao` mostram a mesma tela, ao vivo.

**O app, pra tocar:** a montagem entrega uma demonstração que roda inteira no navegador (`projeto.publicado.demo`),
e cada `registrar` publica ela em `https://<usuário>.github.io/<repositório>/app/` — "O app agora", no alto da
página, abre as telas dali. Sem servidor e sem conta; os dados são os de demonstração e voltam ao começo ao recarregar.

Hospedar o APP pra outras pessoas usarem (Render, Fly, um servidor seu) é opcional e é decisão do dono — o loop não
precisa disso pra andar nem pra ser acompanhado.

## O que não se negocia

- Teste nunca é apagado, pulado ou afrouxado pra ficar verde. Vermelho não vai pra `main`.
- Quem decide CONTINUAR ou PARAR é o `loop proxima`, nunca o agente.
- O que precisa de serviço pago, chave, cadastro ou decisão do dono vira `- [!]` no backlog, com o motivo; a corrida
  passa por ele.
- O que o dono decidiu (`docs/visao.md`, `loop.config.json` → `produto.decidido_pelo_dono`) vence sempre.
