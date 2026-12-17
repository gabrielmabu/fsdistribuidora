"use strict";
// O desempenho das rotas e dos clientes (public/shared/desempenho.js): o servidor de verdade, com banco em memória.
// Os números são feitos à mão em junho de 2026, um mês sem a demonstração de vendas (o "hoje" da demo é março).
const test = require("node:test");
const assert = require("node:assert/strict");
const { criarApp } = require("../server.js");

const HOJE = "2026-03-10";
const FOTO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==";
async function subir() {
  const app = criarApp({ banco: ":memory:", demo: true, data: HOJE });
  const srv = await new Promise((ok) => { const s = app.listen(0, () => ok(s)); });
  const base = `http://localhost:${srv.address().port}`;
  // o acesso: os testes da API entram como o dono da demonstração (vê e lança tudo), com a senha padrão
  const token = (await (await fetch(base + "/api/entrar", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pessoa_id: 1, senha: "fs2027" }) })).json()).token;
  const chamar = async (metodo, url, corpo) => {
    const r = await fetch(base + url, { method: metodo, headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: corpo ? JSON.stringify(corpo) : undefined });
    return { status: r.status, corpo: await r.json() };
  };
  const ok = async (metodo, url, corpo) => { const r = await chamar(metodo, url, corpo); assert.ok(r.status < 300, JSON.stringify(r.corpo)); return r.corpo; };
  return { chamar, ok, fechar: () => srv.close() };
}

