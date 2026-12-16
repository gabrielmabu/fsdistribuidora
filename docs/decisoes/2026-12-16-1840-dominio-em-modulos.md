# Proposta do Arquiteto: o domínio em módulos que se registram (sem build)

Data: 2026-12-16 18:40 · Rodada: pendências (Dev + Arquiteto)

## O problema, com números

- `public/shared/dominio.js` tinha **442 linhas** no começo desta rodada; o limite da saúde é **600** por arquivo.
  Só a cobrança (lista, recebimento, confirmação do pix e a demonstração dela) somava ~110 linhas: no mesmo arquivo,
  ele iria a ~555 linhas, e a próxima entrega (despesas) passaria do limite.
- O arquivo mistura quatro assuntos: o esquema e as regras do dia da rota, o caixa (vales e fechamento), a
  demonstração (`semear` e os nomes de exemplo, ~90 linhas) e a API.
- Ele roda nos dois lados (node:sqlite no servidor, sql.js no navegador do Pages) sem build: qualquer divisão tem
  que continuar sendo `<script>` comum no navegador e `require` no node.

## As opções

1. **Deixar como está** até estourar: a próxima rodada de despesas cairia no limite e teria de dividir às pressas.
2. **ES modules (`import`/`export`)**: o navegador aceita, mas o servidor é CommonJS e a demonstração carrega por
   `<script>`; mudaria o servidor, o `api.js`, o `demo.js` e os testes de uma vez.
3. **Módulos UMD que se registram no domínio** (recomendada): `dominio.js` expõe `Dominio.estender({ rotas, semear })`
   e `Dominio.interno` (as regras que os módulos reusam: `Recusa`, `dataValida`, `lancarPedido`…). Cada módulo é um
   arquivo UMD que, no node, faz `require("./dominio.js")` e, no navegador, usa `window.Dominio`; o servidor faz
   `require` do último módulo e o `index.html` carrega os `<script>` em ordem. Sem build, sem dependência nova.

## O plano, em passos pequenos

1. **(feito nesta rodada)** `Dominio.estender` + `public/shared/cobranca.js` (pendências, recebimento, pix): a cobrança
   já nasceu fora do `dominio.js`.
2. **(feito, 2026-12-16)** `public/shared/caixa.js`: vales e fechamento de caixa saíram do `dominio.js` pelo mesmo caminho (457 → 395 linhas).
3. `public/shared/demonstracao.js`: o `semear` e os nomes de exemplo saem do `dominio.js` (só a demonstração usa).
4. Despesas (próxima entrega do dono) já nascem em `public/shared/despesas.js`.

## O número da saúde que vai mudar

- **Maior arquivo de `public/shared`: `dominio.js` 457 linhas (depois desta rodada) → no máximo 300** ao fim do
  passo 3; nenhum arquivo de `public/shared` acima de 300.
- Guia web (`legacy-scan` em `public/js` e `public/shared`): **2 achados → 0** nesta rodada (`toReversed()` no
  extrato do cliente e `structuredClone` na API da demonstração).

Sinal que a proposta promete apagar: arquivo perto do limite de 600 linhas.
