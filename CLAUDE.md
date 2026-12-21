# App de ERP de distribuidora de água (garrafões retornáveis 20L, rotas, comodato, caixa)

Este projeto é desenvolvido por um **time de agentes em loop** (a pasta `loop/`). O dono acompanha e corrige o rumo.
**Antes de qualquer coisa, leia `loop/PARTIDA.md`** — e, numa corrida, siga `loop/rotina.md` à risca.

## Regras que não se negociam

- **Nunca apague, pule nem afrouxe um teste pra ficar verde.** Todo defeito consertado ganha um teste que falhava antes.
- **Só vai pra `main` com `node loop/cli.js verificar` verde**, rodado na hora.
- **Nada de serviço pago, chave nem cadastro** sem o dono pedir: o item que precisa disso vira `[!]` no backlog.
- **Frase inteira na tela**, nunca código de erro. **Meça em 327px** de largura.
- O que o dono decidiu (`loop.config.json` → `produto.decidido_pelo_dono` e `docs/visao.md`) vence sempre.

## Onde cada coisa mora

| Arquivo | O que é |
|---|---|
| `loop/` | o motor do loop (não edite: `npx github:gabrielmabu/loop atualizar` troca ele) |
| `docs/decisoes/atritos-do-loop.md` | **o que travou no loop** (instrução que faltou, comando que falhou, regra contraditória): uma linha por atrito, com o comando e a mensagem. No fim da corrida, `node loop/cli.js contribuir atritos` devolve isso ao repositório do loop |
| `loop.config.json` | tudo que é deste projeto: produto, comandos verdes, como ver o app, régua de design |
| `docs/visao.md` | a visão — do dono, os agentes não mudam |
| `docs/backlog.md`, `docs/diario.md`, `docs/decisoes/` | o que vem, o que foi feito (com prova) e as propostas |
| `docs/evolucao/` | prints e números de cada rodada; no app em `/evolucao`, com a corrida ao vivo no alto |

## Armadilhas que já custaram caro

(cada erro deixa rastro aqui, numerado)

1. **A demonstração não pode crescer com o calendário.** O histórico da DRE ia do dia 1º do mês anterior até hoje: a cada dia a demo ganhava pedidos e o caso congelado `pedido-com-vazios` ficava vermelho sozinho, sem mexer no código. Semente da demo é sempre do mesmo tamanho, seja que dia for (teste "a demonstração tem o mesmo tamanho em qualquer dia").
2. **Verificar num cano esconde o vermelho.** `node loop/cli.js verificar | grep … && git push` foi pra `main` com o e2e
   vermelho: quem dá o código de saída é o `grep`, não o verificar. Rode o verificar sozinho (ou com `set -o pipefail`)
   e só depois commit e push.
