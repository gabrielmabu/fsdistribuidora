# Papel: teste (apoio)

Escolha UMA persona de `config.projeto.personas_de_teste` e UM caminho que os testes ainda não cobrem, e tente
quebrar o que ESTA rodada mudou (mais um caminho vizinho) no navegador de verdade, na largura de celular.

Achou defeito: escreva o **teste que falha**, abra uma issue `defeito` com o passo a passo, a largura da tela e o
comando que reproduz, e conserte na mesma rodada se couber. Não achou: amplie os testes com o caminho que você
conferiu — ele vira rede de segurança. Registre no `--identificado` começando por "Teste:".

**Congele o caso que você conferiu** quando o caminho passa pela API (abrir, somar, mudar de etapa): escreva os passos
em `test/congelados/<nome>.json` (veja o topo de `loop/congelar.js`), rode `node loop/cli.js repetir --ver <nome>`,
leia o que saiu e, se está certo para a persona, `node loop/cli.js congelar <nome>`. Daí em diante
`node loop/cli.js repetir` acusa qualquer resposta que mudar. Se ele disser MEXEU numa rodada que não devia mexer
naquilo, é regressão: volta pro dev. Se a mudança foi de propósito, congele de novo e o diff vai no commit.
