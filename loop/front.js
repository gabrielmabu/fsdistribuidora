"use strict";
// O FRONT em números: o legacy-scan da guia web (Modern Web Guidance, de Chrome, Edge, Firefox e MDN) nas pastas do
// app que vão pro navegador. É a régua de plataforma, como capacidades.js é a de produto: vem de fora, e o portão
// acusa quando os achados SOBEM (o código novo trouxe um padrão antigo que a guia já tem substituto).
//   loop.config.json → front: { pastas: ["public"] }  (sem isso: as pastas de saude.pastas que têm .html/.css/.js
//   de navegador — "public", "web", "client", "src", "app", "static", "www")
// Grátis, sem chave, telemetria desligada. Sem rede ou sem npx: devolve { erro } e a rodada segue (nunca trava).
// O scan cobre ~20% da guia: zero achados não é atestado — é por isso que os papéis também CONSULTAM a guia.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const CANDIDATAS = ["public", "web", "client", "src", "app", "static", "www"];

function pastasDoFront(raiz, cfg = {}) {
  const dadas = (cfg.front || {}).pastas;
  const lista = dadas || [...new Set([...((cfg.saude || {}).pastas || []).filter((d) => CANDIDATAS.includes(d.split("/")[0])), ...CANDIDATAS])];
  return lista.filter((d) => { try { return fs.readdirSync(path.join(raiz, d)).some((f) => /\.(html|css|m?js|jsx|tsx|vue|svelte)$/.test(f)); } catch { return false; } });
}

function rodarScan(raiz, pastas) {
  const npx = process.platform === "win32" ? "npx.cmd" : "npx";
  const r = spawnSync(npx, ["-y", "modern-web-guidance@latest", "legacy-scan", ...pastas, "--json"],
    { cwd: raiz, encoding: "utf8", timeout: 180000, env: { ...process.env, DISABLE_TELEMETRY: "1" } });
  if (r.error || r.status !== 0) throw new Error((r.error && r.error.message) || (r.stderr || "").trim().split("\n").pop() || `saiu com ${r.status}`);
  return JSON.parse(r.stdout);
}

function medirFront(raiz, cfg = {}, { rodar = rodarScan } = {}) {
  if (process.env.LOOP_SEM_GUIA_WEB === "1") return null;
  const pastas = pastasDoFront(raiz, cfg);
  if (!pastas.length) return null;
  try {
    const j = rodar(raiz, pastas);
    return {
      pastas, achados: Number(j.totalFindings) || 0, arquivos: Number(j.scannedFileCount) || 0,
      guias: (j.guides || []).map((g) => ({ id: g.id || g.guide || g.guideId, achados: (g.findings || []).length })),
      regras: Number(j.activeRuleCount) || null,
    };
  } catch (e) { return { pastas, erro: `guia web fora do ar (${String(e.message).slice(0, 160)}): a rodada segue sem a medida do front` }; }
}

module.exports = { medirFront, pastasDoFront };
