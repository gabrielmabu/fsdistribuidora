"use strict";
// As despesas (pedido do dono: "precisamos ter também despesas fixas, variáveis, e pagamento ou despesas futuras"):
// o servidor de verdade, com banco em memória; cada teste sobe um app novo. A regra mora em public/shared/despesas.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const { criarApp } = require("../server.js");

const HOJE = "2026-03-10";
async function subir(opcoes = { demo: true, data: HOJE }) {
  const app = criarApp({ banco: ":memory:", ...opcoes });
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
const faixa = (corpo, id) => corpo.faixas.find((f) => f.id === id);
const acha = (corpo, descricao) => corpo.faixas.flatMap((f) => f.despesas.map((d) => Object.assign({ faixa: f.id }, d))).filter((d) => d.descricao === descricao);

test("despesa futura aparece a pagar até a baixa", async () => {
  const a = await subir();
  const r = await a.chamar("POST", "/api/despesas", { descricao: "Pneus novos", categoria: "manutencao", valor: 320000, vencimento: "2026-03-28", rota_id: 2 });
  assert.equal(r.status, 201);
  assert.equal(r.corpo.despesa.tipo, "variavel");
  assert.equal(r.corpo.despesa.rota, "Rota 2 — Bairro Novo");
  assert.equal(r.corpo.despesa.paga_em, null);
  const antes = (await a.chamar("GET", `/api/despesas?hoje=${HOJE}`)).corpo;
  const [pneus] = acha(antes, "Pneus novos");
  assert.equal(pneus.faixa, "mes"); // 18 dias pra frente: nos próximos 30 dias, não nesta semana
  assert.equal(pneus.dias, 18);
  // ainda a pagar no dia do vencimento (esta semana) e depois dele (vencida)
  assert.equal(acha((await a.chamar("GET", "/api/despesas?hoje=2026-03-25")).corpo, "Pneus novos")[0].faixa, "semana");
  assert.equal(acha((await a.chamar("GET", "/api/despesas?hoje=2026-04-02")).corpo, "Pneus novos")[0].faixa, "vencidas");
  // a baixa: paga com a data; sai do a pagar e o total da faixa cai o valor dela
  const paga = await a.chamar("POST", `/api/despesas/${pneus.id}/pagamento`, { data: "2026-03-27" });
  assert.equal(paga.status, 200);
  assert.equal(paga.corpo.despesa.paga_em, "2026-03-27");
  const depois = (await a.chamar("GET", `/api/despesas?hoje=${HOJE}`)).corpo;
  assert.equal(acha(depois, "Pneus novos").length, 0);
  assert.equal(faixa(depois, "mes").total_centavos, faixa(antes, "mes").total_centavos - 320000);
  assert.equal(depois.total_centavos, antes.total_centavos - 320000);
  // pagar de novo é recusado com frase inteira
  const deNovo = await a.chamar("POST", `/api/despesas/${pneus.id}/pagamento`, { data: "2026-03-28" });
  assert.equal(deNovo.status, 409);
  assert.equal(deNovo.corpo.erro, "Essa despesa já foi paga em 27/03/2026.");
  a.fechar();
});

test("despesa fixa mensal gera a do mês seguinte", async () => {
  const a = await subir();
  const r = await a.chamar("POST", "/api/despesas", { descricao: "Seguro da frota", categoria: "outras", valor: 210000, vencimento: "2026-01-31", recorrente: true });
  assert.equal(r.status, 201);
  assert.equal(r.corpo.despesa.recorrente, true);
  assert.equal(r.corpo.despesa.rota, "Empresa");
  // ao lançar, a do mês seguinte já fica programada; dia 31 num mês mais curto cai no último dia dele
  assert.deepEqual(r.corpo.serie.map((d) => d.vencimento), ["2026-01-31", "2026-02-28"]);
  // aberto o a pagar em 10/03, a série chega até os próximos 30 dias, sem repetir nenhuma: 31/03 entra
  const ap = (await a.chamar("GET", `/api/despesas?hoje=${HOJE}`)).corpo;
  const seguro = acha(ap, "Seguro da frota");
  assert.deepEqual(seguro.map((d) => [d.vencimento, d.faixa]), [["2026-01-31", "vencidas"], ["2026-02-28", "vencidas"], ["2026-03-31", "mes"]]);
  assert.ok(seguro.every((d) => d.valor_centavos === 210000 && d.recorrente && d.categoria === "outras"));
  // abrir de novo não duplica
  assert.equal(acha((await a.chamar("GET", `/api/despesas?hoje=${HOJE}`)).corpo, "Seguro da frota").length, 3);
  // a fixa (aluguel) já marca o tipo pela categoria; a compra de água é custo da mercadoria
  const aluguel = (await a.chamar("POST", "/api/despesas", { descricao: "Aluguel do depósito 2", categoria: "aluguel", valor: 150000, vencimento: "2026-03-15", recorrente: true })).corpo;
  assert.equal(aluguel.despesa.tipo, "fixa");
  assert.equal(aluguel.serie[1].vencimento, "2026-04-15");
  const agua = (await a.chamar("POST", "/api/despesas", { descricao: "Água Crystal", categoria: "agua_crystal", valor: 700000, vencimento: "2026-03-20" })).corpo;
  assert.equal(agua.despesa.tipo, "mercadoria");
  assert.deepEqual(agua.serie, []); // a que não repete não gera nada
  a.fechar();
});

test("lançar despesa sem descrição, categoria, valor ou vencimento é recusado com frase inteira", async () => {
  const a = await subir();
  const base = { descricao: "Conta de luz", categoria: "energia", valor: 50000, vencimento: "2026-03-20" };
  const tenta = async (muda) => (await a.chamar("POST", "/api/despesas", Object.assign({}, base, muda))).corpo.erro;
  assert.equal(await tenta({ descricao: " " }), "Escreva a descrição da despesa (pelo menos 2 letras).");
  assert.equal(await tenta({ categoria: "festa" }), "Escolha a categoria da despesa.");
  assert.equal(await tenta({ valor: 0 }), "Informe o valor da despesa em reais, maior que zero.");
  assert.equal(await tenta({ valor: 60000000 }), "O valor passou de R$ 500.000,00: confira o valor digitado.");
  assert.equal(await tenta({ vencimento: "" }), "Informe o dia do vencimento.");
  assert.equal(await tenta({ vencimento: "2026-02-30" }), "Esse dia de vencimento não existe no calendário: confira.");
  assert.equal(await tenta({ rota_id: 9 }), "Essa rota não existe.");
  const nada = await a.chamar("POST", "/api/despesas/9999/pagamento", { data: HOJE });
  assert.equal(nada.status, 404);
  assert.equal(nada.corpo.erro, "Essa despesa não existe.");
  a.fechar();
});

test("a pagar da demonstração: uma vencida, a semana e os 30 dias com o total de cada faixa; filtro empresa ou rota", async () => {
  const a = await subir();
  const ap = (await a.chamar("GET", `/api/despesas?hoje=${HOJE}`)).corpo;
  assert.deepEqual(faixa(ap, "vencidas").despesas.map((d) => d.descricao), ["Conta de energia do galpão"]);
  assert.equal(faixa(ap, "vencidas").total_centavos, 118437);
  assert.deepEqual(faixa(ap, "semana").despesas.map((d) => d.descricao), ["Troca de pneu do caminhão", "Aluguel do galpão", "Compra de água Crystal — 1.800 garrafões"]);
  assert.equal(faixa(ap, "semana").ate, "2026-03-16");
  assert.equal(faixa(ap, "semana").total_centavos, 125000 + 650000 + 1260000);
  const mes = faixa(ap, "mes");
  assert.equal(mes.ate, "2026-04-09");
  assert.ok(["Salários da equipe", "Compra de água Iaiá — 1.650 garrafões", "IPVA do caminhão — parcela", "Contador"].every((n) => mes.despesas.some((d) => d.descricao === n)));
  assert.equal(mes.total_centavos, mes.despesas.reduce((t, d) => t + d.valor_centavos, 0));
  assert.equal(ap.total_centavos, 118437 + 2035000 + mes.total_centavos);
  // o contador deste mês já foi pago (fica fora); o do mês que vem já está programado
  assert.deepEqual(acha(ap, "Contador").map((d) => d.vencimento), ["2026-04-04"]);
  // o IPVA da Rota 7 vence daqui a 45 dias: fica no "depois disso"
  assert.ok(ap.depois.quantas >= 1 && ap.depois.total_centavos >= 146000);
  // as da empresa e as de uma rota
  const r3 = (await a.chamar("GET", `/api/despesas?hoje=${HOJE}&rota=3`)).corpo;
  assert.deepEqual(r3.faixas.flatMap((f) => f.despesas.map((d) => d.descricao)), ["Troca de pneu do caminhão"]);
  const empresa = (await a.chamar("GET", `/api/despesas?hoje=${HOJE}&rota=empresa`)).corpo;
  assert.ok(empresa.faixas.every((f) => f.despesas.every((d) => d.rota === "Empresa")));
  assert.equal(empresa.categorias.find((c) => c.id === "agua_iaia").tipo, "mercadoria");
  a.fechar();
});

test("um banco antigo (arquivo sem a tabela de despesas) ganha a tabela ao abrir", async () => {
  const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
  const { DatabaseSync } = require("node:sqlite");
  const Dominio = require("../public/shared/dominio.js");
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "fs-banco-")), arquivo = path.join(pasta, "antigo.db");
  const antigo = new DatabaseSync(arquivo);
  antigo.exec(Dominio.ESQUEMA); // só as tabelas de antes: rotas, pedidos, vales, fechamentos, recebimentos
  antigo.close();
  const a = await subir({ banco: arquivo, data: HOJE });
  const r = await a.chamar("POST", "/api/despesas", { descricao: "Aluguel do depósito novo", categoria: "aluguel", valor: 650000, vencimento: "2026-03-15", recorrente: true });
  assert.equal(r.status, 201);
  assert.deepEqual(acha((await a.chamar("GET", `/api/despesas?hoje=${HOJE}`)).corpo, "Aluguel do depósito novo").map((d) => d.faixa), ["semana"]);
  a.fechar();
  fs.rmSync(pasta, { recursive: true, force: true });
});
