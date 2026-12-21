"use strict";
// O sistema publicado (/sistema/) já abre ligado à planilha da F.S.: o celular novo não pede o endereço
// (decisão do dono, loop.config.json → produto.decidido_pelo_dono.planilha).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

test("o sistema publicado já abre ligado à planilha, sem pedir o endereço no celular", () => {
  const raiz = path.join(__dirname, "..");
  const endereco = fs.readFileSync(path.join(raiz, "planilha", "endereco.txt"), "utf8").trim();
  assert.match(endereco, /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/);
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "sistema-"));
  try {
    const env = { ...process.env, SISTEMA_SAIDA: pasta };
    delete env.SISTEMA_PLANILHA_URL;
    execFileSync(process.execPath, [path.join(raiz, "scripts", "sistema.js")], { env });
    const modo = fs.readFileSync(path.join(pasta, "js", "modo.js"), "utf8");
    assert.ok(modo.includes(`window.PLANILHA_URL = ${JSON.stringify(endereco)};`));
    // e o que está publicado no Pages é o mesmo
    assert.equal(fs.readFileSync(path.join(raiz, "docs", "sistema", "js", "modo.js"), "utf8"), modo);
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});