test("desempenho por rota soma vendas, fiado, vales e diferenças de cada rota", async () => {
  const a = await subir();
  const dia = "2026-06-02";
  // Rota 3 no dia 2: sai com 30 Crystal e 10 Iaiá
  await a.ok("POST", "/api/rotas/3/carga", { data: dia, placa: "UIO-7C89", crystal: 30, iaia: 10 });
  // Metalúrgica Forte: 10 Crystal + 5 Iaiá = 140,00 + 60,00 = R$ 200,00 em dinheiro
  await a.ok("POST", "/api/rotas/3/pedidos", { data: dia, cliente_id: 7, crystal: 10, iaia: 5, vazios_crystal: 10, vazios_iaia: 5, pagamento: { tipo: "total", forma: "dinheiro" } });
  // Oficina do Beto: 5 Crystal = R$ 70,00 fiado, trocou 1 verde; paga R$ 30,00 depois → ficam R$ 40,00 em aberto
  const fiado = (await a.ok("POST", "/api/rotas/3/pedidos", { data: dia, cliente_id: 8, crystal: 5, vazios_crystal: 5, troca_verde_crystal: 1, pagamento: { tipo: "fiado" } })).pedido;
  await a.ok("POST", `/api/pedidos/${fiado.id}/recebimento`, { valor: 3000, forma: "dinheiro", quem: "dono", data: "2026-06-10" });
  // vale de combustível: R$ 50,00
  await a.ok("POST", "/api/rotas/3/vales", { data: dia, tipo: "combustivel", valor: 5000, foto: FOTO });
  // a volta: deviam voltar 15 Crystal (30 − 15 vendidas), 14 boas + 1 verde; voltaram 12 boas + 1 verde → faltaram 2.
  // Iaiá: deviam voltar 5, voltaram 5.
  await a.ok("POST", "/api/rotas/3/conferencia", { data: dia, cheias_crystal: 12, verde_crystal: 1, cheias_iaia: 5, vazios_crystal: 15, vazios_iaia: 5 });
  // o caixa: dinheiro 200,00 − vale 50,00 = 150,00 a entregar; contou 140,00 → faltando 10,00
  await a.ok("POST", "/api/rotas/3/fechamento", { data: dia, contado: 14000 });
  // Rota 5, dia 3: Sítio Boa Esperança, 10 Iaiá = R$ 120,00 no pix
  await a.ok("POST", "/api/rotas/5/pedidos", { data: "2026-06-03", cliente_id: 11, iaia: 10, vazios_iaia: 10, pagamento: { tipo: "total", forma: "pix" } });
  // uma despesa de manutenção lançada pra Rota 3: R$ 20,00
  await a.ok("POST", "/api/despesas", { descricao: "Lâmpada do farol", categoria: "manutencao", valor: 2000, vencimento: "2026-06-05", rota_id: 3 });

  const d = await a.ok("GET", "/api/desempenho/rotas?de=2026-06-01&ate=2026-06-30");
  assert.equal(d.rotas.length, 7);
  const r3 = d.rotas.find((r) => r.id === 3), r5 = d.rotas.find((r) => r.id === 5);
  assert.equal(r3.aguas, 20); // 15 Crystal + 5 Iaiá
  assert.equal(r3.dias, 1);
  assert.equal(r3.aguas_por_dia, 20);
  assert.equal(r3.faturamento_centavos, 27000); // 200,00 + 70,00
  assert.equal(r3.pedidos, 2);
  assert.equal(r3.ticket_medio_centavos, 13500);
  assert.equal(r3.clientes, 2);
  assert.equal(r3.recebido_na_hora_centavos, 20000);
  assert.equal(r3.pct_na_hora, 74.1); // 200 / 270
  assert.equal(r3.fiado_aberto_centavos, 4000); // 70,00 − 30,00
  assert.equal(r3.pct_fiado, 14.8); // 40 / 270
  assert.equal(r3.vales_centavos, 5000);
  assert.equal(r3.pct_vales, 18.5); // 50 / 270
  assert.equal(r3.despesas_centavos, 2000);
  assert.equal(r3.resultado_centavos, 27000 - 5000 - 2000); // R$ 200,00
  assert.equal(r3.avariadas_trocadas, 1);
  assert.equal(r3.cheias_faltaram, 2);
  assert.equal(r3.diferenca_caixa_centavos, -1000);
  assert.deepEqual([r5.faturamento_centavos, r5.recebido_na_hora_centavos, r5.fiado_aberto_centavos, r5.resultado_centavos], [12000, 12000, 0, 12000]);
  // ordenadas pelo resultado: Rota 3 (200,00), Rota 5 (120,00), as outras com zero, pela ordem
  assert.deepEqual(d.rotas.map((r) => r.id), [3, 5, 1, 2, 4, 6, 7]);
  assert.equal(d.total.faturamento_centavos, 39000);
  // a Rota 3 destoa: fiado 14,8% contra a média 7,4% das duas que venderam; faltaram cheias e dinheiro
  const frases = d.avisos.filter((x) => x.rota_id === 3).map((x) => x.frase);
  assert.ok(frases.includes("Rota 3 — Vila Industrial: 14,8% de fiado em aberto, a média das rotas é 7,4%."), frases.join(" | "));
  assert.ok(frases.includes("Rota 3 — Vila Industrial: faltaram 2 águas cheias na volta do caminhão."));
  assert.ok(frases.includes("Rota 3 — Vila Industrial: faltaram R$ 10,00 no caixa fechado."));
  assert.equal(d.avisos.some((x) => x.rota_id === 5), false);
  // fora do período não conta
  const julho = await a.ok("GET", "/api/desempenho/rotas?de=2026-07-01&ate=2026-07-31");
  assert.equal(julho.total.faturamento_centavos, 0);
  // período ao contrário é recusado em frase
  const ruim = await a.chamar("GET", "/api/desempenho/rotas?de=2026-07-01&ate=2026-06-01");
  assert.equal(ruim.status, 400);
  assert.match(ruim.corpo.erro, /começo do período/);
  a.fechar();
});

