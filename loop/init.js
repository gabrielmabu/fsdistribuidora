"use strict";
// loop init "<nicho>" [--nome "<nome do produto>"] [--quem-usa "<quem usa>"] [--forcar]
//
// LIGA o loop num projeto: copia o motor pra ./loop/ (o projeto fica com tudo dentro — funciona offline, numa nuvem
// sem npm e sem depender de onde veio) e escreve o que é do projeto: loop.config.json, a visão, a régua, o backlog,
// o diário, o placar, a rotina e o CLAUDE.md. NUNCA sobrescreve um arquivo do projeto que já existe (só com
// --forcar); o motor em ./loop/ é sempre trocado — é assim que se atualiza (`loop atualizar` é o mesmo sem nicho).
//
// Depois disso o projeto ainda NÃO tem app: a primeira rodada que o `loop proxima` pede é a de MONTAGEM
// (loop/papeis/montagem.md), que sobe o app mínimo, os testes e diz ao loop como ver o app (config.app).
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");

const MOTOR = path.resolve(__dirname);
const FORA_DO_MOTOR = new Set([".git", "node_modules", "test", ".github", "package-lock.json"]);

function copiarMotor(destino) {
  fs.rmSync(destino, { recursive: true, force: true });
  fs.mkdirSync(destino, { recursive: true });
  const copiar = (de, para) => {
    for (const n of fs.readdirSync(de)) {
      if (FORA_DO_MOTOR.has(n)) continue;
      const a = path.join(de, n), b = path.join(para, n);
      if (fs.statSync(a).isDirectory()) { fs.mkdirSync(b, { recursive: true }); copiar(a, b); } else fs.copyFileSync(a, b);
    }
  };
  copiar(MOTOR, destino);
}

