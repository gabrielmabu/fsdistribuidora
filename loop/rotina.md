# A rotina do loop

O texto que um agente executa a cada rodada, em QUALQUER projeto que tenha um `loop.config.json` na raiz. Nada aqui
cita o projeto: o que é dele (repositório, documentos, endereço publicado, comandos verdes, telas, escala) mora na
configuração. Abaixo, `config.x.y` quer dizer "o campo x.y do `loop.config.json`", e `loop` quer dizer
`node loop/cli.js` (ou o `npm run loop --` do projeto).

Cada rodada é UM agente com UM papel de entrega e, no máximo, UM de apoio. Uma rodada faz **uma** coisa pequena e
bem feita — nunca três pela metade.

**As ferramentas `mcp__loop__*`** (o `init` liga o loop como servidor MCP no `.mcp.json`): quando a sessão tiver,
use-as no lugar dos comandos — `proxima`, `verificar`, `registrar_rodada`, `portao`, `corrida`, `vigia`, `contribuir`
fazem o mesmo que `node loop/cli.js <comando>`. Sem elas, o terminal; o resultado é igual.

## A corrida: repetir até a meta, não esperar o relógio

Um loop repete até o objetivo — não faz um passo e espera a próxima hora. Quem é chamado (pela tarefa agendada, pelo
dono ou por outro agente) é o **orquestrador** de uma corrida:

1. Passo 0 abaixo (pode rodar?). Depois, `loop proxima`. Antes da primeira rodada, abra o diário de bordo:
   `loop corrida inicio --sessao @<arquivo com o JSON que o get_session (sem id) devolve>` (ou `--sessao -`, pela entrada) — é dele que sai o limite de uso do plano
   (sem a ferramenta get_session, só `loop corrida inicio`: o painel diz "não medido" e segue). O `get_session`
   responde no chat, não num arquivo: o comando só lê `rate_limit_info` (status, `resetsAt`) e `usage` — cole só
   esses dois num arquivo, ou passe direto `--limite <status> --zera <resetsAt>` (ex.: `--limite allowed --zera 1797457800`).
   **Quem decide se dá pra começar é o `corrida inicio`**, e ele responde de três jeitos:
   - `ESPERAR` (código 3): outra corrida está rodando (notícia recente). Encerre o turno, sem fazer nada.
   - `RETOMANDO`: a corrida anterior caiu no meio — o crédito do plano acabou ou a sessão parou. Ela fica registrada
     como caída, e esta começa. Antes da primeira rodada, `git status`: trabalho da rodada caída sem commit com
     `loop verificar` verde → feche ele como a rodada (registrar, portão, diário, commit); vermelho →
     `git stash push -m "rodada caída <data>"` e uma linha no diário dizendo o que ficou guardado. Nunca vermelho na `main`.
   - nada: começa normal.
2. **CONTINUAR** → abra um agente NOVO (sem o histórico, pra não acumular contexto) com o pedido: "Faça UMA rodada
   seguindo `loop/rotina.md`, Passos 1 a 3, com a entrega `<entrega>` e o apoio `<apoio>` que o `loop proxima`
   disse (o texto dos papéis está em `loop/papeis/`). Termine com o hash do commit e o resultado do portão." Quando
   ele voltar, confira que o commit subiu e que `loop verificar` está verde, mande ao dono UMA linha (o que entrou e
   o "pra ver"), e volte ao `loop proxima`. **Sem a ferramenta Agent** (alguns ambientes não têm), faça a rodada você
   mesmo, inteira, e siga — a corrida não para por isso. O dono pedir pra seguir a PARTIDA ou esta rotina **já é o
   pedido** de abrir esses agentes (um por rodada, mais os do juiz): não pergunte de novo.
   **O painel ao vivo** (`config.painel.rota`, ex. `/corrida`): antes de abrir o agente,
   `loop corrida rodada --entrega <e> --apoio <a> --item "<o próximo item que o loop proxima disse>" --sessao '<get_session>'`; ponha no
   pedido do agente "a cada Passo, rode `loop corrida passo --texto \"<o que vai fazer agora, numa frase>\"`"; quando
   ele voltar, `loop corrida fim_rodada --commit <hash> --portao <PASSA|VOLTA> --texto "<o que entrou>" --pra-ver <link>
   --tokens <o total_tokens que a ferramenta Agent devolveu no fim> --sessao '<get_session>'` — o uso da sessão só anda
   quando o turno termina, então o `--tokens` é a medida da rodada que sempre existe. O painel fora do ar é aviso, nunca motivo pra parar.
