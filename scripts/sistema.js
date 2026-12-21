"use strict";
// npm run sistema — o sistema de verdade pro GitHub Pages (/sistema/): o mesmo HTML/CSS/JS do app, com o banco na
// planilha Google (public/js/planilha.js + planilha/Codigo.gs). Sem dado de exemplo: já abre ligado à planilha da F.S.
// e cada pessoa escolhe o nome. Escreve em $SISTEMA_SAIDA (padrão: docs/sistema/).
const fs = require("node:fs");
const path = require("node:path");
const raiz = path.join(__dirname, "..");
const saida = path.resolve(raiz, process.env.SISTEMA_SAIDA || "docs/sistema");
fs.rmSync(saida, { recursive: true, force: true });
fs.cpSync(path.join(raiz, "public"), saida, { recursive: true });
// o endereço da planilha da F.S. (planilha/endereco.txt): o site já abre ligado nela, sem pedir o link em cada
// celular (decisão do dono, loop.config.json → produto.decidido_pelo_dono.planilha). SISTEMA_PLANILHA_URL troca (o
// teste usa vazio pra conferir a tela de ligar).
const arquivoUrl = path.join(raiz, "planilha", "endereco.txt");
const urlPlanilha = process.env.SISTEMA_PLANILHA_URL != null ? process.env.SISTEMA_PLANILHA_URL
  : fs.existsSync(arquivoUrl) ? fs.readFileSync(arquivoUrl, "utf8").trim() : "";
fs.writeFileSync(path.join(saida, "js", "modo.js"), "// o sistema de verdade: o banco é a planilha Google da F.S.\nwindow.MODO = \"planilha\";\nwindow.MODO_DEMO = false;\n"
  + `window.PLANILHA_URL = ${JSON.stringify(urlPlanilha)};\n`);
const sqljs = path.dirname(require.resolve("sql.js/dist/sql-wasm.js"));
for (const f of ["sql-wasm.js", "sql-wasm.wasm"]) fs.copyFileSync(path.join(sqljs, f), path.join(saida, "js", f));
console.log("sistema (modo planilha) em " + path.relative(raiz, saida));
