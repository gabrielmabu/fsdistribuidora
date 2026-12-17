"use strict";
// O caminho do dono (e do financeiro) nas despesas, no Chromium a 327px: abre o "A pagar" pela tela dele, lança uma
// despesa fixa que repete todo mês e a vê nos próximos 30 dias, e dá baixa na conta vencida. Chamado pelo test/e2e.js,
// no app de verdade e na demonstração estática.
const Dominio = require("../public/shared/dominio.js");
require("../public/shared/despesas.js");

module.exports = async function despesas(pagina, base, conferir, rotulo) {
  const txt = async (sel) => (await pagina.textContent(sel)).replace(/\s+/g, " ").trim();
  const reaisDe = (t) => Math.round(parseFloat(t.replace(/[^\d,]/g, "").replace(",", ".")) * 100);
  const hoje = Dominio.hojeLocal(), daqui = (n) => Dominio.Despesas.somarDias(hoje, n);
  const br = (d) => d.split("-").reverse().join("/");

  // o dono chega pela tela dele (Quem cobrar); a página carrega do zero (na demonstração, os dados voltam ao começo)
  await pagina.goto("about:blank");
  await pagina.goto(base + "/#/");
  await pagina.getByRole("link", { name: /Dono/ }).click();
  await pagina.waitForSelector(".pendencias li");
  await pagina.getByRole("link", { name: "Despesas a pagar" }).click();
  await pagina.waitForSelector("#faixa-mes");
  const total = reaisDe(await txt("#ap-total"));
  conferir(`${rotulo}: dono vê as despesas a pagar separadas em vencidas, esta semana e próximos 30 dias`, (await txt("h1")) === "A pagar"
    && (await txt("#t-vencidas")).startsWith("Vencidas R$ 1.184,37") && (await txt("#faixa-vencidas")).includes("Conta de energia do galpão")
    && (await txt("#faixa-semana")).includes("Aluguel do galpão") && (await txt("#faixa-mes")).includes("Salários da equipe") && total > 0);
  conferir(`${rotulo}: a vencida diz há quantos dias venceu`, (await txt("#faixa-vencidas .despesa")).includes("venceu há 3 dias"));
  conferir(`${rotulo}: a pagar sem rolagem lateral a 327px`, await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));

  // lança uma despesa fixa: a categoria fixa já marca "repete todo mês"
  await pagina.getByRole("link", { name: "Lançar despesa" }).click();
  await pagina.waitForSelector("#form-despesa");
  await pagina.click("#form-despesa button[type=submit]");
  conferir(`${rotulo}: lançar despesa sem descrição avisa com frase inteira`, (await txt("#erro-despesa")) === "Escreva a descrição da despesa (pelo menos 2 letras).");
  conferir(`${rotulo}: lançar despesa sem rolagem lateral a 327px`, await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
  await pagina.fill("#d-descricao", "Sistema de rastreio da frota");
  await pagina.selectOption("#d-categoria", "internet");
  conferir(`${rotulo}: categoria fixa já marca "repete todo mês"`, await pagina.isChecked("#d-recorrente"));
  await pagina.fill("#d-valor", "1.290,50");
  await pagina.fill("#d-vencimento", daqui(20));
  await pagina.click("#form-despesa button[type=submit]");
  await pagina.waitForSelector("#aviso .sucesso");
  const linha = pagina.locator("#faixa-mes .despesa", { hasText: "Sistema de rastreio da frota" });
  conferir("dono lança despesa fixa e vê nos próximos 30 dias" + (rotulo === "servidor" ? "" : ` (${rotulo})`), (await linha.count()) === 1
    && (await linha.textContent()).replace(/\s+/g, " ").includes("R$ 1.290,50") && (await linha.textContent()).includes("todo mês")
    && (await txt("#aviso")).includes(`Repete todo mês: a de ${br(Dominio.Despesas.mesSeguinte(daqui(20), Number(daqui(20).slice(8))))} já está programada`)
    && reaisDe(await txt("#ap-total")) === total + 129050 && (await pagina.evaluate(() => location.hash)) === "#/despesas");

  // a baixa da conta vencida: "Pagar" abre a data (hoje), e ela sai do a pagar
  const vencida = pagina.locator("#faixa-vencidas .despesa").first();
  await vencida.locator("summary").click();
  conferir(`${rotulo}: o pagar já vem com a data de hoje`, (await vencida.locator("input[type=date]").inputValue()) === hoje);
  await vencida.locator("button[type=submit]").click();
  await pagina.waitForFunction(() => /Paga:/.test(document.querySelector("#aviso").textContent));
  conferir(`${rotulo}: dono dá baixa na conta vencida e ela sai do a pagar`, (await txt("#aviso")).includes(`Paga: Conta de energia do galpão, R$ 1.184,37 em ${br(hoje)}`)
    && (await pagina.locator("#faixa-vencidas .despesa").count()) === 0 && (await txt("#faixa-vencidas")).includes("Nenhuma conta vencida")
    && reaisDe(await txt("#ap-total")) === total + 129050 - 118437);

  // o financeiro chega pela tela dele (Caixa das rotas)
  await pagina.goto(base + "/#/financeiro");
  await pagina.getByRole("link", { name: "Despesas a pagar" }).click();
  await pagina.waitForSelector("#faixa-mes");
  conferir(`${rotulo}: financeiro também abre as despesas a pagar`, (await txt("h1")) === "A pagar" && (await txt("#topo-sub")).includes("financeiro")
    && (await pagina.getAttribute("#ir-lancar", "href")) === "#/financeiro/despesas/nova");
};
