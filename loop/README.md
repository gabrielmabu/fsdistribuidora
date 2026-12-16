# loop — arquitetura em loop, plug and play

Um time de agentes desenvolve um app sozinho, rodada após rodada (entregar → medir → criticar → propor → julgar),
medido por regras que vêm de fora e não de quem é medido. Código aberto (MIT), **sem chave, sem cadastro, sem serviço
pago**: a única conta é o GitHub, e nem servidor é preciso — a evolução vira página estática no GitHub Pages.

## Começar em 1 minuto (dá pra fazer do celular)

1. Crie um repositório vazio no GitHub.
2. Abra o [claude.ai/code](https://claude.ai/code), escolha esse repositório (na primeira vez ele pede pra conectar o
   GitHub) e cole o texto abaixo, trocando o nicho:

```
Leia https://github.com/gabrielmabu/loop/blob/main/PARTIDA.md e siga à risca, neste repositório.
O nicho é: <ESCREVA O NICHO, ex.: oficina mecânica>.
(Se quiser, diga em duas linhas o que o app TEM que fazer.)
Pode trabalhar e dar push direto na main deste repositório — eu autorizo.
Tudo que travar, faltar ou te obrigar a adivinhar, anote em docs/decisoes/atritos-do-loop.md
e, no fim da corrida, me passe o link do `node loop/cli.js contribuir atritos`.
```

3. Depois do primeiro push dele: Settings › Pages › `main`, pasta `/docs`. A evolução fica em
   `https://<seu-usuário>.github.io/<repositório>/`.
4. No fim da corrida, abra o link que ele passar e envie: é a sua contribuição pro loop.

A corrida vai até a meta, sem teto de rodadas. **Quer frear o crédito?** Acrescente ao texto: `Ponha
"max_rodadas_por_corrida": 3 em ciclo no loop.config.json.` — a corrida para em 3 e a tarefa de hora em hora continua
dali.

Ele cria sozinho a tarefa de hora em hora (que recomeça a corrida se o crédito acabar) e, da segunda sessão em
diante, usa o loop como ferramenta MCP.

## Por dentro

Ou dê o [`PARTIDA.md`](PARTIDA.md) a qualquer Claude (ou outro agente) numa pasta vazia:

```bash
npx github:gabrielmabu/loop init "pet shop"   # copia o motor pra ./loop e escreve config, docs e CLAUDE.md
node loop/cli.js doutor                       # o que falta instalar
node loop/cli.js proxima                      # o código diz CONTINUAR (qual papel, qual item) ou PARAR
```

**Contribuir é como numa Wikipédia:** quem roda o loop num nicho devolve o que travou (`loop contribuir atritos`) e
o ponto de partida do nicho (`loop contribuir nicho`), por um link pronto, sem chave — ver [`CONTRIBUINDO.md`](CONTRIBUINDO.md).
Nichos que já começam prontos: `nichos/` (pet shop).

Nasceu no laboratório Fila Viva (um app de fila pra salão); o exemplo da configuração dele está em
`exemplos/fila-viva.loop.config.json`.

| arquivo | o que faz |
|---|---|
| `critico/referencias.js` | carrega a RÉGUA de design na hora da crítica: preset público (Material 3, Apple HIG, WCAG 2.2) → design tokens W3C/DTCG (arquivo ou URL) → estilos de um arquivo do Figma (REST, `FIGMA_TOKEN`) |
| `critico/referencias.js` (`baixarVisuais`) | traz as REFERÊNCIAS VISUAIS da configuração (imagem local, URL, print de um SITE na largura de celular — direto, pelo mShots ou pelo Microlink, grátis e sem chave — ou quadro do Figma) pra pasta da rodada, ao lado dos prints |
| `critico/busca.js` | **o código escolhe a referência**: busca na web pela TAREFA de cada tela (`design.busca`), pula anúncio, rede social e domínio repetido. DuckDuckGo, sem chave — é bônus: de servidor em nuvem ele recusa, e vira aviso |
| `padroes.js` | **a biblioteca de padrões**, a referência que funciona sem rede e sem configuração: por TAREFA de tela (acompanhar status, painel de operador, escolher horário, formulário curto, tela pública, página inicial), os itens conferíveis no print, cada um com o guia público de onde saiu |
| `critico/design.js` | mede uma tela aberta no Playwright contra a régua: axe-core, alvo de toque, texto cortado, rolagem lateral, letra fora da escala, espaço fora da grade, cor fora da paleta |

A configuração de cada projeto fica em `loop.config.json`, na raiz. **Plug and play**: nenhuma chave, nenhum
cadastro. Sem configuração nenhuma, vale o preset Material 3 e a biblioteca de padrões; o resto é opcional.

**Comandos:** `node loop/cli.js init | atualizar | doutor | proxima | papel | verificar | registrar | juiz | portao | corrida | site | mcp`, rodado na raiz do projeto. Os
contratos, como ligar num projeto novo e o que ainda falta estão em `PROTOCOLO.md`; a rotina que o agente segue em
`rotina.md`, e cada papel em `papeis/`. Como servidor MCP: `claude mcp add loop -- node loop/cli.js mcp`.

| Arquivo | O que é |
|---|---|
| `cli.js` | a porta única (e a escala: quem trabalha agora) |
| `mcp.js` | o mesmo loop como servidor MCP, por stdio, sem dependência |
| `captura.js` | sobe o app e tira os prints pelos passos de `config.app` |
| `saude.js`, `verificar.js` | a saúde do código (`config.saude`) e os comandos verdes (`config.verificar`) |
| `evolucao.js` | o registro da rodada, o índice e o escritório |
| `juiz.js`, `portao.js` | o juiz cego (com tira-teima) e o portão |

**CONFERIR:** o leitor do Figma foi escrito pela documentação pública e testado contra um Figma de mentira; a rede
deste ambiente não alcança `api.figma.com`.

## O painel da corrida (ao vivo)

`node loop/cli.js corrida inicio|rodada|passo|fim_rodada|fim [--texto …] [--sessao '<get_session>']` escreve o diário
de bordo (`docs/evolucao/corrida.json`) e manda ele inteiro pro app publicado. A página é de qualquer app Express com
uma linha (`require("./loop/painel").montar(app, { raiz: __dirname })`, antes do `express.json`): `/corrida` (ou, com `projeto.publicado.evolucao`, o alto
dessa página — uma tela só, pela peça `<div data-corrida>` + `/corrida/widget.js`) mostra o que está sendo feito agora, o crédito consumido em tokens (o que cada agente de rodada
gastou — nunca dinheiro), a média por rodada, a projeção até o limite de rodadas e o limite de uso do plano.

**Sem servidor:** `node loop/cli.js site` (roda sozinho a cada `registrar`) escreve a mesma tela em `docs/index.html`,
lendo o resumo da corrida de minuto em minuto. No GitHub: Settings › Pages › `main`, pasta `/docs`. O envio ao vivo
pro app publicado é opcional (`projeto.publicado.endereco` + `painel.chave`); sem ele, o diário fica só no arquivo.
