"use strict";
// O servidor de verdade, com banco em memória: cada teste sobe um app novo.
const test = require("node:test");
const assert = require("node:assert/strict");
const { criarApp } = require("../server.js");

const DATA = "2026-03-10";
async function subir(opcoes = { demo: true, data: DATA }) {
  const app = criarApp({ banco: ":memory:", ...opcoes });
  const srv = await new Promise((ok) => { const s = app.listen(0, () => ok(s)); });
  const base = `http://localhost:${srv.address().port}`;
  const chamar = async (metodo, url, corpo) => {
    const r = await fetch(base + url, { method: metodo, headers: { "Content-Type": "application/json" }, body: corpo ? JSON.stringify(corpo) : undefined });
    return { status: r.status, corpo: await r.json() };
  };
  return { chamar, fechar: () => srv.close() };
}

test("lista as 7 rotas com a etapa do dia", async () => {
  const a = await subir();
  const r = await a.chamar("GET", `/api/rotas?data=${DATA}`);
  assert.equal(r.status, 200);
  assert.equal(r.corpo.rotas.length, 7);
  assert.equal(r.corpo.rotas[0].etapa, "na_rua");
  assert.equal(r.corpo.rotas[2].etapa, "sem_carga");
  a.fechar();
});

test("os dois produtos com preço: Crystal 20L e Iaiá 20L", async () => {
  const a = await subir();
  const r = await a.chamar("GET", "/api/produtos");
  assert.deepEqual(r.corpo.produtos.map((p) => p.nome), ["Crystal 20L", "Iaiá 20L"]);
  a.fechar();
});

test("pedido com vazios recolhidos atualiza a conta corrente de garrafões do cliente, por marca", async () => {
  const a = await subir();
  const antes = (await a.chamar("GET", "/api/clientes/4")).corpo; // Dona Lourdes: 2 Crystal, 0 Iaiá
  assert.deepEqual(antes.comodato, { crystal: 2, iaia: 0 });
  const r = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 4, crystal: 2, iaia: 1, vazios_crystal: 1, vazios_iaia: 0, pagamento: { tipo: "total", forma: "dinheiro" } });
  assert.equal(r.status, 201);
  assert.deepEqual(r.corpo.cliente.comodato, { crystal: 3, iaia: 1 });
  assert.equal(r.corpo.pedido.total_centavos, 2 * 1400 + 1200);
  assert.equal(r.corpo.pedido.situacao, "pago");
  const conta = (await a.chamar("GET", "/api/clientes/4")).corpo;
  assert.equal(conta.extrato.length, 2);
  assert.equal(conta.extrato[1].saldo_crystal, 3);
  a.fechar();
});

