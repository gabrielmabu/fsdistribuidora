"use strict";
// A DRE do mês (public/shared/resultado.js): o servidor de verdade, com banco em memória; cada teste sobe um app novo.
// Os números são feitos à mão num mês sem a demonstração de vendas (junho de 2026, com o "hoje" da demo em março):
// lá só estão as fixas que repetem todo mês (aluguel, salários, energia, internet e contador).
const test = require("node:test");
const assert = require("node:assert/strict");
const { criarApp } = require("../server.js");

const HOJE = "2026-03-10";
const FOTO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==";
async function subir(hoje = HOJE) {
  const app = criarApp({ banco: ":memory:", demo: true, data: hoje });
  const srv = await new Promise((ok) => { const s = app.listen(0, () => ok(s)); });
  const base = `http://localhost:${srv.address().port}`;
  // o acesso: os testes da API entram como o dono da demonstração (vê e lança tudo), com a senha padrão
  const token = (await (await fetch(base + "/api/entrar", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pessoa_id: 1, senha: "fs2027" }) })).json()).token;
  const chamar = async (metodo, url, corpo) => {
    const r = await fetch(base + url, { method: metodo, headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: corpo ? JSON.stringify(corpo) : undefined });
    return { status: r.status, corpo: await r.json() };
  };
  return { chamar, fechar: () => srv.close() };
}
// as fixas que a demonstração repete todo mês: aluguel 6.500,00 + salários 24.300,00 + energia 1.184,37 + internet 289,90 + contador 950,00
const FIXAS = 650000 + 2430000 + 118437 + 28990 + 95000; // 3.322.427 centavos

async function junho(a) {
  const ok = (r) => { assert.ok(r.status < 300, JSON.stringify(r.corpo)); return r.corpo; };
  // Rota 3: Metalúrgica Forte, 10 Crystal + 5 Iaiá = 140,00 + 60,00 = R$ 200,00 em dinheiro
  ok(await a.chamar("POST", "/api/rotas/3/pedidos", { data: "2026-06-02", cliente_id: 7, crystal: 10, iaia: 5, vazios_crystal: 10, vazios_iaia: 5, pagamento: { tipo: "total", forma: "dinheiro" } }));
  // Rota 3: Oficina do Beto, 5 Crystal = R$ 70,00 fiado; paga R$ 30,00 em dinheiro no dia 10
  const fiado = ok(await a.chamar("POST", "/api/rotas/3/pedidos", { data: "2026-06-04", cliente_id: 8, crystal: 5, vazios_crystal: 5, pagamento: { tipo: "fiado" } })).pedido;
  ok(await a.chamar("POST", `/api/pedidos/${fiado.id}/recebimento`, { valor: 3000, forma: "dinheiro", quem: "dono", data: "2026-06-10" }));
  // Rota 5: Sítio Boa Esperança, 10 Iaiá = R$ 120,00 no pix, confirmado só em 1º de julho
  const pix = ok(await a.chamar("POST", "/api/rotas/5/pedidos", { data: "2026-06-03", cliente_id: 11, iaia: 10, vazios_iaia: 10, pagamento: { tipo: "total", forma: "pix" } })).pedido;
  ok(await a.chamar("POST", `/api/pedidos/${pix.id}/confirmar-pix`, { quem: "financeiro", data: "2026-07-01" }));
  // vale de combustível da Rota 3: R$ 150,00
  ok(await a.chamar("POST", "/api/rotas/3/vales", { data: "2026-06-02", tipo: "combustivel", valor: 15000, foto: FOTO }));
  // compra de água Crystal da empresa, R$ 90,00, paga no vencimento; manutenção da Rota 3, R$ 40,00, ainda a pagar
  const agua = ok(await a.chamar("POST", "/api/despesas", { descricao: "Água Crystal", categoria: "agua_crystal", valor: 9000, vencimento: "2026-06-05" })).despesa;
  ok(await a.chamar("POST", `/api/despesas/${agua.id}/pagamento`, { data: "2026-06-05" }));
  ok(await a.chamar("POST", "/api/despesas", { descricao: "Freio", categoria: "manutencao", valor: 4000, vencimento: "2026-06-20", rota_id: 3 }));
}
const linha = (d, id) => d.linhas.find((l) => l.id === id);

