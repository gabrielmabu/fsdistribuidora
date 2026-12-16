"use strict";
// O LOOP COMO SERVIDOR MCP (contrato 9), por stdio, sem dependência: JSON-RPC 2.0, uma mensagem por linha.
// Qualquer agente que fale MCP liga o loop no projeto em que estiver (a pasta atual, com o loop.config.json):
//   claude mcp add loop -- node /caminho/para/loop/cli.js mcp
// As ferramentas são as mesmas portas do cli.js — nada de regra nova aqui, só o transporte.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { papelAgora, textoDoPapel, config } = require("./cli.js");

const VERSAO = "2025-06-18";
const cli = (args) => {
  const r = spawnSync(process.execPath, [path.join(__dirname, "cli.js"), ...args], { cwd: process.cwd(), encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 15 * 60e3 });
  return { ok: r.status === 0, texto: `${r.stdout || ""}${r.stderr ? `\n${r.stderr}` : ""}`.trim() || `(saiu com código ${r.status})` };
};
const lista = (x) => (Array.isArray(x) ? x.join(" | ") : x || "");

const FERRAMENTAS = {
  rotina: {
    descricao: "O texto da rotina do loop e dos papéis desta hora (pela escala do loop.config.json). Comece toda rodada por aqui.",
    entrada: {},
    rodar: () => {
      const p = papelAgora(config());
      const papeis = [p.entrega, p.apoio].filter(Boolean).map((n) => `\n\n────── papel: ${n} ──────\n${textoDoPapel(n) || "(sem texto)"}`).join("");
      return { ok: true, texto: `hora local ${p.hora}h — entrega: ${p.entrega}${p.apoio ? ` · apoio: ${p.apoio}` : ""}\n\n${fs.readFileSync(path.join(__dirname, "rotina.md"), "utf8")}${papeis}` };
    },
  },
  proxima: { descricao: "O ciclo: CONTINUAR (com o papel da entrega e do apoio, e o texto deles) ou PARAR (meta atingida ou travada). Chame depois de cada rodada.", entrada: {}, rodar: () => cli(["proxima"]) },
  verificar: { descricao: "Roda os comandos de loop.config.json → verificar. Verde é código 0 E a marca de verde na saída.", entrada: {}, rodar: () => cli(["verificar"]) },
  registrar_rodada: {
    descricao: "Fecha o registro da rodada: prints das telas (app.telas), saúde (saude), medida de design e o índice. Na rodada de designer, busca as referências visuais.",
    entrada: { papel: { type: "string" }, titulo: { type: "string" }, identificado: { type: "array", items: { type: "string" } }, implementado: { type: "array", items: { type: "string" } }, pra_ver: { type: "string" } },
    obrigatorio: ["papel", "titulo"],
    rodar: (a) => cli(["registrar", "--papel", a.papel, "--titulo", a.titulo, "--identificado", lista(a.identificado), "--implementado", lista(a.implementado), ...(a.pra_ver ? ["--pra-ver", a.pra_ver] : [])]),
  },
  corrigir_textos: {
    descricao: "Corrige só os textos de uma rodada já registrada (título, identificado, implementado, pra ver).",
    entrada: { pasta: { type: "string" }, titulo: { type: "string" }, identificado: { type: "array", items: { type: "string" } }, implementado: { type: "array", items: { type: "string" } }, pra_ver: { type: "string" } },
    obrigatorio: ["pasta"],
    rodar: (a) => cli(["registrar", "--textos", a.pasta, ...(a.titulo ? ["--titulo", a.titulo] : []), ...(a.identificado ? ["--identificado", lista(a.identificado)] : []), ...(a.implementado ? ["--implementado", lista(a.implementado)] : []), ...(a.pra_ver ? ["--pra-ver", a.pra_ver] : [])]),
  },
  portao: { descricao: "PASSA ou VOLTA PRO DEV: compara a rodada (a última, se não disser) com a anterior.", entrada: { pasta: { type: "string" } }, rodar: (a) => cli(["portao", ...(a.pasta ? [a.pasta] : [])]) },
  juiz_preparar: {
    descricao: "Monta um pacote CEGO pro juiz (fora do repositório): só prints, referências e itens. Chame uma vez POR JUIZ. Com desempate:true, só os itens em que os dois juízes divergiram.",
    entrada: { pasta: { type: "string" }, desempate: { type: "boolean" } }, obrigatorio: ["pasta"],
    rodar: (a) => cli(["juiz", a.desempate ? "--desempate" : "--preparar", a.pasta]),
  },
  juiz_gravar: {
    descricao: "Grava as respostas dos juízes (1 ou 2 arquivos respostas.json); com desempate:true, grava o tira-teima (1 arquivo).",
    entrada: { pasta: { type: "string" }, respostas: { type: "array", items: { type: "string" } }, desempate: { type: "boolean" } }, obrigatorio: ["pasta", "respostas"],
    rodar: (a) => cli(["juiz", a.desempate ? "--gravar-desempate" : "--gravar", a.pasta, ...a.respostas]),
  },
  init: {
    descricao: "Liga o loop na pasta atual: copia o motor pra ./loop e escreve loop.config.json, CLAUDE.md e docs/ (visão, régua, backlog, diário, placar). Nunca sobrescreve o que já existe.",
    entrada: { nicho: { type: "string" }, nome: { type: "string" } }, obrigatorio: ["nicho"],
    rodar: (a) => cli(["init", a.nicho, ...(a.nome ? ["--nome", a.nome] : [])]),
  },
  doutor: { descricao: "O que falta neste computador (Node, git, Playwright, Chromium, axe-core, configuração), com o comando de cada coisa.", entrada: {}, rodar: () => cli(["doutor"]) },
  corrida: {
    descricao: "Escreve no diário de bordo da corrida (o painel ao vivo): inicio, rodada, passo, fim_rodada (com tokens = total_tokens do agente da rodada) ou fim.",
    entrada: { tipo: { type: "string", enum: ["inicio", "rodada", "passo", "fim_rodada", "fim"] }, texto: { type: "string" }, tokens: { type: "number" }, commit: { type: "string" }, motivo: { type: "string" } },
    obrigatorio: ["tipo"],
    rodar: (a) => cli(["corrida", a.tipo, ...["texto", "tokens", "commit", "motivo"].flatMap((k) => (a[k] != null && a[k] !== "" ? [`--${k}`, String(a[k])] : []))]),
  },
  vigia: { descricao: "O juiz do próprio ciclo: OK, ou ATENÇÃO com os sinais de loop fechado (rodadas sem código, juiz parado, portão devolvendo, corridas travadas/caídas) e o que fazer.", entrada: {}, rodar: () => cli(["vigia"]) },
  contribuir: {
    descricao: "Devolve ao repositório do loop o que este projeto aprendeu: 'atritos' (o que travou, de docs/decisoes/atritos-do-loop.md) ou 'nicho' (o ponto de partida do nicho). Devolve um link pronto pro dono enviar; com enviar:true, tenta mandar direto pelo gh.",
    entrada: { tipo: { type: "string", enum: ["atritos", "nicho"] }, enviar: { type: "boolean" } }, obrigatorio: ["tipo"],
    rodar: (a) => cli(["contribuir", a.tipo, ...(a.enviar ? ["--enviar"] : [])]),
  },
  site: { descricao: "Refaz a tela única como página estática em docs/ (pro GitHub Pages: Settings › Pages › main, pasta /docs). Roda sozinho a cada registrar.", entrada: {}, rodar: () => cli(["site"]) },
};