// o ramo em que a sessão está: na nuvem do Claude Code ela nasce num ramo próprio (claude/...) e só pode empurrar nele
function ramoDoGit(raiz) {
  try { return execFileSync("git", ["branch", "--show-current"], { cwd: raiz, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || null; } catch { return null; }
}

function repositorioDoGit(raiz) {
  try {
    const url = execFileSync("git", ["remote", "get-url", "origin"], { cwd: raiz, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    const m = url.match(/github\.com[:/]([^/]+\/[^/.]+?)(?:\.git)?$/) || url.match(/\/git\/([^/]+\/[^/.]+?)(?:\.git)?$/);
    return m ? m[1] : null;
  } catch { return null; }
}

function config({ nicho, nome, quemUsa, repositorio, ramo, rodadas }) {
  return {
    produto: { nome: nome || null, nicho, quem_usa: quemUsa || null, decidido_pelo_dono: {} },
    projeto: {
      repositorio, dono_github: repositorio ? repositorio.split("/")[0] : null, ramo: ramo || "main",
      // endereço publicado é OPCIONAL: sem ele, o painel e a evolução funcionam no computador (npm start)
      publicado: { endereco: null, ver: [], evolucao: "/evolucao", painel: "/corrida", demo: { comando: null, pasta: "app" }, _demo: "o app de demonstração no Pages (sem servidor nem conta): a montagem escreve o comando que gera a versão estática em $DEMO_SAIDA" },
      documentos: { instrucoes: "CLAUDE.md", visao: "docs/visao.md", regua: "docs/regua.md", diario: "docs/diario.md", backlog: "docs/backlog.md", decisoes: "docs/decisoes", placar: "docs/decisoes/placar.md", evolucao: "docs/evolucao" },
      personas_de_teste: [],
    },
    ciclo: { max_rodadas_por_corrida: rodadas || null, _max_rodadas_por_corrida: "sem teto: a corrida vai até a meta. Quer frear o crédito? Ponha um número (ex.: 3).", medir_a_cada: 3, arquiteto_a_cada: 6, apoio: ["teste", "produto"], travado_depois_de: 3, fila: ["Prioridade alta", "Prioridade média", "Prioridade baixa"], parar_quando: { juiz_nao_atende_max: 4, fila_vazia: true } },
    painel: { rota: "/corrida", chave: crypto.randomBytes(18).toString("base64url"), _chave: "não guarda dinheiro nem dado de ninguém: só impede que um estranho escreva no painel. LOOP_PAINEL_CHAVE no servidor ganha desta." },
    escala: { fuso_horas: -3, entrega: "dev", apoio: { par: "teste", impar: "produto" }, no_lugar_do_apoio: {} },
    // a MONTAGEM preenche: os comandos que dizem "verde" e como o loop vê o app
    verificar: [],
    app: {},
    // casos da API congelados (node loop/cli.js congelar <nome>); o repetir entra no verificar desde a montagem
    congelar: { pasta: "test/congelados", ignorar: ["criada_em", "atualizada_em", "criado_em", "atualizado_em"], _ignorar: "campos que mudam a cada execução (hora, código sorteado): o campo tem que existir, o valor não entra na comparação" },
    saude: { arquivos: ["server.js"], pastas: ["src", "lib", "public"], rotas: { arquivo: "server.js", padrao: "app\\.(?:get|post|put|delete|patch)\\(\"([^\"]+)\"", prefixo: "/api/", pedacos_ignorados: ["api"] }, extensoes: ["js", "ts", "html", "css"], ignorar: [], limite_linhas: 600, testes: "test", contar: { testes_servidor: "^test\\(", conferencias_navegador: "^\\s*(await\\s+)?conferir\\(" } },
    design: {
      preset: "material3", tokens: null, figma: null, visuais: [],
      busca: { quantas_por_tela: 1, telas: {}, galerias: [
        { modelo: "https://www.bing.com/images/search?q={q}", consulta: `${nicho} app ui` },
        { modelo: "https://www.bing.com/images/search?q={q}", consulta: `${nicho} app mobile design` },
        { modelo: "https://dribbble.com/search/{q-}", consulta: `${nicho} app` },
      ] },
      telas: {}, acabamento: "acabamento-visual",
    },
  };
}

const ARQUIVOS = ({ nicho, nome }) => ({
  "docs/visao.md": `# Visão — ${nome || `app de ${nicho}`}

**Esta página é do dono. Os agentes leem e seguem; nunca mudam.** Escreva com as suas palavras e apague o que não
servir. Enquanto ela estiver só com as perguntas, a montagem decide com critério de mercado e registra em
\`docs/decisoes/\` — e o que você escrever aqui depois vence.

- **Pra quem é:** (quem abre o app todo dia, no celular de quem, em que momento do dia)
- **O problema:** (o que essa pessoa faz hoje na mão, no papel ou no WhatsApp, e onde dói)
- **As 3 a 5 tarefas que o app TEM que fazer bem:** (uma por linha, numeradas: elas viram o "Serve: tarefa N" do backlog)
- **O que NÃO é:** (o que fica de fora de propósito)
- **Meta mestre:** (como você sabe que deu certo — um número ou uma cena)
`,
  "docs/regua.md": `# A régua: o que é "profissional" aqui, medido

1. Funciona no celular de 327px de largura, sem rolar de lado; botão com pelo menos 44px e na frente.
2. Toda tela tem teste no navegador (o caminho de quem usa), e todo defeito consertado ganha um teste que falhava antes.
3. Toda rota do servidor tem teste. Frase inteira na tela, nunca código de erro.
4. Nada de dado pessoal em tela pública; senha e chave só com hash no banco.
5. O juiz cego (loop/papeis/juiz.md) acha no máximo \`ciclo.parar_quando.juiz_nao_atende_max\` itens que não atendem.
`,
  "docs/backlog.md": `# Backlog

A corrida pega o primeiro item aberto da Prioridade alta; vazia a alta, o da média; vazias as duas, o da baixa.
\`[ ]\` aberto · \`[~]\` fazendo · \`[x]\` feito (com a data e o commit) · \`[!]\` bloqueado (pede serviço pago, chave,
cadastro ou decisão do dono — a linha diz o quê).

## Prioridade alta

## Prioridade média

## Prioridade baixa

## Ideias pra pesquisar (a rotina de produto preenche)
`,
  "docs/diario.md": "# Diário\n\nUma entrada por rodada, a mais nova em cima, com a prova (comando, resultado, link pra ver).\n",
  "docs/decisoes/placar.md": ["# Placar", "", "As propostas do Arquiteto e do Designer, e se elas acertaram pelos números (ver loop/papeis/arquiteto.md e designer.md).",
    "O loop lê as tabelas de contagem de cada seção (o nome da linha e o número); as propostas vão embaixo, uma linha cada.", "",
    ...["Arquiteto", "Designer"].flatMap((p) => [`## ${p}`, "", "| conta | quantas |", "|---|---|", "| rodadas | 0 |", "| propostas | 0 |", "| nada a propor | 0 |",
      "| acertou | 0 |", "| cumpriu em parte | 0 |", "| não mexeu | 0 |", "| piorou | 0 |", "| rodadas de entrega gastas | 0 |", "",
      "| proposta | número que devia mudar | antes | depois | veredito |", "|---|---|---|---|---|", ""])].join("\n"),
  "docs/rotina.md": "# Rotina\n\nCada chamada é uma CORRIDA: siga `loop/rotina.md` (\"A corrida\") até o `node loop/cli.js proxima` dizer PARAR. O que é deste projeto mora no `loop.config.json`.\n",
});

const CLAUDE = ({ nicho, nome }) => `# ${nome || `App de ${nicho}`}

Este projeto é desenvolvido por um **time de agentes em loop** (a pasta \`loop/\`). O dono acompanha e corrige o rumo.
**Antes de qualquer coisa, leia \`loop/PARTIDA.md\`** — e, numa corrida, siga \`loop/rotina.md\` à risca.

## Regras que não se negociam

- **Nunca apague, pule nem afrouxe um teste pra ficar verde.** Todo defeito consertado ganha um teste que falhava antes.
- **Só vai pra \`main\` com \`node loop/cli.js verificar\` verde**, rodado na hora.
- **Nada de serviço pago, chave nem cadastro** sem o dono pedir: o item que precisa disso vira \`[!]\` no backlog.
- **Frase inteira na tela**, nunca código de erro. **Meça em 327px** de largura.
- O que o dono decidiu (\`loop.config.json\` → \`produto.decidido_pelo_dono\` e \`docs/visao.md\`) vence sempre.

## Onde cada coisa mora

| Arquivo | O que é |
|---|---|
| \`loop/\` | o motor do loop (não edite: \`npx github:gabrielmabu/loop atualizar\` troca ele) |
| \`docs/decisoes/atritos-do-loop.md\` | **o que travou no loop** (instrução que faltou, comando que falhou, regra contraditória): uma linha por atrito, com o comando e a mensagem. No fim da corrida, \`node loop/cli.js contribuir atritos\` devolve isso ao repositório do loop |
| \`loop.config.json\` | tudo que é deste projeto: produto, comandos verdes, como ver o app, régua de design |
| \`docs/visao.md\` | a visão — do dono, os agentes não mudam |
| \`docs/backlog.md\`, \`docs/diario.md\`, \`docs/decisoes/\` | o que vem, o que foi feito (com prova) e as propostas |
| \`docs/evolucao/\` | prints e números de cada rodada; no app em \`/evolucao\`, com a corrida ao vivo no alto |

## Armadilhas que já custaram caro

(cada erro deixa rastro aqui, numerado)
`;

function init(args, raiz = process.cwd()) {
  const forcar = args.includes("--forcar");
  const pegar = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };
  const atualizar = args[0] === "atualizar";
  const nicho = atualizar ? null : args.find((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
  const destino = path.join(raiz, "loop");
  if (path.resolve(destino) === MOTOR) throw new Error("rode o init na pasta do PROJETO, não dentro do próprio motor");
  copiarMotor(destino);
  const feito = ["loop/ (o motor)"];
  if (atualizar) return { feito, pulado: [] };
  if (!nicho) throw new Error('diga o nicho: loop init "pet shop" (e, se quiser, --nome "Nome" --quem-usa "quem usa")');
  const dados = { nicho, nome: pegar("--nome"), quemUsa: pegar("--quem-usa"), rodadas: Number(pegar("--rodadas")) || null, repositorio: repositorioDoGit(raiz), ramo: ramoDoGit(raiz) };
  const escrever = (rel, conteudo) => {
    const f = path.join(raiz, rel);
    if (fs.existsSync(f) && !forcar) return false;
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, conteudo);
    return true;
  };
  const pulado = [];
  const todos = { "loop.config.json": JSON.stringify(config(dados), null, 2) + "\n", ...ARQUIVOS(dados), "CLAUDE.md": CLAUDE(dados) };
  // NICHO PRONTO (nichos/<nicho>/, contribuído por quem já rodou o loop nele): a montagem parte da decisão de lá, o
  // backlog já nasce com as tarefas, e a busca de design já sabe o que procurar. A visão do dono continua vencendo.
  const pronto = nichoPronto(nicho);
  if (pronto) {
    const cfg = JSON.parse(todos["loop.config.json"]);
    const n = pronto.ajustes || {};
    if (n.produto?.quem_usa && !cfg.produto.quem_usa) cfg.produto.quem_usa = n.produto.quem_usa;
    if (n.design?.busca?.telas) cfg.design.busca.telas = { ...n.design.busca.telas, ...(cfg.design.busca.telas || {}) };
    if (n.design?.telas) cfg.design.telas = { ...n.design.telas, ...(cfg.design.telas || {}) };
    todos["loop.config.json"] = JSON.stringify(cfg, null, 2) + "\n";
    if (pronto.backlog) todos["docs/backlog.md"] = pronto.backlog;
    // o estudo do ramo que alguém já fez neste nicho: as frequências valem; o que ESTE app tem começa do zero
    if (pronto.capacidades) todos["docs/capacidades.json"] = JSON.stringify({ ...pronto.capacidades,
      capacidades: (pronto.capacidades.capacidades || []).map(({ prova, ...c }) => ({ ...c, estado: c.estado === "bloqueado" || c.estado === "fora" ? c.estado : "falta" })) }, null, 2) + "\n";
    if (pronto.decisao) todos[`docs/decisoes/${new Date().toISOString().slice(0, 10)}-nicho-${pronto.slug}.md`] =
      `> **Ponto de partida do nicho** — veio de \`loop/nichos/${pronto.slug}/\` (o que outra pessoa aprendeu rodando o loop neste nicho).\n` +
      "> A montagem parte daqui: não pesquise o mercado de novo, confira. O nome e o resto podem mudar; a `docs/visao.md` do dono vence.\n\n" + pronto.decisao;
    feito.push(`nicho pronto: ${pronto.slug}`);
  }
  for (const [rel, txt] of Object.entries(todos)) (escrever(rel, txt) ? feito : pulado).push(rel);
  // O LOOP COMO FERRAMENTA (MCP): a partir da próxima sessão, o Claude Code abre com mcp__loop__proxima,
  // __verificar, __registrar_rodada… prontos. Junta com o que já existir; nunca apaga servidor de ninguém.
  const juntarJson = (rel, mexer) => {
    const f = path.join(raiz, rel);
    let j = {}; try { j = JSON.parse(fs.readFileSync(f, "utf8")); } catch { if (fs.existsSync(f)) { pulado.push(`${rel} (não é JSON — não mexi)`); return; } }
    const antes = JSON.stringify(j); mexer(j);
    if (JSON.stringify(j) === antes) return;
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n"); feito.push(rel);
  };
  juntarJson(".mcp.json", (j) => { j.mcpServers = j.mcpServers || {}; if (!j.mcpServers.loop) j.mcpServers.loop = { command: "node", args: ["loop/cli.js", "mcp"] }; });
  // sem isso o Claude Code pergunta se aprova o servidor do projeto — e a tarefa agendada não tem ninguém pra responder
  juntarJson(".claude/settings.json", (j) => { const l = j.enabledMcpjsonServers || []; if (!l.includes("loop")) j.enabledMcpjsonServers = [...l, "loop"]; });
  fs.mkdirSync(path.join(raiz, "docs", "evolucao"), { recursive: true });
  const gi = path.join(raiz, ".gitignore");
  const linhas = fs.existsSync(gi) ? fs.readFileSync(gi, "utf8") : "";
  if (!/^node_modules\/?$/m.test(linhas)) fs.appendFileSync(gi, (linhas && !linhas.endsWith("\n") ? "\n" : "") + "node_modules/\n");
  return { feito, pulado };
}

function nichoPronto(nicho) {
  const slug = require("./contribuir").slug(nicho);
  const dir = path.join(MOTOR, "nichos", slug);
  if (!slug || !fs.existsSync(dir)) return null;
  const ler = (f) => { try { return fs.readFileSync(path.join(dir, f), "utf8"); } catch { return null; } };
  let ajustes = null; try { ajustes = JSON.parse(ler("nicho.json")); } catch {}
  let capacidades = null; try { capacidades = JSON.parse(ler("capacidades.json")); } catch {}
  return { slug, decisao: ler("decisao.md"), backlog: ler("backlog.md"), ajustes, capacidades };
}

module.exports = { init, config, copiarMotor, nichoPronto };

if (require.main === module) {
  try {
    const r = init(process.argv.slice(2));
    console.log(`feito: ${r.feito.join(", ")}`);
    if (r.pulado.length) console.log(`já existia (não mexi; --forcar sobrescreve): ${r.pulado.join(", ")}`);
    const ramo = ramoDoGit(process.cwd());
    if (ramo && ramo !== "main") console.log(`\natenção: o ramo é "${ramo}" (projeto.ramo). O Pages lê a main — se o dono ainda não disse "pode trabalhar direto na main" no chat, pergunte UMA vez, ANTES do primeiro commit.`);
    console.log("\npróximos passos: crie a tarefa agendada de hora em hora (o texto está em loop/PARTIDA.md, seção 1) · node loop/cli.js doutor · leia loop/PARTIDA.md");
  } catch (e) { console.error(e.message); process.exit(2); }
}
