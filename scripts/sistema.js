"use strict";
// npm run sistema — o sistema de verdade pro GitHub Pages (/sistema/): o mesmo HTML/CSS/JS do app, com o banco na
// planilha Google (public/js/planilha.js + planilha/Codigo.gs). Sem dado de exemplo: cada aparelho se liga à
// planilha uma vez e cada pessoa entra com o PIN. Escreve em $SISTEMA_SAIDA (padrão: docs/sistema/).
const fs = require("node:fs");
const path = require("node:path");
const raiz = path.join(__dirname, "..");
const saida = path.resolve(raiz, process.env.SISTEMA_SAIDA || "docs/sistema");
fs.rmSync(saida, { recursive: true, force: true });
fs.cpSync(path.join(raiz, "public"), saida, { recursive: true });
fs.writeFileSync(path.join(saida, "js", "modo.js"), "// o sistema de verdade: o banco é a planilha Google ligada a este aparelho\nwindow.MODO = \"planilha\";\nwindow.MODO_DEMO = false;\n");
const sqljs = path.dirname(require.resolve("sql.js/dist/sql-wasm.js"));
for (const f of ["sql-wasm.js", "sql-wasm.wasm"]) fs.copyFileSync(path.join(sqljs, f), path.join(saida, "js", f));
console.log("sistema (modo planilha) em " + path.relative(raiz, saida));
