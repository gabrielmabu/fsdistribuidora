"use strict";
// O acesso por papel (backlog: "cada pessoa entra e vê só as telas do seu papel; o lançamento guarda quem fez"), com a
// entrada que o dono decidiu: escolhe o nome; dono, financeiro e conferente com a senha padrão "fs2027", o motorista
// direto, sem senha. O servidor de verdade, com banco em memória. A regra mora em public/shared/acesso.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const { criarApp } = require("../server.js");
const Dominio = require("../public/shared/acesso.js");

const DATA = "2026-03-10";
const PIN = { dono: 1, financeiro: 2, conferente: 3, motorista1: 4, motorista2: 5 }; // o id de cada pessoa da demonstração
const SENHA = "fs2027";
async function subir(opcoes = { demo: true, data: DATA }) {
  const app = criarApp({ banco: ":memory:", ...opcoes });
  const srv = await new Promise((ok) => { const s = app.listen(0, () => ok(s)); });
  const base = `http://localhost:${srv.address().port}`;
  const chamar = async (metodo, url, corpo, token) => {
    const r = await fetch(base + url, { method: metodo, headers: Object.assign({ "Content-Type": "application/json" }, token ? { Authorization: "Bearer " + token } : {}),
      body: corpo ? JSON.stringify(corpo) : undefined });
    return { status: r.status, corpo: await r.json() };
  };
  const entrar = async (id, senha = SENHA) => { const r = await chamar("POST", "/api/entrar", { pessoa_id: id, senha }); assert.equal(r.status, 200, JSON.stringify(r.corpo)); return r.corpo.token; };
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

test("sem entrar a API pede pra entrar, com frase inteira", async () => {
  const a = await subir();
  const r = await a.chamar("GET", "/api/rotas");
  assert.equal(r.status, 401);
  assert.equal(r.corpo.erro, "Entre no sistema pra continuar: escolha o seu nome na entrada.");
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

test("dono, financeiro e conferente entram com a senha padrão; o motorista entra direto, sem senha", async () => {
  const a = await subir();
  // a lista da entrada: os nomes, sem nada de senha
  const lista = (await a.chamar("GET", "/api/acesso")).corpo.pessoas;
  assert.deepEqual(lista.slice(0, 4).map((p) => [p.nome, p.papel, p.rota]), [["Dono", "dono", null], ["Ana (financeiro)", "financeiro", null],
    ["Carlos (conferente)", "conferente", null], ["Josué", "motorista", "Rota 1 — Centro"]]);
  assert.equal(lista.length, 10);
  assert.ok(lista.every((p) => p.pin_hash === undefined));
  for (const id of [PIN.dono, PIN.financeiro, PIN.conferente]) {
    const sem = await a.chamar("POST", "/api/entrar", { pessoa_id: id });
    assert.equal(sem.status, 400);
    assert.equal(sem.corpo.erro, "Digite a senha.");
    assert.ok(await a.entrar(id));
  }
  const josue = await a.chamar("POST", "/api/entrar", { pessoa_id: PIN.motorista1 });
  assert.equal(josue.status, 200);
  assert.equal(josue.corpo.pessoa.nome, "Josué");
  assert.match((await a.chamar("POST", "/api/entrar", {})).corpo.erro, /Escolha o seu nome na lista/);
  a.fechar();
});

test("senha errada não entra e cinco seguidas travam por um minuto", async () => {
  const a = await subir();
  for (let i = 0; i < 4; i++) {
    const r = await a.chamar("POST", "/api/entrar", { pessoa_id: PIN.dono, senha: "fs2026" });
    assert.equal(r.status, 401);
    assert.match(r.corpo.erro, /Essa senha não confere/);
  }
  assert.equal((await a.chamar("POST", "/api/entrar", { pessoa_id: PIN.financeiro, senha: "1234" })).status, 401);
  const travado = await a.chamar("POST", "/api/entrar", { pessoa_id: PIN.dono, senha: SENHA });
  assert.equal(travado.status, 429);
  assert.match(travado.corpo.erro, /espere 1 minuto/);
  a.fechar();
});

test("dono cadastra uma pessoa, ela entra no papel dela, e desativada perde o acesso na hora", async () => {
  const a = await subir();
  const dono = await a.entrar(PIN.dono);
  const semRota = await a.chamar("POST", "/api/pessoas", { nome: "Rita", papel: "motorista" }, dono);
  assert.match(semRota.corpo.erro, /Escolha a rota do motorista/);
  const r = await a.chamar("POST", "/api/pessoas", { nome: "Rita", papel: "conferente" }, dono);
  assert.equal(r.status, 201);
  assert.equal(r.corpo.pessoa.papel, "conferente");
  assert.equal(r.corpo.pessoa.pin_hash, undefined); // o hash da senha nunca sai da API
  assert.equal((await a.chamar("POST", "/api/entrar", { pessoa_id: r.corpo.pessoa.id, senha: "errada" })).status, 401);
  const rita = await a.entrar(r.corpo.pessoa.id);
  assert.equal((await a.chamar("GET", "/api/rotas", null, rita)).status, 200);
  await a.chamar("POST", `/api/pessoas/${r.corpo.pessoa.id}`, { ativo: 0 }, dono);
  assert.equal((await a.chamar("GET", "/api/rotas", null, rita)).status, 401);
  assert.equal((await a.chamar("POST", "/api/entrar", { pessoa_id: r.corpo.pessoa.id, senha: SENHA })).status, 400);
  assert.ok(!(await a.chamar("GET", "/api/acesso")).corpo.pessoas.some((p) => p.nome === "Rita"));
  // o motorista novo entra direto; promovido a conferente, passa a pedir a senha
  const m = (await a.chamar("POST", "/api/pessoas", { nome: "Zé", papel: "motorista", rota_id: 2 }, dono)).corpo.pessoa;
  assert.equal((await a.chamar("POST", "/api/entrar", { pessoa_id: m.id })).status, 200);
  await a.chamar("POST", `/api/pessoas/${m.id}`, { papel: "conferente" }, dono);
  assert.equal((await a.chamar("POST", "/api/entrar", { pessoa_id: m.id })).status, 400);
  assert.ok(await a.entrar(m.id));
  // o único dono não sai
  const unico = await a.chamar("POST", "/api/pessoas/1", { papel: "financeiro" }, dono);
  assert.equal(unico.status, 409);
  assert.match(unico.corpo.erro, /única pessoa com o papel de dono/);
  const lista = (await a.chamar("GET", "/api/pessoas", null, dono)).corpo.pessoas;
  assert.ok(lista.every((p) => p.pin_hash === undefined));
  a.fechar();
});

test("primeiro acesso cria o dono uma vez só, com a senha padrão", async () => {
  // um banco sem ninguém: o servidor sem demonstração semeia as rotas; aqui a tabela de pessoas começa vazia
  const app = criarApp({ banco: ":memory:", data: DATA });
  app.locals.db.run("DELETE FROM pessoas");
  const srv = await new Promise((ok) => { const s = app.listen(0, () => ok(s)); });
  const base = `http://localhost:${srv.address().port}`;
  const post = async (url, corpo) => { const r = await fetch(base + url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) }); return { status: r.status, corpo: await r.json() }; };
  assert.equal((await (await fetch(base + "/api/acesso")).json()).primeiro_acesso, true);
  const r = await post("/api/primeiro-acesso", { nome: "Fábio" });
  assert.equal(r.status, 201);
  assert.equal(r.corpo.pessoa.papel, "dono");
  assert.ok(r.corpo.token);
  assert.equal((await (await fetch(base + "/api/acesso")).json()).primeiro_acesso, false);
  assert.equal((await post("/api/primeiro-acesso", { nome: "Intruso" })).status, 409);
  assert.equal((await post("/api/entrar", { pessoa_id: r.corpo.pessoa.id, senha: "fs2027" })).status, 200);
  srv.close();
});

test("o hash da senha é o SHA-256 de \"fs:\" + senha, o mesmo da planilha", () => {
  assert.equal(Dominio.Acesso.sha256("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(Dominio.Acesso.hashDoPin("fs2027"), require("node:crypto").createHash("sha256").update("fs:fs2027").digest("hex"));
  assert.equal(Dominio.Acesso.sha256("ção"), require("node:crypto").createHash("sha256").update("ção").digest("hex"));
});
