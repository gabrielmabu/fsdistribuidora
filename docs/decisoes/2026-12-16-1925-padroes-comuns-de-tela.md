# Proposta do Arquiteto: padrões comuns de tela em vez de consertar tela por tela

Data: 2026-12-16 19:25 · Rodada: Dev + Arquiteto, chamada pelo vigia ("o juiz não melhora há 3 medidas
(35 → 50 → 43 itens que não atendem) — mude a abordagem antes de seguir").

## O sinal, com números

As três medidas do juiz cego não têm o mesmo número de telas — `docs/evolucao/2026-12-16-1516-dev` (7 telas, 35),
`2026-12-16-1541-dev` (11 telas, 50), `2026-12-16-1859-dev` (11 telas, 43). **Por tela: 5,0 → 4,5 → 3,9** — o total
subiu porque entraram telas, não porque piorou (atrito anotado: o vigia compara totais com bases diferentes). Mas a
queda por tela é lenta, e o motivo está em `design.juiz.por_tela`: as rodadas de design atacaram uma tela por vez
(Quem cobrar, o pedido…), e os itens que derrubam a nota se repetem em MUITAS telas de uma vez.

Itens que falharam em mais de uma tela na última medida (1859, 43 não atende):

| item da biblioteca | telas (1859) | 1541 | 1516 |
|---|---|---|---|
| ilustração vetorial no tema do negócio | **8** (todas menos Início, Carga e Caixa fechado) | 11 | 7 |
| ao lado das referências, parece do mesmo nível | **4** (Pedido, Confronto, Caixa das rotas, Quem cobrar) — nome quebrado no meio da palavra, cartões altos | 11 | 7 |
| uma cor de destaque só | **3** (Rotas do conferente, Confronto, Caixa fechado) — selos amarelo/verde/vermelho | 0 | 2 |
| cada item da lista tem UMA ação principal | **2** (Rotas do conferente, Caixa das rotas) | 2 | 1 |
| a ação mais frequente é a mais fácil de tocar | **2** (Caixa das rotas, Quem cobrar) | 1 | 0 |
| mesmo arredondamento/borda/espaço | **2** (Pedido, Confronto) | 2 | 1 |
| ícones de um mesmo conjunto | 0 (era 11) — o que a proposta de ícones atacou de uma vez, como componente, **caiu a zero** | 11 | 7 |

A prova de que o caminho certo é o componente comum já está no placar: o item de ícones saiu de 11 telas pra 0 numa
rodada só, porque entrou como um conjunto (`fs.ic`, `fs.bola`) usado em todas; a ilustração entrou só nos "respiros"
(3 telas) e continua falhando em 8.

## Opções

1. Seguir tela por tela pela fila do designer (Quem cobrar, depois Caixa das rotas, depois Rotas do conferente…):
   ~2 itens a menos por rodada; o vigia acusa de novo.
2. **Três padrões comuns, cada um usado em todas as telas de uma vez** (recomendada):
   - **cabeçalho de tela** (`fs.cabecalho(titulo, apoio)`): o título, a linha de quem/quando e o caminhão do ramo
     pequeno ao lado — a ilustração passa a existir em toda tela de trabalho, não só nos respiros;
   - **lista em linhas** (`.lista.com-valor`): um cartão só, linhas divididas por fio, nome que quebra entre
     palavras (nunca "Merca/do"), valor à direita, ação pequena de 48px na linha;
   - **etiqueta de situação neutra** (`.selo`): o ícone e a palavra em cinza, sem faixa colorida; só a diferença
     (falta/sobra) em vermelho — a cor de destaque fica sendo só o azul.
3. Trocar a régua: não é nosso (o `config.design` é do dono).

## O plano, em passos pequenos

1. **(feito nesta rodada)** Os três padrões no CSS e no `app.js`, o cabeçalho em todas as telas de trabalho (rotas
   do motorista e do conferente, dia do motorista, cliente novo, conta do cliente, conferência, caixa das rotas,
   caixa da rota, Quem cobrar), as etiquetas neutras em todas, a lista em linhas nas listas com valor (pedidos, caixa
   das rotas, Quem cobrar) — e o Quem cobrar compacto (faixa do total, pílulas de tipo, rota num select, ação
   "Receber"/"Confirmar" de 48px na linha) como a primeira tela inteira no padrão.
2. **(arquitetura)** A lista em linhas também nas Rotas do conferente e no extrato da conta do cliente, com UMA
   ação por item (a seta/"Abrir" ou "Conferir" na linha) e a faixa de resumo no topo (quantas na rua, quantas sem
   carga, quantas conferidas) — mesmo componente `.faixa` do Quem cobrar.
3. **(arquitetura)** Barra de ação fixa no alcance do polegar (um componente: `.acao-fixa`) para "Lançar pedido",
   "Conferir com as vendas" e "Fechar caixa".

## O número que vai mudar

- **Juiz cego, `design.juiz.nao_atende`: 43 → no máximo 30 nas mesmas 11 telas** ao fim do passo 1 (por tela,
  3,9 → no máximo 2,7): ilustração 8 → no máximo 2, cor de destaque única 3 → no máximo 1, nível das referências
  4 → no máximo 2, Quem cobrar 4 → no máximo 2.
- Saúde: `conferencias_navegador` 64 → 66 (o e2e do cabeçalho comum e o do Quem cobrar compacto), nenhum arquivo
  acima de 600 linhas (`maior_arquivo` continua `public/js/app.js`, abaixo de 500).
- O sinal que ela promete apagar: o vigia "o juiz não melhora" na próxima medida do juiz.
- Guia web (`legacy-scan` em `public/js`, `public/shared`, `public/app.css`): 0 achados — nada a propor por ali
  (o scan cobre ~20% da guia).