2a. **Rodada com designer** (o `loop proxima` disse apoio `designer`): o orquestrador faz duas coisas que o agente
   da rodada não faz — ele não tem a ferramenta Agent, e não pode escolher a referência pela qual vai ser julgado.
   - **ANTES de abrir o agente — as referências de site.** A busca do código (`loop/critico/busca.js`) costuma
     voltar vazia na nuvem (o buscador pede prova de humano). Olhe `design.referencia.avisos` da última rodada com
     designer: falhou, ou ainda não há nenhum `{"site": …}` em `config.design.visuais`? Faça VOCÊ a busca, com a
     ferramenta de busca na web da sessão, usando exatamente as palavras de `config.design.busca.telas` (nunca
     outras; sem resultado que sirva, uma segunda vez com as mesmas palavras + `app screenshots`, e só).
     **Referência é a TELA do produto funcionando, não a propaganda dele.** O print de um site é só o alto da página
     na largura de celular: página de vendas ("Começar agora", "Fale com um consultor", foto, vídeo) não serve, nem
     preço, blog, notícia, rede social, vídeo, enciclopédia ou PDF. Abra os primeiros resultados (até 5 por tela,
     com a ferramenta de ler página) e fique com o primeiro que MOSTRA a tela que faz aquela tarefa, nesta ordem:
     1. a imagem da tela publicada pelo produto (o endereço da imagem, .png/.jpg/.webp — o print de "funcionalidades",
        da ajuda, da documentação, ou da página do app na loja) → `{"imagem":"<url da imagem>","nome":"<tela> — <domínio>","consulta":"<as palavras>"}`;
     2. uma página cujo ALTO já é a tela do app (demonstração, ajuda com print no topo) → `{"site":"<url>",…}`.
     Um por tela e um por domínio, em `config.design.visuais`; nenhum que mostre a tela? Nada pra essa tela — melhor
     sem referência que com propaganda. Commit "referências da busca". O print sai no `registrar` da rodada; se a rede
     recusar o print (aviso "referência visual N não veio … 403"), peça ao dono, UMA vez por projeto, que libere na
     rede da sessão `api.microlink.io` e `iad.microlink.io` (o serviço de print; na nuvem, pela ferramenta que pede
     mudança do ambiente, se houver) — e siga com a biblioteca enquanto isso.
   - **DEPOIS que o agente voltar — o juiz cego** (`loop/papeis/juiz.md`): você prepara os pacotes, abre os agentes
     novos, grava as respostas e roda `loop portao <pasta da rodada>` de novo. Commit à parte, "juiz cego da rodada
     N" (a exceção ao "um commit por rodada"). O portão mandou voltar pelo juiz? É o VOLTA PRO DEV do Passo 3.4.
3. **Devolva ao loop o que aprendeu** (no fim de toda corrida, PARAR ou limite): `loop contribuir atritos` — se há
   atrito novo em `docs/decisoes/atritos-do-loop.md`, ele dá um link pronto (ou manda direto com `--enviar`, se o `gh`
   tiver acesso). Mande o link ao dono numa linha: ele toca, confere e envia. Na primeira corrida que PARAR pela meta
   num nicho que ainda não está em `loop/nichos/`, `loop contribuir nicho` também. Nunca segredo: o comando tira a
   chave do painel e o que parecer token; e não ponha dado de cliente de verdade em atrito.
4. **PARAR** → acabou a corrida (`loop corrida fim --motivo "<o que o proxima disse>" --sessao '<get_session>'`). Meta atingida: diga ao dono. Travada: abra issue `defeito` com o item e o que as
   rodadas tentaram, e diga ao dono.
4a. **Limite de uso do plano perto** (o `get_session` traz `rate_limit_info` com status `allowed_warning`, ou o
   painel mostra o percentual alto): não comece outra rodada. Feche a que está aberta como sempre (commit só com
   `loop verificar` verde), depois `loop corrida fim --motivo "limite de uso do plano" --sessao '<get_session>'` e o
   Passo 3. Parar SEM o `corrida fim` faz a corrida parecer caída, e o vigia chama o arquiteto à toa. A tarefa de
   hora em hora recomeça quando o limite voltar.
