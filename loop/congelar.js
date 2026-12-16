"use strict";
// CONGELAR E REPETIR: o caso que deu certo vira prova, e cada mudança depois diz o que mexeu nele.
//
//   node loop/cli.js congelar <nome>     roda o caso num app novo e ACEITA o que saiu (grava as respostas)
//   node loop/cli.js repetir [nome…]     roda os casos congelados contra o código de agora e mostra o que mexeu
//   node loop/cli.js repetir --ver <nome> roda o caso e mostra o que sai, sem comparar nem gravar (pra decidir se congela)
//
// O jeito de trabalhar: escreva os passos do caso → `repetir --ver` → leia o que saiu → está certo? `congelar`.
// Daí em diante `repetir` (que pode entrar no verificar) acusa qualquer resposta que mudou, campo por campo. Mudou
// DE PROPÓSITO? Rode `congelar <nome>` de novo e o diff entra no commit — quem revisa vê o antes e o depois.
//
// loop.config.json → congelar: { pasta: "test/congelados", ignorar: ["criada_em", "atualizada_em"] }
//   ignorar: campos que mudam a cada execução (hora, sorteio) — o valor vira "‹ignorado›", a presença do campo conta;
//   se o valor reaparece dentro de outro texto (um link com o código), vira "‹ignorado›" ali também. O endereço do
//   app (que muda de porta a cada vez) vira "{base}" em qualquer texto.
//
// Um caso (<pasta>/<nome>.json) — cada caso roda num app NOVO (app.iniciar), então um não suja o outro:
//   { "porque": "o que este caso prova",
//     "passos": [
//       { "api": { "metodo": "POST", "url": "/api/os", "corpo": { … } }, "guardar": { "os": "id" } },
//       { "api": { "metodo": "GET", "url": "/api/os/{os}" } } ] }
//   guardar: { variavel: "caminho.na.resposta" } — usada como {variavel} nos passos seguintes
//   Depois de `congelar`, cada passo ganha "resposta": { status, corpo } — o que foi aceito.
const fs = require("node:fs");
const path = require("node:path");
const { subirApp } = require("./captura.js");

const IGNORADO = "‹ignorado›";

function pegar(obj, caminho) {
  return String(caminho).split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
function trocar(v, vars) {
  if (typeof v === "string") return v.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  if (Array.isArray(v)) return v.map((x) => trocar(x, vars));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trocar(x, vars)]));
  return v;
}
// o que muda a cada execução sai da comparação, mas o campo continua tendo que existir. E o valor sorteado que
// reaparece dentro de outro texto (o código da OS no link de aprovação, o endereço do app com a porta) vira marca
// ali também — o resto do link continua sendo comparado
function limpar(v, ignorar, base) {
  const sorteados = new Set();
  const colher = (x) => {
    if (Array.isArray(x)) return x.forEach(colher);
    if (x && typeof x === "object") for (const [k, y] of Object.entries(x)) {
      if (ignorar.has(k) && (typeof y === "string" || typeof y === "number") && String(y).length >= 4) sorteados.add(String(y)); else colher(y);
    }
  };
  colher(v);
  const marcas = [...sorteados].sort((a, b) => b.length - a.length);
  const texto = (t) => {
    let r = base ? t.split(base).join("{base}").split(encodeURIComponent(base)).join("{base}") : t;
    for (const m of marcas) r = r.split(m).join(IGNORADO).split(encodeURIComponent(m)).join(IGNORADO);
    return r;
  };
  const andar = (x) => {
    if (Array.isArray(x)) return x.map(andar);
    if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, y]) => [k, ignorar.has(k) ? IGNORADO : andar(y)]));
    return typeof x === "string" ? texto(x) : x;
  };
  return andar(v);
}

// a diferença campo por campo, em frases curtas: "corpo.total: 12000 → 15000"
function diferencas(antes, agora, onde = "") {
  if (JSON.stringify(antes) === JSON.stringify(agora)) return [];
  const mostrar = (x) => (x === undefined ? "(não existe)" : JSON.stringify(x).slice(0, 120));
  const ehObj = (x) => x && typeof x === "object";
  if (!ehObj(antes) || !ehObj(agora) || Array.isArray(antes) !== Array.isArray(agora)) return [`${onde || "(tudo)"}: ${mostrar(antes)} → ${mostrar(agora)}`];
  const chaves = Array.isArray(antes) ? [...Array(Math.max(antes.length, agora.length)).keys()] : [...new Set([...Object.keys(antes), ...Object.keys(agora)])];
  return chaves.flatMap((k) => diferencas(antes[k], agora[k], Array.isArray(antes) ? `${onde}[${k}]` : onde ? `${onde}.${k}` : k));
}

async function rodarCaso(caso, cfg, raiz) {
  const app = await subirApp(cfg.app.iniciar, raiz);
  const ignorar = new Set((cfg.congelar || {}).ignorar || []);
  const vars = { ...((cfg.app || {}).variaveis || {}) };
  try {
    const saidas = [];
    for (const [i, p] of (caso.passos || []).entries()) {
      if (!p.api || !p.api.url) throw new Error(`o passo ${i + 1} não tem api.url`);
      const a = trocar(p.api, vars);
      const r = await fetch(app.base + a.url, {
        method: (a.metodo || "GET").toUpperCase(),
        headers: { ...(a.corpo !== undefined ? { "content-type": "application/json" } : {}), ...(a.cabecalhos || {}) },
        body: a.corpo !== undefined ? JSON.stringify(a.corpo) : undefined,
      });
      const texto = await r.text();
      let corpo; try { corpo = JSON.parse(texto); } catch { corpo = texto; }
      for (const [variavel, caminho] of Object.entries(p.guardar || {})) vars[variavel] = pegar(corpo, caminho);
      saidas.push({ status: r.status, corpo: limpar(corpo, ignorar, app.base) });
    }
    return saidas;
  } finally { app.parar(); }
}

