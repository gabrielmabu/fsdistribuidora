# Proposta do Designer: Quem cobrar compacto, com as pendências na primeira tela

Data: 2026-12-16 19:05 · Rodada: ilustração do ramo (Dev + Designer), pasta `docs/evolucao/2026-12-16-1859-dev`

## O problema, com os números do juiz cego

Última medição gravada (`docs/evolucao/2026-12-16-1541-dev/rodada.json` → `design.juiz`, 3 juízes, 11 telas):
**50 itens não atendem**. 33 deles são os três itens que as rodadas de ícones e de ilustração atacam (ícones 11,
ilustração 11, acabamento 11); o juiz desta pasta, que o orquestrador roda, mede o efeito delas.

**A pior tela é "Quem cobrar": 7 não atende**, sozinha mais que qualquer outra. Além dos três de sempre, os juízes
acusaram: "A lista é compacta: dá pra ver vários itens numa tela de celular sem rolar", "Cada item da lista tem UMA
ação principal destacada; as outras são secundárias e menores", "O estado atual … se lê de relance, no topo" e "A ação
mais frequente desta tela é a mais fácil de tocar".

No print desta rodada (`11-pendencias.jpg`, 327px): o título, a frase, **cinco cartões de resumo** e **dois selects
empilhados** ocupam a primeira tela inteira — a primeira pendência só aparece depois de rolar, e cada pendência é um
cartão de ~230px com um botão de largura cheia (três por tela). Nas referências: `ref-3.png` (Ledger Book, extrato do
cliente) põe o saldo num número grande no topo, os filtros numa fileira de botões-pílula e as linhas divididas por
um fio, com o valor à direita; `ref-1.png` (DBP Drive) mostra a lista de pedidos em linhas finas, nome em cima e
valor embaixo, com as ações pequenas na mesma linha.

## A régua consultada

- Biblioteca de padrões, tarefa `painel-operador` ("Quem cobrar" em `config.design.telas`): lista compacta, uma ação
  principal por item, estado no topo.
- Guia web `form-factor-adaptation` (Modern Web Guidance): alvo de toque ≥ 44px também nas ações menores; nada
  cortado nem rolando de lado até 320px; layout do componente por container query, não pela largura da tela.
- Guia web `accessibility`: os filtros em pílula continuam controles de formulário de verdade (radio com rótulo),
  não `div` clicável.

## O plano, em passos pequenos

1. **(design)** Quem cobrar compacto: o resumo vira UMA faixa (A receber grande + "11 fiado · 7 em parte · pix R$ …"
   numa linha), os filtros de tipo viram pílulas numa fileira que rola dentro dela (radio estilizado, 44px), a rota
   fica num select só; cada pendência vira uma LINHA dividida por fio (ícone da situação, nome, rota e há quantos
   dias; o valor à direita, já feito nesta rodada) com a ação ("Receber" ou "Confirmar pix") num botão pequeno de 44px
   à direita, abrindo o formulário só quando tocado. Pronto quando: a 327px a primeira pendência aparece sem rolar e
   cabem pelo menos 5 numa tela (e2e "quem cobrar mostra 5 pendências na primeira tela").
2. O mesmo padrão de linha nos pedidos do dia do motorista e no caixa das rotas (lista com fio, não cartão).

## O número que vai mudar

- **Juiz cego, tela "Quem cobrar": 7 → no máximo 3** não atende ao fim do passo 1 (passam "lista compacta", "uma ação
  principal por item", "estado no topo" e "ação mais frequente fácil de tocar").
- **Total: o que o juiz desta pasta medir − 4** (meta de referência: das 50, no máximo 28 depois de ícones e
  ilustração, então **no máximo 24**).

Copiar o padrão (linha com fio, valor à direita, filtros em pílula, saldo grande no topo), nunca a marca nem a arte
das referências.
