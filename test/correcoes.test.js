"use strict";
// O que se corrige depois de lançado: o pedido errado (cancelar antes da conferência), o pix que não caiu na conta
// (volta a ser cobrado) e o preço da tabela de cada marca (o dono muda; vale pros pedidos seguintes).
// O servidor de verdade, com banco em memória; cada pessoa entra com o nome dela (motorista sem senha).
const test = require("node:test");
const assert = require("node:assert/strict");
const { criarApp } = require("../server.js");

const DATA = "2026-03-10";
const ID = { dono: 1, financeiro: 2, conferente: 3, motorista1: 4, motorista2: 5 };
async function subir() {
  const app = criarApp({ banco: ":memory:", demo: true, data: DATA });
  const srv = await new Promise((ok) => { const s = app.listen(0, () => ok(s)); });
  const base = `http://localhost:${srv.address().port}`;
  const chamar = async (metodo, url, corpo, token) => {
    const r = await fetch(base + url, { method: metodo, headers: Object.assign({ "Content-Type": "application/json" }, token ? { Authorization: "Bearer " + token } : {}),
      body: corpo ? JSON.stringify(corpo) : undefined });
    return { status: r.status, corpo: await r.json() };
  };
  const entrar = async (id) => (await chamar("POST", "/api/entrar", { pessoa_id: id, senha: "fs2027" })).corpo.token;
  return { chamar, entrar, fechar: () => srv.close() };
}
const pedido = (cliente, extra) => Object.assign({ data: DATA, cliente_id: cliente, crystal: 3, iaia: 1, vazios_crystal: 1, vazios_iaia: 0,
  pagamento: { tipo: "total", forma: "dinheiro" } }, extra);

test("pedido cancelado devolve os garrafões na conta do cliente", async () => {
  const a = await subir();
  const mot = await a.entrar(ID.motorista1);
  const antes = (await a.chamar("GET", "/api/clientes/4", null, mot)).corpo;
  const diaAntes = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`, null, mot)).corpo;
  const r = await a.chamar("POST", "/api/rotas/1/pedidos", pedido(4), mot);
  assert.equal(r.status, 201, JSON.stringify(r.corpo));
  assert.equal(r.corpo.cliente.comodato.crystal, antes.comodato.crystal + 2);
  // o motorista de outra rota não cancela o pedido da Rota 1
  const outro = await a.chamar("POST", `/api/pedidos/${r.corpo.pedido.id}/cancelar`, {}, await a.entrar(ID.motorista2));
  assert.equal(outro.status, 403);
  assert.match(outro.corpo.erro, /só vê e lança o que é da sua rota/);
  // o motorista da rota cancela: os garrafões e a dívida voltam ao que eram, e o dia volta a somar o que somava
  const c = await a.chamar("POST", `/api/pedidos/${r.corpo.pedido.id}/cancelar`, {}, mot);
  assert.equal(c.status, 200, JSON.stringify(c.corpo));
  assert.deepEqual(c.corpo.cliente.comodato, antes.comodato);
  assert.equal(c.corpo.cliente.devendo_centavos, antes.devendo_centavos);
  const dia = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`, null, mot)).corpo;
  assert.equal(dia.pedidos.length, diaAntes.pedidos.length);
  assert.equal(dia.resumo.dinheiro_centavos, diaAntes.resumo.dinheiro_centavos);
  const deNovo = await a.chamar("POST", `/api/pedidos/${r.corpo.pedido.id}/cancelar`, {}, mot);
  assert.equal(deNovo.status, 404);
  assert.match(deNovo.corpo.erro, /Esse pedido não existe/);
  a.fechar();
});

test("pedido não se cancela depois da conferência da volta nem com pagamento recebido depois", async () => {
  const a = await subir();
  const dono = await a.entrar(ID.dono), mot = await a.entrar(ID.motorista1);
  // fiado recebido em parte no escritório: o dinheiro já entrou, o pedido não some mais
  const fiado = (await a.chamar("POST", "/api/rotas/1/pedidos", pedido(4, { pagamento: { tipo: "fiado" } }), mot)).corpo.pedido;
  assert.equal((await a.chamar("POST", `/api/pedidos/${fiado.id}/recebimento`, { valor: 1000, data: DATA }, dono)).status, 200);
  const comPagamento = await a.chamar("POST", `/api/pedidos/${fiado.id}/cancelar`, {}, mot);
  assert.equal(comPagamento.status, 409);
  assert.match(comPagamento.corpo.erro, /já teve pagamento recebido depois/);
  // a Rota 6 da demonstração já voltou e foi conferida
  const conferido = (await a.chamar("GET", `/api/rotas/6/dia?data=${DATA}`, null, dono)).corpo.pedidos[0];
  const r = await a.chamar("POST", `/api/pedidos/${conferido.id}/cancelar`, {}, dono);
  assert.equal(r.status, 409);
  assert.match(r.corpo.erro, /já foi conferida: o pedido não pode mais ser cancelado/);
  a.fechar();
});

