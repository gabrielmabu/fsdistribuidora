"use strict";
// npm run demo — a demonstração estática pro GitHub Pages: o mesmo HTML/CSS/JS do app, com a API rodando dentro do
// navegador (public/shared/dominio.js sobre sql.js) e os dados de demonstração. Escreve em $DEMO_SAIDA (padrão: demo/).
const fs = require("node:fs");
const path = require("node:path");
const raiz = path.join(__dirname, "..");
const saida = path.resolve(raiz, process.env.DEMO_SAIDA || "demo");
fs.rmSync(saida, { recursive: true, force: true });
fs.cpSync(path.join(raiz, "public"), saida, { recursive: true });
fs.writeFileSync(path.join(saida, "js", "modo.js"), "// demonstração: a API roda aqui no navegador, com dados de exemplo\nwindow.MODO_DEMO = true;\n");
const sqljs = path.dirname(require.resolve("sql.js/dist/sql-wasm.js"));
for (const f of ["sql-wasm.js", "sql-wasm.wasm"]) fs.copyFileSync(path.join(sqljs, f), path.join(saida, "js", f));
// qualquer endereço que o Pages não ache volta pro início da demonstração
fs.writeFileSync(path.join(saida, "404.html"), `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>F.S. Distribuidora</title>
<script>var s=location.pathname.split("/").filter(Boolean);var b=s.length&&s[0]!=="app"?"/"+s[0]:"";location.replace(b+"/app/"+(location.hash||"#/"));</script>
<p>Abrindo a F.S. Distribuidora…</p></html>\n`);
console.log("demonstração em " + path.relative(raiz, saida));
