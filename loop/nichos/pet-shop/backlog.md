# Backlog

A corrida pega o primeiro item aberto da Prioridade alta; vazia a alta, o da média; vazias as duas, o da baixa.
`[ ]` aberto · `[~]` fazendo · `[x]` feito (com a data e o commit) · `[!]` bloqueado (pede serviço pago, chave,
cadastro ou decisão do dono — a linha diz o quê).

As tarefas são as da decisão do nicho (`docs/decisoes/*-nicho-*.md`) enquanto a visão do dono não vier.

## Prioridade alta

- [ ] Desfazer o último passo tocado por engano no painel (ex.: "Avisar que está pronto" antes da hora). Serve: tarefa 1. Pronto quando: o cartão mostra "Voltar um passo" depois de andar, o servidor tem teste de voltar (e de não voltar antes de "agendado"), e o e2e anda e volta a 327px.
- [ ] O tutor marca banho ou tosa num horário livre (`/marcar`): escolhe o serviço, o dia e um horário que ainda não está tomado, e recebe o link de acompanhar. Serve: tarefa 3. Pronto quando: o servidor recusa horário já tomado e dia passado (testes), e o e2e marca a 327px e o pet aparece no painel daquele dia.
- [ ] Ficha do pet na recepção: raça, porte e cuidados (alergia, medo de secador, morde) no formulário, e os cuidados aparecem em destaque no cartão do painel. Serve: tarefa 4. Pronto quando: teste do servidor guarda e devolve os campos (com teto de tamanho), e o e2e vê o cuidado no cartão a 327px.
- [ ] Histórico do pet: no cartão, "último banho em <data>: <serviço>" quando o mesmo pet (mesmo nome e mesmo telefone) já veio antes. Serve: tarefa 5. Pronto quando: teste do servidor com duas visitas em dias diferentes, e o e2e mostra a frase no cartão.
- [ ] A tela do tutor diz quantos pets estão na frente do dele no banho de hoje ("tem 2 pets antes do Biscoito"), só enquanto ele ainda não entrou no banho. Serve: tarefa 2. Pronto quando: teste do servidor da contagem (sem nome de outro pet na resposta) e o e2e vê a frase.

## Prioridade média

- [ ] O painel deixa ver o dia de amanhã (os banhos marcados), sem poder andar o estado de um dia que ainda não chegou. Serve: tarefa 1. Pronto quando: teste do servidor do dia escolhido e e2e trocando de dia.
- [!] Avisar o tutor por WhatsApp ou SMS quando o pet fica pronto — precisa de serviço pago ou cadastro num serviço de fora (API do WhatsApp, operadora de SMS). Hoje o "Copiar o link do tutor" cobre isso de graça.

## Prioridade baixa

- [ ] Ícone e manifesto pra instalar o painel na tela inicial do celular do balcão. Serve: tarefa 1. Pronto quando: o e2e confere o manifesto servido e o ícone.

## Ideias pra pesquisar (a rotina de produto preenche)
