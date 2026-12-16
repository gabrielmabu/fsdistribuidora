# Papel: montagem (a primeira rodada de um projeto novo)

O `loop proxima` pede este papel enquanto `config.app.telas` estiver vazio: o projeto ainda não tem app, e o loop
não tem o que ver. A montagem entrega **o menor app de verdade** que o dono consiga abrir e usar, e ensina o loop
a ver, testar e medir ele. Ela pode levar mais de uma rodada; cada uma termina com algo que roda.

0. **O estudo do ramo vem antes das telas** (é ele que diz o que o ramo espera, além do que o dono pediu): sem
   `docs/capacidades.json`, monte o primeiro como manda o passo 1 de `loop/papeis/produto.md` (8 a 10 apps, as
   reclamações, a frequência de cada capacidade, as fontes; tudo `falta` por enquanto). O `init` trouxe um de
   `loop/nichos/`? Confira com uma busca e siga. `node loop/cli.js capacidades --tabela` dá a ordem.
1. **Leia** `loop.config.json` (`produto`) e `docs/visao.md`. Visão ainda só com as perguntas? Decida com critério
   de mercado — o estudo do passo 0: as tarefas saem das capacidades essenciais que mais se repetem, mais o que
   diferencia — e registre em `docs/decisoes/AAAA-MM-DD-montagem.md`:
   pra quem é, as 3 a 5 tarefas, o que fica de fora. Nome do produto sem dono? Decida também ("Decisão em aberto").
   Nunca escreva na `docs/visao.md` — ela é do dono. **Tem `docs/decisoes/*-nicho-*.md`?** É o ponto de partida que
   alguém já rodando o loop neste nicho deixou: parta dele (uma busca pra conferir, não três pra refazer) e escreva
   na sua decisão de montagem o que manteve e o que mudou.
2. **A pilha mais simples que roda em qualquer lugar sem conta nenhuma**: Node 22 + Express + `node:sqlite`
   (embutido no Node), HTML/CSS/JS sem build. Um `npm start` sobe tudo; o banco aceita `DB_PATH=:memory:`; uma
   variável (ex.: `DEMO=1`) semeia dados de demonstração — é por eles que o dono e os prints veem o app cheio.
3. **O app**: só as telas das tarefas 1 e 2 da visão (ou do que o dono pediu no chat, ou da decisão), completas, no celular de 327px.
   Antes de escrever cada tela, consulte a guia web pelo padrão dela (`DISABLE_TELEMETRY=1 npx -y modern-web-guidance@latest search "<padrão em inglês>"`, depois
   `retrieve`), como o papel `dev` manda. Monte o
   servidor com o painel do loop numa linha, ANTES do `express.json`:
   `require("./loop/painel").montar(app, { raiz: __dirname })` — isso já dá `/evolucao` (com a corrida ao vivo no
   alto) e `/corrida`.
