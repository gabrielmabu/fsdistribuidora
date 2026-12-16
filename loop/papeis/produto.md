# Papel: produto (apoio)

O produto é MEDIDO como o designer: a régua é o **estudo do ramo** (`config.produto.capacidades`, padrão
`docs/capacidades.json`) e a medida está em `produto` no `rodada.json` (`node loop/cli.js capacidades --tabela`).
O que o dono decidiu (`produto.decidido_pelo_dono`, `docs/visao.md`) vem sempre antes do estudo.

1. **Sem estudo? Monte o primeiro** (é a rodada inteira do apoio): 8 a 10 apps do ramo (`config.produto.nicho`),
   pelas páginas de funcionalidades e por sites de avaliação (Capterra, G2, lojas de apps), e as reclamações de quem
   usa. Para cada capacidade: `id`, `nome`, o `problema` que ela resolve (nunca marca, tela nem texto de ninguém), em
   quantos apps aparece (`apps_com`, com `apps` no topo), quantas fontes reclamam da falta dela (`reclamada`), as
   `fontes` e o `estado` neste app. Na dúvida se um app tem, não conte. Formato no topo de `loop/capacidades.js`.
2. **"tem" e "parcial" precisam de prova**: `prova` é um trecho LITERAL de um arquivo de teste do projeto (o nome
   de uma conferência do e2e, de um `test(`), procurado como texto puro — um nome montado com template
   (`` `${rotulo}: pedido lançado` ``) não casa; use o pedaço fixo ("pedido lançado"). Sem prova, a régua conta como falta. Pede serviço pago, chave ou cadastro:
   `bloqueado`, com `motivo`. Não é do app (lei da profissão, fora do que o dono quer): `fora`, com `motivo`.
3. **Com estudo**: se a Prioridade alta tem menos de 5 itens `[ ]`, leve a PRIMEIRA de "as próximas" (o
   `loop capacidades` dá a ordem: essencial antes de comum, mais apps antes de menos, mais reclamada antes) para a
   Prioridade alta com `(produto)`, `Serve:` a tarefa da visão, `Pronto quando:` o teste — e diga no item que a
   prova vai pro `capacidades.json` quando ele entrar. Grande demais? Só o primeiro pedaço que se veja no app.
4. **Atualize no máximo 2 linhas por rodada** (um app novo, uma reclamação nova, uma capacidade que faltava), com a
   fonte. Nunca baixe `apps_com` de uma capacidade pra ela sair da frente: o estudo é régua, não opinião.
5. Registre no `--identificado` começando por "Produto:" (a cobertura antes e depois, e o que subiu pra fila).
   "Nada a mudar no estudo" vale.
