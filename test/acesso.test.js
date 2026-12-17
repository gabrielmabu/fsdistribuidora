"use strict";
// O acesso por papel (backlog: "cada pessoa entra com um PIN e vê só as telas do seu papel; o lançamento guarda quem
// fez"): o servidor de verdade, com banco em memória. A regra mora em public/shared/acesso.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const { criarApp } = require("../server.js");
const Dominio = require("../public/shared/acesso.js");

const DATA = "2026-03-10";
const PIN = { dono: "1212", financeiro: "2323", conferente: "3434", motorista1: "4001", motorista2: "4002" };
async function subir(opcoes = { demo: true, data: DATA }) {
  const app = criarApp({ banco: ":memory:", ...opcoes });
  const srv = await new Promise((ok) => { const s = app.listen(0, () => ok(s)); });
  const base = `http://localhost:${srv.address().port}`;
  const chamar = async (metodo, url, corpo, token) => {
    const r = await fetch(base + url, { method: metodo, headers: Object.assign({ "Content-Type": "application/json" }, token ? { Authorization: "Bearer " + token } : {}),
      body: corpo ? JSON.stringify(corpo) : undefined });
    return { status: r.status, corpo: await r.json() };
  };
  const entrar = async (pin) => { const r = await chamar("POST", "/api/entrar", { pin }); assert.equal(r.status, 200, JSON.stringify(r.corpo)); return r.corpo.token; };
  return { chamar, entrar, fechar: () => srv.close() };
}

test("motorista não abre o caixa da empresa", async () => {
  const a = await subir();
  const t = await a.entrar(PIN.motorista1);
  for (const [m, url, corpo] of [["GET", "/api/resultado"], ["GET", "/api/pendencias"], ["GET", "/api/despesas"], ["GET", "/api/desempenho/rotas"],
    ["POST", "/api/rotas/1/fechamento", { contado: 0 }], ["GET", "/api/pessoas"]]) {
    const r = await a.chamar(m, url, corpo, t);
    assert.equal(r.status, 403, url);
    assert.match(r.corpo.erro, /você entrou como motorista \(Josué\)/, url);
  }
  // o financeiro abre o caixa; o conferente, não
  assert.equal((await a.chamar("GET", "/api/resultado", null, await a.entrar(PIN.financeiro))).status, 200);
  assert.equal((await a.chamar("GET", "/api/resultado", null, await a.entrar(PIN.conferente))).status, 403);
  a.fechar();
});

test("sem PIN a API pede pra entrar, com frase inteira", async () => {
  const a = await subir();
  const r = await a.chamar("GET", "/api/rotas");
  assert.equal(r.status, 401);
  assert.equal(r.corpo.erro, "Entre com o seu PIN pra usar o sistema.");
  const falso = await a.chamar("GET", "/api/rotas", null, "token-inventado");
  assert.equal(falso.status, 401);
  a.fechar();
});

test("motorista só vê e lança na própria rota", async () => {
  const a = await subir();
  const t = await a.entrar(PIN.motorista1);
  assert.equal((await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`, null, t)).status, 200);
  const outra = await a.chamar("GET", `/api/rotas/2/dia?data=${DATA}`, null, t);
  assert.equal(outra.status, 403);
  assert.match(outra.corpo.erro, /motorista da Rota 1 — Centro: só vê e lança o que é da sua rota/);
  // Bar do Tião é da Rota 2
  assert.equal((await a.chamar("POST", "/api/rotas/2/pedidos", { data: DATA, cliente_id: 5, crystal: 1, pagamento: { tipo: "fiado" } }, t)).status, 403);
  assert.equal((await a.chamar("GET", "/api/clientes/5", null, t)).status, 403);
  assert.equal((await a.chamar("GET", "/api/clientes/4", null, t)).status, 200);
  assert.equal((await a.chamar("POST", "/api/clientes", { nome: "Quitanda", rota_id: 2 }, t)).status, 403);
  assert.equal((await a.chamar("POST", "/api/clientes", { nome: "Quitanda", rota_id: 1 }, t)).status, 201);
  // e não lança a carga da manhã (é do conferente)
  assert.equal((await a.chamar("POST", "/api/rotas/1/carga", { data: DATA, placa: "QWE-1A23", crystal: 10 }, t)).status, 403);
  a.fechar();
});

test("o lançamento guarda quem fez", async () => {
  const a = await subir();
  const josue = await a.entrar(PIN.motorista1);
  const p = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 4, crystal: 2, pagamento: { tipo: "fiado" } }, josue);
  assert.equal(p.status, 201);
  assert.equal(p.corpo.pedido.quem_id, 4);
  const dono = await a.entrar(PIN.dono);
  const dia = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`, null, dono)).corpo;
  assert.equal(dia.pedidos.find((x) => x.id === p.corpo.pedido.id).quem, "Josué");
  // a carga e a conferência guardam o conferente; o fechamento, o financeiro
  const carlos = await a.entrar(PIN.conferente);
  await a.chamar("POST", "/api/rotas/3/carga", { data: DATA, placa: "UIO-7C89", crystal: 5 }, carlos);
  const conf = await a.chamar("POST", "/api/rotas/3/conferencia", { data: DATA, cheias_crystal: 5 }, carlos);
  assert.equal(conf.corpo.viagem.carga_quem, "Carlos (conferente)");
  assert.equal(conf.corpo.viagem.conferida_quem, "Carlos (conferente)");
  const ana = await a.entrar(PIN.financeiro);
  const f = await a.chamar("POST", "/api/rotas/3/fechamento", { data: DATA, contado: 0 }, ana);
  assert.equal(f.corpo.fechamento.quem, "Ana (financeiro)");
  a.fechar();
});