5. Limite: nenhum por padrão — a corrida vai até a meta. Se o dono pôs `config.ciclo.max_rodadas_por_corrida`, o
   `loop proxima` diz PARAR nele. O agendamento recomeça a próxima corrida de
   onde esta parou — o despertador só existe pra isso, não pra ditar o ritmo.
6. **A tarefa de hora em hora é a rede de segurança**, não o motor: ela acorda, roda `loop corrida inicio` e obedece
   (ESPERAR / RETOMANDO / começa). É ela que recomeça sozinha a corrida que caiu quando o crédito acabou — sem ela,
   o loop para no primeiro limite do plano e só volta quando alguém lembrar.
7. **O vigia** (`loop vigia`) é o juiz do próprio ciclo: rodadas sem mudar código, o juiz cego que não melhora, o
   portão devolvendo seguido, corridas terminando travadas ou caídas. O `loop proxima` já lê ele: acusou, a próxima
   rodada tem o **arquiteto** pra mudar de abordagem; acusou de novo depois do arquiteto, o `proxima` diz VIGIA —
   abra uma issue com o rótulo `vigia` (o texto que ele deu) e siga com o próximo item. Quem acusa é a regra, não você.

Quem diz CONTINUAR ou PARAR é o código, nunca o agente: senão ele pararia quando cansasse, ou nunca.

## Passo 0 — pode rodar?

1. Existe o arquivo `PAUSAR` na raiz, ou uma issue aberta com o rótulo `pausar` em `config.projeto.repositorio`?
   Escreva uma linha no diário ("pausada pelo dono") só se a anterior não disser isso, e pare.
2. Leia, nesta ordem: `config.projeto.documentos.instrucoes`, a `visao`, a `regua`, o topo do `diario` (as 5 últimas
   entradas) e as issues abertas do repositório.
3. O papel da rodada é o que o `loop proxima` disse ao orquestrador (sem ciclo configurado: `loop papel`, pela
   `config.escala`). O texto de cada papel está em `loop/papeis/<papel>.md`. Siga esses textos.

## Passo 1 — sanidade

`loop verificar` (os comandos de `config.verificar`). Vermelho na `main`? **O papel desta rodada é consertar isso**,
não importa a escala. Teste nunca é apagado, pulado nem afrouxado pra ficar verde.

## Passo 2 — a entrega: toda rodada muda algo que o dono VÊ

Ordem de escolha:
1. Issue aberta pelo dono (`config.projeto.dono_github`, ou rótulo `dono`) sem resposta → papel **dono**.
2. Issue `defeito` aberta → conserte (papel **dev**).
3. O próximo item que o `loop proxima` disse → implemente (papel **dev**). A fila anda de cima pra baixo
   (`config.ciclo.fila`): a prioridade média só com a alta vazia, a baixa só com a alta e a média vazias.
