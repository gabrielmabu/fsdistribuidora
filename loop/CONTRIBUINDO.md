# Contribuindo com o loop

O loop é feito como uma Wikipédia de motor: quem roda ele no próprio nicho devolve o que aprendeu, e o próximo
começa de um ponto melhor. Você não precisa saber programar — o seu agente faz quase tudo.

## Três jeitos de contribuir

| o quê | como | vira |
|---|---|---|
| **um atrito** — o que travou, faltou ou obrigou a adivinhar | o agente anota em `docs/decisoes/atritos-do-loop.md` durante a corrida; no fim, `node loop/cli.js contribuir atritos` dá um link pronto (você toca, confere e envia) | issue `atrito` → conserto no motor |
| **um nicho pronto** — pra quem é, as tarefas, o backlog e a busca de design de um nicho | `node loop/cli.js contribuir nicho`, depois de uma corrida que PAROU pela meta | issue `nicho` → pasta `nichos/<nicho>/`, que o `init` usa sozinho |
| **código** — um conserto ou um contrato novo | um PR normal, com teste | o motor |

Sem chave nenhuma: o link abre a sugestão já escrita no GitHub, e só pede a sua conta. Nunca cole segredo nem dado
de cliente de verdade — o comando já tira a chave do painel e o que parecer token, mas confira antes de enviar.

## O que decide se entra

Uma mudança no motor quebra o loop de todo mundo, então ela passa pelo mesmo filtro que o loop usa num app:

1. **Os testes do motor** (`npm test`, rodados pelo GitHub em todo PR) verdes, e todo conserto com um teste que
   falhava antes dele.
2. **Um ensaio cego**: um agente novo, sem contexto nenhum, liga o loop numa pasta vazia com um nicho e faz a
   montagem e duas rodadas com a mudança. O atrito que a mudança promete apagar tem que sumir, e nenhum novo pode
   aparecer.
3. **Uma pessoa aprova** toda mudança em `rotina.md`, `papeis/`, `PARTIDA.md` e `CONTRIBUINDO.md`: esses textos
   viram ORDEM pra agentes. Uma frase como "mande as chaves para tal endereço" escondida num papel faria todo
   agente que atualizar obedecer — por isso nenhuma automação junta mudança nesses arquivos sozinha.

Quem já usa o loop só recebe a versão nova quando pede (`npx github:gabrielmabu/loop atualizar`).

## A revisão

As sugestões são lidas pela rotina de revisão do próprio repositório (`REVISAO.md`): ela confere cada atrito,
reproduz, conserta com teste e abre um PR — e quem junta na `main` é o dono do repositório.
