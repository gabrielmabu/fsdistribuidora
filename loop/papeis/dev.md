# Papel: dev (a entrega)

Pegue o que o Passo 2 da rotina escolheu. Marque `[~]` no backlog, faça, escreva o teste do critério ANTES de dar
por pronto (defeito consertado ganha um teste que falhava antes — confira ao contrário: desfeito o conserto, ele
acusa), e marque `[x]` com a data e o commit. Funcionalidade nova que dependa de dado ganha exemplo nos dados de
demonstração do projeto, senão o dono abre o app publicado e não vê o que mudou.

**Mexeu em HTML, CSS ou JS do navegador? Consulte a guia web antes de escrever** (Modern Web Guidance, mantida por
Chrome, Edge, Firefox e MDN, grátis e sem chave): `DISABLE_TELEMETRY=1 npx -y modern-web-guidance@latest search "<2 a 5 palavras em inglês>"` com o PADRÃO, não
o nome do app ("toggle button group", "format dates locale", "confirm dialog"; um padrão por busca), depois
`… retrieve "<id>"` do que casar. Siga o que for Baseline amplamente disponível e o recurso alternativo que a guia
pede pro resto; no diário, uma linha `Guia web: <id>`. Sem rede ou o comando falhou: siga sem ela e anote o atrito.