4. Item que pede o que o loop não tem — serviço pago, chave, cadastro, cartão, decisão que é do dono — NÃO se
   contorna: marque `- [!]` com o motivo numa frase (ex.: "[!] precisa de banco pago ou de cadastro num serviço de
   fora"), abra issue com o rótulo `bloqueado` (nunca `dono`, que o Passo 2 pegaria de volta) dizendo o que o dono precisaria decidir, e siga pro próximo item.

Tamanho: o menor pedaço que o dono consiga VER no app publicado e que esteja completo (com teste). Item grande se
divide no backlog, e a rodada entrega o primeiro pedaço. A rodada de **arquiteto** pode entregar um passo que não se
vê (é a exceção). O apoio (teste ou produto) é curto: no máximo um quarto da rodada.

Mecânica de loop escrita dentro do app é dívida: vai pro backlog com `(loop)` e pra ordem do `loop/PROTOCOLO.md`.

## Passo 3 — fechar a rodada

1. `loop verificar` de novo. Vermelho: desfaça (`git checkout .`), escreva no diário o que tentou e por que não deu,
   e pare. **Nunca suba vermelho.**
2. Lição nova, que custou caro e vai voltar? Vira armadilha numerada nas instruções do projeto.
3. **Registre**: `loop registrar --papel "<Entrega> + <Apoio>" --titulo "…" --identificado "a | b" --implementado
   "a | b" --pra-ver "<o endereço e o toque que mostram a mudança>"`. O apoio entra no papel, e o que ele achou vai
   no `--identificado` começando por "Teste:" ou "Produto:" (senão a mesa dele fica vazia). Ele tira os prints das
   telas de `config.app.telas`, mede a saúde (`config.saude`) e o design, e refaz o índice. Gravou antes de terminar
   (o juiz precisa da pasta)? Corrija só os textos depois: `loop registrar --textos <pasta> --titulo "…"`.
4. **O portão decide se a rodada fecha**: `loop portao`. Ele compara com a rodada anterior (testes, rotas sem teste,
   acessibilidade, toque, texto cortado, rolagem lateral, tela que sumiu do print e o juiz cego). Quem decide é ele.
   - **PASSA**: siga.
   - **VOLTA PRO DEV**: abra um agente NOVO como **dev de conserto**, com a saída do portão e o pedido "conserte o
     que piorou sem desfazer a entrega; `loop verificar` verde". Registre de novo (papel + "conserto") e rode o
     portão outra vez. No máximo **2 voltas**; depois desfaça o que piorou, abra issue `defeito` com a saída do
     portão, e diga no diário "portão: voltou 2 vezes, virou a issue #N".
   - A pasta da rodada devolvida **fica** em `docs/evolucao` (é o histórico do que voltou); o portão do conserto já
     compara com a última rodada que passou, não com ela. Não apague.
   - Piora de propósito: diga no diário por quê, e o dono decide. Nunca mude o portão pra ele passar.
5. Entrada no topo do diário: data e hora, o que entrou, **"Pra ver:"** (`config.projeto.publicado.endereco` + o
   caminho e o toque), o apoio feito e a **prova** (o final do `loop verificar`). O hash não existe antes do commit:
   escreva "commit desta entrada" — o hash de verdade vai no painel (`loop corrida fim_rodada --commit <hash>`).
6. Commit no `config.projeto.ramo` com mensagem dizendo o que mudou, e push. Um commit só por rodada.

## O dono falou no chat (e não na visão)

O que o dono pede na conversa vale como a `docs/visao.md`, e vence o que o loop decidiu. O agente nunca escreve na
visão: grave em `loop.config.json` → `produto.decidido_pelo_dono` (ex.: `"tarefas": ["…", "…"]`, `"nome": "…"`), com
as palavras dele, e cite na decisão de montagem (ou numa `docs/decisoes/AAAA-MM-DD-dono.md`). Tarefa do dono que
não coube na rodada vira item do backlog, na Prioridade alta, com "Serve: pedido do dono".

## Decisão em aberto: decida, com critério, e siga

Faltou uma decisão de produto que ninguém tomou (nome, marca, cor, tom, de quem é a identidade numa tela)? **Não pare
pra perguntar.** `config.produto.decidido_pelo_dono` vence sempre; `config.produto.nome: null` quer dizer que o nome
ainda não foi dado. O resto:
1. Critério do mercado, não do gosto: o que os produtos do ramo (`config.produto.nicho`) fazem — as galerias da
   rodada de designer, a biblioteca de padrões — e o que a visão pede. Duas ou três opções, a escolhida e por quê.
2. Nome: curto, fácil de falar e de escrever no celular, diz o ramo ou o que faz, sem marca de terceiro. Procure
   antes: se já é de um produto do mesmo ramo, descarte.
3. Registre em `<decisoes>/AAAA-MM-DD-HHMM-decisao-<assunto>.md` com "Decidido pelo loop — o dono pode trocar em
   `produto.decidido_pelo_dono`", e no diário. Implemente como qualquer entrega.
Só pare pelo dono quando a decisão custar dinheiro, mexer em dado pessoal ou não tiver volta.

## Nunca

- Mudar a visão, esta rotina, os papéis ou a régua (`config.design`) por conta própria — propõe no diário.
- Apagar, pular ou afrouxar teste.
- Dependência nova sem dizer no diário por quê; nunca uma que peça chave, cadastro ou pagamento.
- Segredo, token ou dado pessoal no repositório.