test("pix que não caiu volta a ser cobrado", async () => {
  const a = await subir();
  const fin = await a.entrar(ID.financeiro), mot = await a.entrar(ID.motorista1);
  const p = (await a.chamar("POST", "/api/rotas/1/pedidos", pedido(4, { pagamento: { tipo: "total", forma: "pix" } }), mot)).corpo.pedido;
  assert.equal(p.situacao, "a_confirmar");
  const conta = (await a.chamar("GET", "/api/clientes/4", null, fin)).corpo;
  const dia = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`, null, fin)).corpo.resumo;
  const caixa = (await a.chamar("GET", "/api/resultado?mes=2026-03", null, fin)).corpo.atual.caixa;
  // o motorista não diz que o pix não caiu: quem vê o extrato do banco é o escritório
  assert.equal((await a.chamar("POST", `/api/pedidos/${p.id}/pix-nao-caiu`, {}, mot)).status, 403);
  const r = await a.chamar("POST", `/api/pedidos/${p.id}/pix-nao-caiu`, { data: DATA }, fin);
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal(r.corpo.pedido.situacao, "pendente");
  assert.equal(r.corpo.saldo_centavos, p.total_centavos);
  assert.equal(r.corpo.cliente.devendo_centavos, conta.devendo_centavos + p.total_centavos);
  // volta pro Quem cobrar como fiado, com o valor todo
  const pend = (await a.chamar("GET", `/api/pendencias?tipo=fiado&hoje=${DATA}`, null, fin)).corpo.pendencias.find((x) => x.pedido_id === p.id);
  assert.ok(pend, "o pedido volta pro Quem cobrar");
  assert.equal(pend.saldo_centavos, p.total_centavos);
  // o caixa da rota não muda (o pix nunca foi dinheiro a entregar) e o caixa do mês não conta o pix que não entrou
  const diaDepois = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`, null, fin)).corpo.resumo;
  assert.equal(diaDepois.dinheiro_a_entregar_centavos, dia.dinheiro_a_entregar_centavos);
  assert.equal((await a.chamar("GET", "/api/resultado?mes=2026-03", null, fin)).corpo.atual.caixa.entrou, caixa.entrou);
  // e se recebe depois, como qualquer fiado
  const rec = await a.chamar("POST", `/api/pedidos/${p.id}/recebimento`, { valor: p.total_centavos, forma: "dinheiro", data: DATA }, fin);
  assert.equal(rec.status, 200, JSON.stringify(rec.corpo));
  assert.equal(rec.corpo.pedido.situacao, "pago");
  assert.equal(rec.corpo.cliente.devendo_centavos, conta.devendo_centavos);
  // pix que já foi confirmado, ou que não é pix, não "deixa de cair"
  const deNovo = await a.chamar("POST", `/api/pedidos/${p.id}/pix-nao-caiu`, {}, fin);
  assert.equal(deNovo.status, 409);
  assert.match(deNovo.corpo.erro, /não tem pix esperando confirmação/);
  a.fechar();
});

test("preço novo vale só para os pedidos seguintes", async () => {
  const a = await subir();
  const dono = await a.entrar(ID.dono), mot = await a.entrar(ID.motorista1);
  const velho = (await a.chamar("POST", "/api/rotas/1/pedidos", pedido(4), mot)).corpo.pedido;
  assert.equal(velho.total_centavos, 3 * 1400 + 1200);
  // só o dono muda o preço da tabela
  const recusa = await a.chamar("POST", "/api/produtos/crystal", { preco_centavos: 1500 }, mot);
  assert.equal(recusa.status, 403);
  for (const [preco, frase] of [[0, /maior que zero/], [12.5, /maior que zero/], [20000, /passou de R\$ 100,00/]]) {
    const r = await a.chamar("POST", "/api/produtos/crystal", { preco_centavos: preco }, dono);
    assert.equal(r.status, 400);
    assert.match(r.corpo.erro, frase);
  }
  const r = await a.chamar("POST", "/api/produtos/crystal", { preco_centavos: 1500 }, dono);
  assert.equal(r.status, 200, JSON.stringify(r.corpo));
  assert.equal(r.corpo.produto.preco_centavos, 1500);
  assert.equal((await a.chamar("GET", "/api/produtos", null, mot)).corpo.produtos.find((x) => x.id === "crystal").preco_centavos, 1500);
  const novo = (await a.chamar("POST", "/api/rotas/1/pedidos", pedido(4), mot)).corpo.pedido;
  assert.equal(novo.total_centavos, 3 * 1500 + 1200);
  // o pedido de antes guardou o preço do dia dele
  const dia = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`, null, dono)).corpo;
  assert.equal(dia.pedidos.find((x) => x.id === velho.id).total_centavos, 3 * 1400 + 1200);
  a.fechar();
});