function responder(id, result, error) { process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, ...(error ? { error } : { result }) }) + "\n"); }

function tratar(msg) {
  const { id, method, params = {} } = msg;
  if (id === undefined) return; // notificação (initialized, cancelled…): nada a responder
  if (method === "initialize") return responder(id, { protocolVersion: params.protocolVersion || VERSAO, capabilities: { tools: {} }, serverInfo: { name: "loop", version: "0.1.0" } });
  if (method === "ping") return responder(id, {});
  if (method === "tools/list") return responder(id, { tools: Object.entries(FERRAMENTAS).map(([name, f]) => ({ name, description: f.descricao, inputSchema: { type: "object", properties: f.entrada, required: f.obrigatorio || [] } })) });
  if (method === "tools/call") {
    const f = FERRAMENTAS[params.name];
    if (!f) return responder(id, null, { code: -32602, message: `ferramenta desconhecida: ${params.name}` });
    const a = params.arguments || {};
    const falta = (f.obrigatorio || []).filter((k) => a[k] === undefined);
    if (falta.length) return responder(id, { content: [{ type: "text", text: `faltou: ${falta.join(", ")}` }], isError: true });
    let r; try { r = f.rodar(a); } catch (e) { r = { ok: false, texto: e.message }; }
    return responder(id, { content: [{ type: "text", text: r.texto }], isError: !r.ok });
  }
  responder(id, null, { code: -32601, message: `método desconhecido: ${method}` });
}

let resto = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (pedaco) => {
  resto += pedaco;
  let i;
  while ((i = resto.indexOf("\n")) >= 0) {
    const linha = resto.slice(0, i).trim(); resto = resto.slice(i + 1);
    if (!linha) continue;
    let msg; try { msg = JSON.parse(linha); } catch { responder(null, null, { code: -32700, message: "JSON inválido" }); continue; }
    tratar(msg);
  }
});
