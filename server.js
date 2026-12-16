"use strict";
// O servidor da F.S. Distribuidora: Express + node:sqlite. As regras moram em public/shared/dominio.js (as mesmas da demo).
const path = require("node:path");
const express = require("express");
const { DatabaseSync } = require("node:sqlite");
// o domínio e os módulos que se registram nele (Dominio.estender), na mesma ordem do public/index.html
const Dominio = require("./public/shared/dominio.js");
require("./public/shared/caixa.js");
require("./public/shared/cobranca.js");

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
  const atender = (req, res) => {
    const r = Dominio.atender(db, req.method, req.originalUrl, req.body);
    res.status(r.status).json(r.corpo);
  };
  app.get("/api/produtos", atender);
  app.get("/api/rotas", atender);
  app.get("/api/rotas/:id/dia", atender);
  app.post("/api/rotas/:id/carga", atender);
  app.post("/api/rotas/:id/pedidos", atender);
  app.post("/api/rotas/:id/vales", atender);
  app.post("/api/rotas/:id/conferencia", atender);
  app.post("/api/rotas/:id/fechamento", atender);
  app.get("/api/clientes/:id", atender);
  app.post("/api/clientes", atender);
  app.get("/api/pendencias", atender);
  app.post("/api/pedidos/:id/recebimento", atender);
  app.post("/api/pedidos/:id/confirmar-pix", atender);
  app.use("/api", (req, res) => res.status(404).json({ erro: "Esse endereço não existe na F.S. Distribuidora." }));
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
