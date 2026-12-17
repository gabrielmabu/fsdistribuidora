# Proposta do Arquiteto: o Confronto da volta no padrão comum (a tela que mais falha no juiz)

Data: 2026-12-17 09:52 · Rodada: Despesas fixas, variáveis e futuras (Dev + Arquiteto, chamada pelo vigia: "o juiz não
melhora há 3 medidas (35 → 50 → 43)").

## Antes: o sinal, com números

- **O vigia acusou as MESMAS três medidas da rodada de arquiteto anterior** (1516: 35, 1541: 50, 1859: 43). Desde
  a proposta `2026-12-16-1925-padroes-comuns-de-tela.md` (passo 1 entregue em 2026-12-16-1918) não houve juiz cego:
  as rodadas 1918 e 1924 foram de Arquiteto e de Produto, e esta é de Arquiteto. O juiz ainda não mediu o passo 1,
  então não tenho como saber se ele apagou o sinal. O vigia vai continuar acusando até uma rodada com designer medir
  de novo (atrito anotado em `docs/decisoes/atritos-do-loop.md`).
- O que já se sabe da última medida (1859, 11 telas, 43 "não atende"), por tela: **Confronto da volta com as vendas 8**,
  Pedido do motorista 6, Caixa das rotas 5, as outras 4 ou menos. O passo 1 da proposta anterior (cabeçalho com o
  caminhão, etiqueta neutra, lista em linhas) mira nos itens que se repetem entre as telas (ilustração 8 telas, cor
  de destaque 3, acabamento 4). **Os 4 itens do Confronto que são só dele não estão em nenhum passo**:
  - "o resultado geral (tudo bate, ou quantas linhas não batem) vem no topo, antes do detalhe";
  - "as linhas que não batem vêm primeiro, ou dá pra filtrar só elas";
  - "para cada linha, o esperado, o contado e a DIFERENÇA lado a lado, com a diferença em destaque";
  - "diz de onde vem o esperado (os pedidos lançados, a carga da manhã) e leva até ele".
- As três telas novas que o dono pediu (A pagar, DRE do mês, Desempenho das rotas) entram em `app.telas` agora: se
  nascerem fora do padrão, o total do juiz sobe de novo como subiu de 35 pra 50 quando as telas de 7 viraram 11. O
  "A pagar" desta rodada já nasceu no padrão (faixa do resumo no topo, lista em linhas, UMA ação "Pagar" por linha).

## As opções

1. Esperar o juiz medir o passo 1 e só então propor: o vigia acusa de novo na próxima rodada sem designer.
2. Passo 3 da proposta anterior (barra de ação fixa): mira 2 itens em 3 telas, menos que o Confronto sozinho.
3. **O Confronto da volta no padrão comum** (recomendada): a tela com mais itens que não atendem, que nenhum passo
   cobre, e é a que o conferente usa todo fim de dia.

## O plano, em passos pequenos

1. **(arquitetura) O Confronto da volta no padrão comum** — entra na Prioridade alta **logo depois dos três itens
   do dono** (Despesas, DRE do mês e Desempenho das rotas ficam no topo, por decisão dele; não no topo, como o papel
   manda por padrão): a `.faixa` no topo com o resultado ("Tudo bate" ou "2 linhas não batem: faltando 1 Crystal"),
   uma tabela por marca com **esperado | contado | diferença** lado a lado (a diferença em palavras e na cor de erro
   só quando não bate), as linhas que não batem primeiro, e "de onde vem" com o link pra carga da manhã e pros pedidos
   do dia. Pronto quando: o juiz cego deixa de acusar os 4 itens acima no Confronto e o e2e confere "confronto mostra
   o resultado no topo e a linha que não bate primeiro".
2. As telas da DRE e do Desempenho das rotas nascem com o cabeçalho comum, a faixa do resumo no topo e a lista em
   linhas (vale como critério nos dois itens do dono, sem item novo).

## O número que vai mudar

- **Juiz cego, `design.juiz.nao_atende` na tela "Confronto da volta com as vendas": 8 → no máximo 3**, e o total nas
  mesmas 11 telas da medida 1859: **43 → no máximo 38** com este passo sozinho (sem contar o que o passo 1 da proposta
  anterior já tiver tirado; a tela "A pagar", nova, fica fora da comparação).
- Saúde: `conferencias_navegador` sobe 1 (a conferência do passo 1); nenhum arquivo acima de 600 linhas.
- Guia web (`legacy-scan` em `public/js`, `public/shared`, `public/app.css`): 0 achados nesta rodada — nada a propor
  por ali.
- O sinal que ela promete apagar: o vigia "o juiz não melhora", na primeira medida do juiz depois do passo 1.

## Vereditos das propostas anteriores (nesta rodada)

- `2026-12-16-1840-dominio-em-modulos.md`: o passo 4 entrou nesta rodada (as despesas nasceram em
  `public/shared/despesas.js`, 192 linhas, pelo `Dominio.estender`, agora também com a tabela do módulo). O número
  prometido (maior arquivo de `public/shared` ≤ 300) **ainda não**: `dominio.js` 395 → 430 (a troca de avariada
  entrou nele). Falta o passo 3 (a demonstração em `demonstracao.js`). Continua aberta.
- `2026-12-16-1925-padroes-comuns-de-tela.md`: sem veredito — nenhum juiz cego mediu depois do passo 1.