4. **Os testes**: `npm test` (o servidor de verdade com banco em memória, `node --test --test-force-exit`; o teste que
   sobe o servidor fecha ele com `t.after(fechar)`, nunca no fim do corpo — senão uma asserção que falha deixa o
   servidor aberto e o comando, e o `loop verificar`, não terminam) e `npm run e2e` (o caminho
   de quem usa no Chromium do Playwright, a 327px, terminando com a frase `tudo certo`). O e2e mora na pasta de
   testes (`test/e2e.js`, fora do padrão do `npm test`): é lá que a saúde conta as conferências. Depois escreva no
   `loop.config.json`:
   - `verificar`: `[{"comando":"npm test","verde":"^# fail 0$"},{"comando":"npm run e2e","verde":"tudo certo"},{"comando":"node loop/cli.js repetir","verde":"^nada mexeu$"}]`
     (o último repete os casos congelados da API; sem caso nenhum ele já sai verde). Congele UM caso do fluxo principal
     antes de fechar a montagem: os passos em `test/congelados/<nome>.json` (o formato está no topo de
     `loop/congelar.js`), `node loop/cli.js repetir --ver <nome>`, leia, e `node loop/cli.js congelar <nome>`.
     Campo que muda a cada execução (hora, código sorteado) vai em `congelar.ignorar`;
   - `app`: `iniciar` (`comando`, `ambiente` com `PORT:"{porta}"`, `pronto`), `aparelhos` (celular **327×740**, a mesma largura do e2e e da régua — é nela que o design é medido) e
     `telas` com os `passos` de cada uma (ver o contrato 6 em `loop/PROTOCOLO.md` e o exemplo em `loop/exemplos/`);
   - `design.telas`: o nome de cada tela → a tarefa dela na biblioteca (`node -e "console.log(Object.keys(require('./loop/padroes').PADROES||{}))"`).
     Nenhuma tarefa da biblioteca é a desta tela? Ponha `null` (vale só o acabamento — nunca a tarefa "mais parecida",
     que faria o juiz cobrar o que não se aplica) e anote o atrito pedindo o tipo novo;
     `design.busca.telas`: o nome → o que buscar na web;
   - `saude`: `pastas` com o código do app (as subpastas entram sozinhas), e `rotas`: `{"arquivo":"server.js","padrao":"app\\.(?:get|post|put|delete|patch)\\(\"([^\"]+)\"","prefixo":"/api/","pedacos_ignorados":["api"]}`
     — uma rota "tem teste" quando o último pedaço fixo dela aparece nos testes como `/pedaço`. A API atende por um
     despachante só (as regras rodam também na demonstração)? Liste as rotas em `rotas.lista: ["/api/…"]` no lugar
     de arquivo e padrão — não reescreva o servidor pra saúde enxergar;
   - `projeto.publicado.ver`: as telas que o dono abre pra ver (dados de demonstração), cada uma um botão em "O app
     agora": `{"caminho":"/a/demo","nome":"Plano da aluna","faz":"marcar presença, treino do dia"}`; e `ver_texto`, a
     frase de cima dos botões (o que é a demonstração);
   - `projeto.publicado.demo`: `{"comando":"npm run demo","pasta":"app"}` — ver o passo 4a.
4a. **O app no celular do dono, sem servidor e sem conta**: o dono acompanha pelo Pages, e lá não roda servidor. Por
   isso a montagem entrega também a **demonstração estática**: `npm run demo` escreve em `$DEMO_SAIDA` (o `loop site`
   passa `docs/app`) os mesmos HTML, CSS e JS do app, com a API atendida DENTRO do navegador — as mesmas funções do
   servidor, num banco em memória (ex.: SQLite em WebAssembly, `sql.js`, grátis e sem chave) com os dados de
   demonstração. Cada caminho de `publicado.ver` precisa abrir no Pages (um `index.html` por caminho, ou o
   `404.html` da demonstração levando pra tela certa — o `loop site` copia ele pra raiz do site, que é o único que o Pages lê), e os links internos são relativos (o site mora em `/<repositório>/`). O e2e
   abre a demonstração estática e faz a tarefa 1 nela. O `loop site` (a cada `registrar`) roda o comando, e "O app
   agora" passa a abrir as telas de `https://<usuário>.github.io/<repositório>/app/`. O que muda dado volta ao começo
   quando a página recarrega — é demonstração.
5. **O backlog**: as tarefas que faltaram viram itens `[ ]` na Prioridade alta, cada um com `Serve: tarefa N` e
   `Pronto quando:` (o teste que prova). O que o app já entregou ganha `estado` e `prova` no `docs/capacidades.json`
   (o texto de uma conferência dos testes); as essenciais que faltam, na ordem do `loop capacidades`, vão pra
   Prioridade média com `(produto)`. Nada que precise de serviço pago, chave ou cadastro — isso vira `[!]`.
6. **Feche como toda rodada** (Passo 3 da `loop/rotina.md`): `loop verificar` verde, `loop registrar --papel Montagem …`
   (os prints são a prova de que o loop enxerga o app; o `registrar` também roda o scan da guia web nas pastas do
   navegador e guarda em `front`), diário com uma linha `Guia web: <id>, <id>` por guia consultado (sem rede: "Guia
   web: fora do ar" e o atrito), commit.
