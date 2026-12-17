"use strict";
// O servidor da F.S. Distribuidora: Express + node:sqlite. As regras moram em public/shared/dominio.js (as mesmas da demo).
const path = require("node:path");
const express = require("express");
const { DatabaseSync } = require("node:sqlite");
// o domínio e os módulos que se registram nele (Dominio.estender), na mesma ordem do public/index.html
const Dominio = require("./public/shared/dominio.js");
require("./public/shared/caixa.js");
require("./public/shared/cobranca.js");
require("./public/shared/despesas.js");
require("./public/shared/resultado.js");
require("./public/shared/desempenho.js");
require("./public/shared/clientes.js");
require("./public/shared/acesso.js");
const { randomBytes } = require("node:crypto");

function abrirBanco(arquivo) {
  const bruto = new DatabaseSync(arquivo || ":memory:");
  bruto.exec("PRAGMA foreign_keys = ON");
  const db = {
    exec: (sql) => bruto.exec(sql),
    run: (sql, p) => bruto.prepare(sql).run(...(p || [])),
    all: (sql, p) => bruto.prepare(sql).all(...(p || [])).map((l) => ({ ...l })),
    get: (sql, p) => { const l = bruto.prepare(sql).get(...(p || [])); return l ? { ...l } : undefined; },
  };
  Dominio.preparar(db);
  return db;
}

function criarApp(opcoes = {}) {
  const db = abrirBanco(opcoes.banco);
  if (opcoes.demo) Dominio.semear(db, { data: opcoes.data });
  else if (!db.get("SELECT COUNT(*) AS n FROM produtos").n) Dominio.semear(db, { data: opcoes.data });
  const app = express();
  try { require("./loop/painel").montar(app, { raiz: __dirname }); } catch (e) { /* o painel do loop é opcional */ }
  app.use(express.json({ limit: "2mb" }));
  // quem entrou com o PIN ganha um token (o aparelho guarda e manda em "Authorization: Bearer …"); o token só diz QUEM
  // é — o que a pessoa pode, o domínio decide a cada chamada (public/shared/acesso.js), lendo a pessoa de novo
  const sessoes = new Map();
  const atender = (req, res) => {
    const token = String(req.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (req.method === "POST" && req.path === "/sair") { sessoes.delete(token); return res.json({ ok: true }); }
    const sessao = sessoes.get(token) || null;
    const r = Dominio.atender(db, req.method, req.originalUrl, req.body, sessao);
    if (r.status < 300 && req.method === "POST" && /^\/(entrar|primeiro-acesso)$/.test(req.path) && r.corpo.pessoa) {
      const novo = randomBytes(24).toString("base64url");
      sessoes.set(novo, { pessoa_id: r.corpo.pessoa.id });
      r.corpo = Object.assign({ token: novo }, r.corpo);
    }
    res.status(r.status).json(r.corpo);
  };
  // a API inteira passa por um despachante só: as regras e as rotas moram em public/shared/ (as mesmas da demonstração);
  // a lista que a saúde do loop confere está em loop.config.json → saude.rotas.lista
  app.use("/api", atender);
  app.use(express.static(path.join(__dirname, "public")));
  app.locals.db = db;
  return app;
}

if (require.main === module) {
  const porta = Number(process.env.PORT) || 3000;
  criarApp({ banco: process.env.DB_PATH || "vai-e-volta.db", demo: process.env.DEMO === "1" })
    .listen(porta, () => console.log(`F.S. Distribuidora em http://localhost:${porta}`));
}

module.exports = { criarApp };
