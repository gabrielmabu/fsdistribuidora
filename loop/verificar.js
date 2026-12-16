"use strict";
// COMO O LOOP SABE QUE ESTÁ VERDE (contrato 7): roda cada comando de loop.config.json → verificar e confere a
// marca de verde na saída. Nada aqui sabe quais são os testes do app.
//   verificar: [{ comando: "npm test", verde: "^# fail 0$" }, { comando: "npm run e2e", verde: "tudo certo" }]
// Um comando é verde quando sai com código 0 E a saída casa com "verde" (se houver) — teste que morre antes de
// começar não escreve a marca, e sair com 0 sozinho não prova nada.
const { spawnSync } = require("node:child_process");

// vermelho guarda a saída INTEIRA num arquivo: uma falha que não se repete não some com o terminal
function guardarVermelho(comando, saida, pasta) {
  try {
    const fs = require("node:fs"), path = require("node:path");
    const nome = path.join(pasta, `loop-verificar-vermelho-${comando.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "")}.log`);
    fs.writeFileSync(nome, saida);
    return nome;
  } catch { return null; }
}

function verificar(lista, raiz = process.cwd(), { prazo_ms = 600000, pasta_vermelho = require("node:os").tmpdir() } = {}) {
  if (!Array.isArray(lista) || !lista.length) throw new Error("loop.config.json não tem verificar: o loop não sabe como conferir que este app está verde");
  return lista.map((v) => {
    const r = spawnSync(v.comando, { cwd: raiz, shell: true, encoding: "utf8", timeout: prazo_ms, maxBuffer: 64 * 1024 * 1024 });
    const saida = `${r.stdout || ""}${r.stderr || ""}`;
    const marca = v.verde ? new RegExp(v.verde, "m").test(saida) : true;
    const verde = r.status === 0 && marca;
    const motivo = verde ? null : r.error ? `não rodou (${r.error.message})` : r.status !== 0 ? `saiu com código ${r.status}` : `a saída não tem a marca de verde (${v.verde})`;
    const linhas = saida.trim().split("\n").filter((l) => !/^\(node:\d+\)|ExperimentalWarning|--trace-warnings|\[UNDICI-/.test(l));
    // vermelho: QUAL teste caiu (TAP "not ok", ou as linhas de FALHOU/✗ dos testes no navegador), antes do final —
    // as 3 últimas linhas sozinhas são o resumo ("# fail 1") e escondem o nome
    const cairam = verde ? [] : [...new Set(linhas.filter((l) => /^\s*not ok \d+|FALHOU|^\s*✗/.test(l)).map((l) => l.trim()))].slice(0, 10);
    const guardado = verde ? null : guardarVermelho(v.comando, saida, pasta_vermelho);
    return { comando: v.comando, verde, motivo, cairam, guardado, final: [...cairam.map((l) => "caiu: " + l), ...linhas.slice(-3), ...(guardado ? [`a saída inteira ficou em ${guardado}`] : [])].join("\n") };
  });
}

module.exports = { verificar };

if (require.main === module) {
  const fs = require("node:fs"), path = require("node:path");
  const raiz = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();
  const cfg = JSON.parse(fs.readFileSync(path.join(raiz, "loop.config.json"), "utf8"));
  const res = verificar(cfg.verificar, raiz);
  for (const r of res) console.log(`${r.verde ? "VERDE" : "VERMELHO"} — ${r.comando}${r.motivo ? `: ${r.motivo}` : ""}\n  ${r.final.replace(/\n/g, "\n  ")}`);
  const ok = res.every((r) => r.verde);
  console.log(ok ? "tudo verde" : "VERMELHO: não vai pra main");
  process.exit(ok ? 0 : 1);
}
