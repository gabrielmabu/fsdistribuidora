"use strict";
// Clientes e preços (as bases antigas do dono têm o preço combinado com cada cliente e nenhuma rota): o servidor de
// verdade, com banco em memória. A regra mora em public/shared/clientes.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const { criarApp } = require("../server.js");

const DATA = "2026-03-10";
async function subir() {
  const app = criarApp({ banco: ":memory:", demo: true, data: DATA });
  const srv = await new Promise((ok) => { const s = app.listen(0, () => ok(s)); });
  const base = `http://localhost:${srv.address().port}`;
  const chamar = async (metodo, url, corpo, quem = 1) => { // quem: o id da pessoa (1 o dono; 4 e 6 os motoristas das rotas 1 e 3)
    const token = (await (await fetch(base + "/api/entrar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pessoa_id: quem, senha: "fs2027" }) })).json()).token;
    const r = await fetch(base + url, { method: metodo, headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: corpo ? JSON.stringify(corpo) : undefined });
    return { status: r.status, corpo: await r.json() };
  };
  return { chamar, db: app.locals.db, fechar: () => srv.close() };
}

test("o preço combinado com o cliente vale no pedido; sem combinado, o da tabela", async () => {
  const a = await subir();
  const m = await a.chamar("POST", "/api/clientes/4", { preco_crystal: 760, preco_iaia: 450 });
  assert.equal(m.status, 200);
  assert.deepEqual(m.corpo.precos, { crystal: 760, iaia: 450 });
  const p = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 4, crystal: 30, iaia: 50, pagamento: { tipo: "fiado" } }, 4);
  assert.equal(p.corpo.pedido.total_centavos, 30 * 760 + 50 * 450);
  const dia = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`, null, 4)).corpo;
  assert.deepEqual(dia.clientes.find((c) => c.id === 4).precos, { crystal: 760, iaia: 450 });
  // volta pra tabela
  await a.chamar("POST", "/api/clientes/4", { preco_crystal: null });
  const q = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 4, crystal: 1, pagamento: { tipo: "fiado" } }, 4);
  assert.equal(q.corpo.pedido.total_centavos, 1400);
  assert.match((await a.chamar("POST", "/api/clientes/4", { preco_iaia: -5 })).corpo.erro, /maior que zero/);
  a.fechar();
});

test("cliente sem rota aparece em \"sem rota\" e o dono põe na rota", async () => {
  const a = await subir();
  a.db.run("INSERT INTO clientes (nome, rota_id) VALUES (?, NULL)", ["Adriano Vitória"]);
  const l = (await a.chamar("GET", "/api/clientes?rota=sem")).corpo;
  assert.equal(l.sem_rota, 1);
  assert.deepEqual(l.clientes.map((c) => c.nome), ["Adriano Vitória"]);
  const id = l.clientes[0].id;
  assert.equal((await a.chamar("GET", `/api/clientes/${id}`)).corpo.rota, "Sem rota");
  const busca = (await a.chamar("GET", "/api/clientes?busca=vitoria")).corpo.clientes.map((c) => c.nome);
  assert.ok(busca.includes("Adriano Vitória")); // a busca ignora o acento
  const r = await a.chamar("POST", `/api/clientes/${id}`, { rota_id: 3 });
  assert.equal(r.corpo.rota, "Rota 3 — Vila Industrial");
  assert.equal((await a.chamar("GET", "/api/clientes?rota=sem")).corpo.sem_rota, 0);
  // o motorista da Rota 3 vê o cliente na rota dele; o da Rota 1 não mexe no cadastro
  assert.ok((await a.chamar("GET", `/api/rotas/3/dia?data=${DATA}`, null, 6)).corpo.clientes.some((c) => c.id === id));
  assert.equal((await a.chamar("POST", `/api/clientes/${id}`, { rota_id: 1 }, 4)).status, 403);
  a.fechar();
});