function pasta(cfg, raiz) { return path.join(raiz, (cfg.congelar || {}).pasta || "test/congelados"); }
function lerCaso(cfg, raiz, nome) {
  const f = path.join(pasta(cfg, raiz), `${nome}.json`);
  if (!fs.existsSync(f)) throw new Error(`não achei o caso ${nome} (${path.relative(raiz, f)}): escreva os passos dele primeiro`);
  return { f, caso: JSON.parse(fs.readFileSync(f, "utf8")) };
}
function nomes(cfg, raiz) {
  const p = pasta(cfg, raiz);
  return fs.existsSync(p) ? fs.readdirSync(p).filter((n) => n.endsWith(".json")).map((n) => n.slice(0, -5)).sort() : [];
}

async function congelar(cfg, raiz, nome) {
  const { f, caso } = lerCaso(cfg, raiz, nome);
  const saidas = await rodarCaso(caso, cfg, raiz);
  const antes = (caso.passos || []).map((p) => p.resposta);
  caso.passos = caso.passos.map((p, i) => ({ ...p, resposta: saidas[i] }));
  caso.congelado_em = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(f, JSON.stringify(caso, null, 2) + "\n");
  const mudou = antes.flatMap((r, i) => (r === undefined ? [] : diferencas(r, saidas[i]).map((d) => `passo ${i + 1} · ${d}`)));
  return { nome, passos: saidas.length, primeira_vez: antes.every((r) => r === undefined), mudou };
}

// repete cada caso; um caso nunca congelado não é verde nem vermelho: é dito
async function repetir(cfg, raiz, lista) {
  const res = [];
  for (const nome of lista.length ? lista : nomes(cfg, raiz)) {
    const { caso } = lerCaso(cfg, raiz, nome);
    if (!(caso.passos || []).some((p) => p.resposta)) { res.push({ nome, sem_congelar: true, mexeu: [] }); continue; }
    let saidas;
    try { saidas = await rodarCaso(caso, cfg, raiz); }
    catch (e) { res.push({ nome, mexeu: [`não rodou: ${e.message}`] }); continue; }
    const mexeu = caso.passos.flatMap((p, i) => diferencas(p.resposta, saidas[i]).map((d) => `passo ${i + 1} (${(p.api.metodo || "GET").toUpperCase()} ${p.api.url}) · ${d}`));
    res.push({ nome, porque: caso.porque, mexeu });
  }
  return res;
}

module.exports = { congelar, repetir, rodarCaso, diferencas, limpar, nomes };

if (require.main === module) {
  const [acao, ...resto] = process.argv.slice(2);
  const raiz = process.cwd();
  const cfg = JSON.parse(fs.readFileSync(path.join(raiz, "loop.config.json"), "utf8"));
  (async () => {
    if (!cfg.app || !cfg.app.iniciar) throw new Error("loop.config.json não tem app.iniciar: o loop não sabe subir o app pra repetir os casos");
    if (acao === "congelar") {
      if (!resto[0]) throw new Error("uso: node loop/cli.js congelar <nome> — o caso fica em " + path.relative(raiz, pasta(cfg, raiz)) + "/<nome>.json");
      const r = await congelar(cfg, raiz, resto[0]);
      console.log(`CONGELADO — ${r.nome}: ${r.passos} passo(s) aceitos${r.primeira_vez ? " (primeira vez)" : r.mudou.length ? `, e isto mudou do que estava congelado:\n  ${r.mudou.join("\n  ")}` : ", igual ao que já estava"}`);
      return 0;
    }
    if (resto[0] === "--ver") {
      const { caso } = lerCaso(cfg, raiz, resto[1]);
      const saidas = await rodarCaso(caso, cfg, raiz);
      saidas.forEach((s, i) => console.log(`── passo ${i + 1} · ${(caso.passos[i].api.metodo || "GET").toUpperCase()} ${caso.passos[i].api.url} → ${s.status}\n${JSON.stringify(s.corpo, null, 2)}`));
      console.log(`\nEstá certo? node loop/cli.js congelar ${resto[1]}`);
      return 0;
    }
    const res = await repetir(cfg, raiz, resto);
    if (!res.length) { console.log(`nenhum caso em ${path.relative(raiz, pasta(cfg, raiz))}/ ainda (congele o fluxo principal: node loop/cli.js congelar <nome>)\nnada mexeu`); return 0; }
    for (const r of res) console.log(r.sem_congelar ? `SEM CONGELAR — ${r.nome}: rode \`node loop/cli.js congelar ${r.nome}\`` : r.mexeu.length ? `MEXEU — ${r.nome}${r.porque ? ` (${r.porque})` : ""}\n  ${r.mexeu.slice(0, 20).join("\n  ")}${r.mexeu.length > 20 ? `\n  … e mais ${r.mexeu.length - 20}` : ""}` : `IGUAL — ${r.nome}`);
    const mexeu = res.filter((r) => r.mexeu.length);
    console.log(mexeu.length ? `\nMEXEU em ${mexeu.length} caso(s). Foi de propósito? \`node loop/cli.js congelar <nome>\` aceita o novo e o diff vai no commit. Não foi? É regressão: conserte o código.` : "nada mexeu");
    return mexeu.length ? 1 : 0;
  })().then((c) => process.exit(c), (e) => { console.error(e.message); process.exit(2); });
}