test("desempenho por cliente mostra quem parou de comprar", async () => {
  const a = await subir();
  const pedido = (data, cliente, crystal, pagamento) => a.ok("POST", "/api/rotas/3/pedidos", { data, cliente_id: cliente, crystal, vazios_crystal: crystal, pagamento });
  const dinheiro = { tipo: "total", forma: "dinheiro" };
  // Metalúrgica Forte (7) comprava toda semana: 1, 8 e 15 de junho, 10 Crystal cada (R$ 140,00); depois sumiu
  for (const d of ["2026-06-01", "2026-06-08", "2026-06-15"]) await pedido(d, 7, 10, dinheiro);
  // Oficina do Beto (8): fiado em 22 e 29 de junho, 5 Crystal (R$ 70,00) cada, nada pago → fiado de R$ 140,00
  for (const d of ["2026-06-22", "2026-06-29"]) await pedido(d, 8, 5, { tipo: "fiado" });
  // olhando de 16 de junho a 10 de julho: a Metalúrgica está há 25 dias sem pedido (o último foi 15/6) e comprava a cada
  // 7 dias → parou. A Oficina comprou 2 vezes, ainda não tem 3 pedidos pra ter frequência.
  const d = await a.ok("GET", "/api/desempenho/clientes?de=2026-06-16&ate=2026-07-10&rota=3");
  const metal = d.avisos.find((x) => x.cliente_id === 7 && x.tipo === "parou");
  assert.ok(metal, JSON.stringify(d.avisos));
  assert.equal(metal.frase, "Metalúrgica Forte: sem pedido há 25 dias, comprava toda semana.");
  assert.equal(d.avisos.some((x) => x.cliente_id === 8 && x.tipo === "parou"), false);
  // o fiado da Oficina cresceu de R$ 0,00 pra R$ 140,00 no período
  const oficina = d.avisos.find((x) => x.cliente_id === 8 && x.tipo === "fiado");
  assert.equal(oficina.frase, "Oficina do Beto: o fiado subiu de R$ 0,00 pra R$ 140,00 no período, 2 pedidos sem pagar.");
  // o ranking do período: só quem comprou nele (a Oficina, R$ 140,00 em 2 pedidos)
  assert.deepEqual(d.clientes.map((c) => c.nome), ["Oficina do Beto"]);
  const c = d.clientes[0];
  assert.deepEqual([c.aguas, c.faturamento_centavos, c.pedidos, c.ticket_medio_centavos, c.dias_sem_pedido, c.fiado_aberto_centavos, c.fiado_dias],
    [10, 14000, 2, 7000, 11, 14000, 18]);
  // o comodato da Oficina: 2 Crystal + 2 Iaiá do saldo anterior, os vazios voltaram → 4
  assert.equal(c.comodato, 4);
  // a Metalúrgica, com 10 garrafões em comodato e nenhuma água no período: comodato alto pra pouca compra
  assert.ok(d.avisos.some((x) => x.cliente_id === 7 && x.tipo === "comodato"));
  // no período da compra, a Metalúrgica não parou: é a 1ª do ranking (R$ 420,00)
  const antes = await a.ok("GET", "/api/desempenho/clientes?de=2026-06-01&ate=2026-06-15&rota=3");
  assert.equal(antes.avisos.some((x) => x.cliente_id === 7 && x.tipo === "parou"), false);
  assert.deepEqual([antes.clientes[0].nome, antes.clientes[0].faturamento_centavos], ["Metalúrgica Forte", 42000]);
  a.fechar();
});

test("a demonstração mostra um cliente que parou e uma rota que destoa", async () => {
  const a = await subir();
  const r = await a.ok("GET", `/api/desempenho/rotas?hoje=${HOJE}`);
  assert.ok(r.avisos.some((x) => x.rota_id === 5 && x.tipo === "pct_despesas"), JSON.stringify(r.avisos));
  const c = await a.ok("GET", `/api/desempenho/clientes?hoje=${HOJE}`);
  assert.ok(c.avisos.some((x) => x.tipo === "parou" && x.frase.startsWith("Mercado Bom Preço: sem pedido há 24 dias")), JSON.stringify(c.avisos.slice(0, 3)));
  a.fechar();
});

test("desempenho dos clientes filtra a rota e recusa rota e data que não existem, com frase", async () => {
  const a = await subir();
  // o dono filtra a Rota 2: o Mercado Bom Preço (que parou) continua no aviso, e só clientes da Rota 2 no ranking
  const r2 = await a.ok("GET", `/api/desempenho/clientes?hoje=${HOJE}&rota=2`);
  assert.ok(r2.avisos.some((x) => x.tipo === "parou" && x.frase.startsWith("Mercado Bom Preço")));
  assert.ok(r2.clientes.length > 0 && r2.clientes.every((c) => c.rota_id === 2));
  const r3 = await a.ok("GET", `/api/desempenho/clientes?hoje=${HOJE}&rota=3`);
  assert.equal(r3.avisos.some((x) => x.frase.startsWith("Mercado Bom Preço")), false);
  const rota = await a.chamar("GET", "/api/desempenho/clientes?rota=99");
  assert.equal(rota.status, 404);
  assert.match(rota.corpo.erro, /\w+ \w+/);
  const data = await a.chamar("GET", "/api/desempenho/rotas?de=ontem");
  assert.equal(data.status, 400);
  assert.match(data.corpo.erro, /\w+ \w+/);
  const longo = await a.chamar("GET", "/api/desempenho/rotas?de=2024-01-01&ate=2026-01-01");
  assert.equal(longo.status, 400);
  assert.match(longo.corpo.erro, /até um ano/);
  a.fechar();
});