test("PIN errado não entra e cinco seguidos travam por um minuto", async () => {
  const a = await subir();
  for (let i = 0; i < 4; i++) {
    const r = await a.chamar("POST", "/api/entrar", { pin: "9081" });
    assert.equal(r.status, 401);
    assert.match(r.corpo.erro, /Esse PIN não confere/);
  }
  assert.equal((await a.chamar("POST", "/api/entrar", { pin: "9081" })).status, 401);
  const travado = await a.chamar("POST", "/api/entrar", { pin: PIN.dono });
  assert.equal(travado.status, 429);
  assert.match(travado.corpo.erro, /espere 1 minuto/);
  a.fechar();
});

test("dono cadastra uma pessoa com PIN, ela entra no papel dela, e desativada perde o acesso na hora", async () => {
  const a = await subir();
  const dono = await a.entrar(PIN.dono);
  const fraco = await a.chamar("POST", "/api/pessoas", { nome: "Rita", papel: "conferente", pin: "1234" }, dono);
  assert.match(fraco.corpo.erro, /fácil demais/);
  const repetido = await a.chamar("POST", "/api/pessoas", { nome: "Rita", papel: "conferente", pin: PIN.financeiro }, dono);
  assert.equal(repetido.status, 409);
  const semRota = await a.chamar("POST", "/api/pessoas", { nome: "Rita", papel: "motorista", pin: "5820" }, dono);
  assert.match(semRota.corpo.erro, /Escolha a rota do motorista/);
  const r = await a.chamar("POST", "/api/pessoas", { nome: "Rita", papel: "conferente", pin: "5820" }, dono);
  assert.equal(r.status, 201);
  assert.equal(r.corpo.pessoa.papel, "conferente");
  assert.equal(r.corpo.pessoa.pin_hash, undefined); // o hash do PIN nunca sai da API
  const rita = await a.entrar("5820");
  assert.equal((await a.chamar("GET", "/api/rotas", null, rita)).status, 200);
  await a.chamar("POST", `/api/pessoas/${r.corpo.pessoa.id}`, { ativo: 0 }, dono);
  assert.equal((await a.chamar("GET", "/api/rotas", null, rita)).status, 401);
  assert.equal((await a.chamar("POST", "/api/entrar", { pin: "5820" })).status, 401);
  // o único dono não sai
  const unico = await a.chamar("POST", "/api/pessoas/1", { papel: "financeiro" }, dono);
  assert.equal(unico.status, 409);
  assert.match(unico.corpo.erro, /única pessoa com o papel de dono/);
  const lista = (await a.chamar("GET", "/api/pessoas", null, dono)).corpo.pessoas;
  assert.ok(lista.every((p) => p.pin_hash === undefined));
  a.fechar();
});

test("primeiro acesso cria o PIN do dono uma vez só", async () => {
  // um banco sem ninguém: o servidor sem demonstração semeia as rotas; aqui a tabela de pessoas começa vazia
  const app = criarApp({ banco: ":memory:", data: DATA });
  app.locals.db.run("DELETE FROM pessoas");
  const srv = await new Promise((ok) => { const s = app.listen(0, () => ok(s)); });
  const base = `http://localhost:${srv.address().port}`;
  const post = async (url, corpo) => { const r = await fetch(base + url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) }); return { status: r.status, corpo: await r.json() }; };
  assert.equal((await (await fetch(base + "/api/acesso")).json()).primeiro_acesso, true);
  const r = await post("/api/primeiro-acesso", { nome: "Fábio", pin: "2580" });
  assert.equal(r.status, 201);
  assert.equal(r.corpo.pessoa.papel, "dono");
  assert.ok(r.corpo.token);
  assert.equal((await (await fetch(base + "/api/acesso")).json()).primeiro_acesso, false);
  assert.equal((await post("/api/primeiro-acesso", { nome: "Intruso", pin: "9753" })).status, 409);
  srv.close();
});

test("o hash do PIN é o SHA-256 de \"fs:\" + PIN, o mesmo da planilha", () => {
  assert.equal(Dominio.Acesso.sha256("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(Dominio.Acesso.hashDoPin("1212"), require("node:crypto").createHash("sha256").update("fs:1212").digest("hex"));
  assert.equal(Dominio.Acesso.sha256("ção"), require("node:crypto").createHash("sha256").update("ção").digest("hex"));
});