test("pagamento parcial, fiado e pix a confirmar ficam como a receber", async () => {
  const a = await subir();
  const base = { data: DATA, cliente_id: 1, crystal: 2, iaia: 0, vazios_crystal: 2 };
  const parcial = await a.chamar("POST", "/api/rotas/1/pedidos", { ...base, pagamento: { tipo: "parcial", forma: "dinheiro", valor: 1000 } });
  assert.equal(parcial.corpo.pedido.situacao, "parcial");
  assert.equal(parcial.corpo.pedido.recebido_centavos, 1000);
  const fiado = await a.chamar("POST", "/api/rotas/1/pedidos", { ...base, pagamento: { tipo: "fiado" } });
  assert.equal(fiado.corpo.pedido.situacao, "pendente");
  const pix = await a.chamar("POST", "/api/rotas/1/pedidos", { ...base, pagamento: { tipo: "total", forma: "pix" } });
  assert.equal(pix.corpo.pedido.situacao, "a_confirmar");
  const dia = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`)).corpo;
  assert.equal(dia.resumo.pedidos, 6);
  assert.equal(dia.resumo.pix_centavos, 2800);
  a.fechar();
});

test("pedido recusado com frase inteira: vazio, cliente de outra rota, parcial que cobre tudo", async () => {
  const a = await subir();
  const vazio = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 1, pagamento: { tipo: "total" } });
  assert.equal(vazio.status, 400);
  assert.match(vazio.corpo.erro, /pedido está vazio/);
  const outra = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 5, crystal: 1, pagamento: { tipo: "total" } });
  assert.match(outra.corpo.erro, /outra rota/);
  const cobre = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 1, crystal: 1, pagamento: { tipo: "parcial", valor: 1400 } });
  assert.match(cobre.corpo.erro, /marque como pago/);
  const negativo = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 1, crystal: -1, pagamento: { tipo: "total" } });
  assert.match(negativo.corpo.erro, /número inteiro/);
  a.fechar();
});

test("conferente lança a carga da manhã pela placa", async () => {
  const a = await subir();
  const r = await a.chamar("POST", "/api/rotas/3/carga", { data: DATA, placa: "uio7c89", crystal: 20, iaia: 10 });
  assert.equal(r.status, 200);
  assert.equal(r.corpo.viagem.saida_crystal, 20);
  assert.equal(r.corpo.viagem.placa, "UIO7C89");
  const ruim = await a.chamar("POST", "/api/rotas/3/carga", { data: DATA, placa: "x", crystal: 1 });
  assert.match(ruim.corpo.erro, /Placa inválida/);
  a.fechar();
});

test("conferência da volta confronta cheias (boas + baixa + verde) e vazios com as vendas", async () => {
  const a = await subir();
  // Rota 1 saiu com 40 Crystal e 30 Iaiá; vendeu 7 Crystal e 4 Iaiá; recolheu 5 vazios Crystal e 2 Iaiá
  const r = await a.chamar("POST", "/api/rotas/1/conferencia", { data: DATA,
    cheias_crystal: 31, baixa_crystal: 1, verde_crystal: 1, vazios_crystal: 5,
    cheias_iaia: 25, baixa_iaia: 0, verde_iaia: 0, vazios_iaia: 1 });
  assert.equal(r.status, 200);
  const [c, i] = r.corpo.confronto.linhas;
  assert.equal(c.esperado_cheias, 33);
  assert.equal(c.contado_cheias, 33);
  assert.equal(c.diferenca_cheias, 0);
  assert.equal(c.diferenca_vazios, 0);
  assert.equal(i.diferenca_cheias, -1); // falta uma Iaiá cheia
  assert.equal(i.diferenca_vazios, -1); // falta um vazio Iaiá
  assert.equal(r.corpo.confronto.bate, false);
  const depois = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 1, crystal: 1, pagamento: { tipo: "total" } });
  assert.equal(depois.status, 409);
  assert.match(depois.corpo.erro, /já foi conferida/);
  const sem = await a.chamar("POST", "/api/rotas/4/conferencia", { data: DATA });
  assert.match(sem.corpo.erro, /carga da manhã/);
  a.fechar();
});

test("cliente novo na rota já entra com os garrafões que estão com ele", async () => {
  const a = await subir();
  const r = await a.chamar("POST", "/api/clientes", { nome: "Açougue Boi Gordo", rota_id: 2, comodato_crystal: 2, comodato_iaia: 1 });
  assert.equal(r.status, 201);
  assert.deepEqual(r.corpo.comodato, { crystal: 2, iaia: 1 });
  const curto = await a.chamar("POST", "/api/clientes", { nome: "A", rota_id: 2 });
  assert.match(curto.corpo.erro, /nome do cliente/);
  a.fechar();
});

test("endereço que não existe responde com frase, não com código", async () => {
  const a = await subir();
  const r = await a.chamar("GET", "/api/nada");
  assert.equal(r.status, 404);
  assert.match(r.corpo.erro, /não existe/);
  const c = await a.chamar("GET", "/api/clientes/999");
  assert.match(c.corpo.erro, /cliente não existe/);
  a.fechar();
});