test("DRE do mês: vendas menos custos e despesas dá o lucro", async () => {
  const a = await subir();
  await junho(a);
  const r = await a.chamar("GET", `/api/resultado?mes=2026-06&hoje=${HOJE}`);
  assert.equal(r.status, 200);
  const d = r.corpo;
  assert.equal(d.mes_nome, "junho");
  assert.equal(d.anterior_nome, "maio");
  // receita: Crystal 15 × 14,00 = 210,00; Iaiá 15 × 12,00 = 180,00; total 390,00 (o pix conta no dia do pedido)
  assert.equal(linha(d, "receita_crystal").atual, 21000);
  assert.equal(linha(d, "receita_iaia").atual, 18000);
  assert.equal(linha(d, "receita").atual, 39000);
  assert.equal(linha(d, "cmv").atual, 9000);
  assert.equal(linha(d, "margem").atual, 30000); // 390,00 − 90,00
  assert.equal(linha(d, "variaveis").atual, 4000); // o freio conta no vencimento, mesmo sem pagar
  assert.equal(linha(d, "vales").atual, 15000);
  assert.equal(linha(d, "fixas").atual, FIXAS);
  // lucro = 300,00 − 40,00 − 150,00 − 33.224,27 = −33.114,27: prejuízo
  assert.equal(d.atual.lucro, 30000 - 4000 - 15000 - FIXAS);
  assert.equal(d.atual.lucro, -3311427);
  assert.equal(linha(d, "lucro").atual, d.atual.lucro);
  // as contas na ordem do dono
  assert.deepEqual(d.linhas.map((l) => l.id), ["receita_crystal", "receita_iaia", "receita", "cmv", "margem", "variaveis", "vales", "fixas", "lucro"]);
  // maio, ao lado: só as fixas
  assert.equal(linha(d, "receita").anterior, 0);
  assert.equal(d.anterior.lucro, -FIXAS);
  // o caixa de junho: entrou 200,00 (dinheiro) + 30,00 (recebido depois); o pix só em julho.
  // Saiu: a água paga (90,00) + o vale (150,00); o freio e as fixas não foram pagos
  assert.deepEqual([d.atual.caixa.entrou, d.atual.caixa.pago, d.atual.caixa.saldo], [23000, 24000, -1000]);
  const julho = (await a.chamar("GET", `/api/resultado?mes=2026-07&hoje=${HOJE}`)).corpo;
  assert.equal(julho.atual.caixa.recebido_depois, 12000);
  assert.equal(julho.atual.receita, 0);
  a.fechar();
});

test("DRE da rota: só as vendas, os vales e as despesas dela", async () => {
  const a = await subir();
  await junho(a);
  const d = (await a.chamar("GET", `/api/resultado?mes=2026-06&rota=3&hoje=${HOJE}`)).corpo;
  assert.equal(d.rota.id, 3);
  // Rota 3: 15 Crystal (210,00) + 5 Iaiá (60,00) = 270,00; a água e as fixas são da empresa, ficam fora
  assert.equal(d.atual.receita, 27000);
  assert.equal(d.atual.receita_iaia, 6000);
  assert.deepEqual([d.atual.cmv, d.atual.variaveis, d.atual.vales, d.atual.fixas], [0, 4000, 15000, 0]);
  assert.equal(d.atual.lucro, 27000 - 4000 - 15000); // R$ 80,00 de lucro
  assert.deepEqual([d.atual.caixa.entrou, d.atual.caixa.pago], [23000, 15000]);
  // a Rota 5: o pix de 120,00 e mais nada
  const r5 = (await a.chamar("GET", `/api/resultado?mes=2026-06&rota=5&hoje=${HOJE}`)).corpo;
  assert.deepEqual([r5.atual.receita, r5.atual.lucro, r5.atual.caixa.entrou], [12000, 12000, 0]);
  a.fechar();
});

test("DRE da demonstração: 7 caminhões de ~700 águas dão lucro no mês e no anterior", async () => {
  const a = await subir();
  const d = (await a.chamar("GET", `/api/resultado?hoje=${HOJE}`)).corpo;
  assert.equal(d.mes, "2026-03");
  assert.ok(d.em_andamento);
  assert.ok(d.atual.lucro > 0 && d.anterior.lucro > 0, `lucro ${d.atual.lucro} e ${d.anterior.lucro}`);
  // fevereiro de 2026: 24 dias de segunda a sábado × 7 rotas × ~630 águas vendidas
  const aguas = d.anterior.aguas_crystal + d.anterior.aguas_iaia;
  assert.ok(aguas > 24 * 7 * 600 && aguas < 24 * 7 * 700, `${aguas} águas`);
  assert.ok(d.anterior.margem > 0 && d.anterior.lucro < d.anterior.margem);
  // a demonstração não deixa nada pendente: o Quem cobrar e o A pagar continuam os das outras demonstrações
  assert.equal((await a.chamar("GET", `/api/despesas?hoje=${HOJE}`)).corpo.faixas[0].despesas.length, 1);
  a.fechar();
});

test("DRE recusa mês e rota que não existem, com frase", async () => {
  const a = await subir();
  const mes = await a.chamar("GET", "/api/resultado?mes=2026-13");
  assert.equal(mes.status, 400);
  assert.match(mes.corpo.erro, /formato ano-mês/);
  const rota = await a.chamar("GET", "/api/resultado?rota=99");
  assert.equal(rota.status, 404);
  a.fechar();
});

// defeito de 18/12/2026: o histórico ia do dia 1º do mês anterior até hoje, então a demonstração crescia um dia a cada
// dia e o caso congelado "pedido-com-vazios" mudava de número de pedido sozinho, sem mexer no código
test("a demonstração tem o mesmo tamanho em qualquer dia: o pedido novo ganha o mesmo número", async () => {
  const ids = [];
  for (const hoje of ["2026-03-10", "2026-03-31", "2026-05-02", "2026-03-09", "2026-03-15"]) {
    const { chamar, fechar } = await subir(hoje);
    try {
      const r = await chamar("POST", "/api/rotas/1/pedidos", { data: hoje, cliente_id: 4, crystal: 1, iaia: 0, vazios_crystal: 1, vazios_iaia: 0,
        pagamento: { tipo: "total", forma: "dinheiro" } });
      assert.equal(r.status, 201, JSON.stringify(r.corpo));
      ids.push(r.corpo.pedido.id);
    } finally { fechar(); }
  }
  assert.deepEqual(ids, ids.map(() => ids[0]));
});
