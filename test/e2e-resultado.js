"use strict";
// O caminho do dono (e do financeiro) até a DRE do mês, no Chromium a 327px: chega pelo topo da tela dele, lê o lucro
// do mês numa frase inteira, as contas na ordem (receita por marca, compra de água, margem, variáveis e vales, fixas)
// com o valor à direita, e filtra uma rota. Chamado pelo test/e2e.js, no app de verdade e na demonstração estática.
const Dominio = require("../public/shared/dominio.js");
require("../public/shared/despesas.js");
require("../public/shared/resultado.js");

module.exports = async function resultado(pagina, base, conferir, rotulo) {
  const txt = async (sel) => (await pagina.textContent(sel)).replace(/\s+/g, " ").trim();
  const reaisDe = (t) => Math.round(parseFloat(t.replace(/[^\d,]/g, "").replace(",", ".")) * 100);
  const hoje = Dominio.hojeLocal();
  const mes = Dominio.Resultado.MESES[Number(hoje.slice(5, 7)) - 1];

  // o dono chega pela tela dele (Quem cobrar): os dois atalhos estão no topo, antes da primeira pendência
  await pagina.goto("about:blank");
  await pagina.goto(base + "/#/");
  await pagina.getByRole("link", { name: /Dono/ }).click();
  await pagina.waitForSelector(".pendencias li");
  const topo = await pagina.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect();
    return { dre: r("#ir-dre"), pagar: r("#ir-a-pagar"), lista: r(".pendencias li"), h: innerHeight };
  });
  conferir(`${rotulo}: DRE do mês e Despesas a pagar lado a lado no topo do dono, sem tirar a 1ª pendência da tela`,
    Math.abs(topo.dre.top - topo.pagar.top) < 2 && topo.dre.bottom < topo.lista.top && topo.dre.height >= 48 && topo.dre.height < 60 && topo.pagar.height < 60 && topo.lista.bottom <= topo.h);
  await pagina.getByRole("link", { name: "DRE do mês" }).click();
  await pagina.waitForSelector("#dre-total");
  const frase = await txt("#dre-frase");
  const lucro = reaisDe(await txt("#dre-total"));
  conferir(`${rotulo}: dono vê o lucro do mês na DRE`, (await txt("h1")) === "DRE do mês" && lucro > 0
    && frase.startsWith(`Lucro de ${(await txt("#dre-total"))} em ${mes}`) && (await txt("#dre-lucro .valor")) === (await txt("#dre-total")));
  const ordem = await pagina.locator(".lista.dre").first().locator("li").evaluateAll((l) => l.map((x) => x.id));
  conferir(`${rotulo}: a DRE na ordem receita por marca, compra de água, margem, variáveis e vales, fixas e o lucro`, ordem.join(" ")
    === "dre-receita_crystal dre-receita_iaia dre-receita dre-cmv dre-margem dre-variaveis dre-vales dre-fixas dre-lucro");
  const v = {};
  for (const id of ["receita", "cmv", "margem", "variaveis", "vales", "fixas"]) v[id] = reaisDe(await txt(`#dre-${id} .valor`));
  conferir(`${rotulo}: a conta da DRE fecha na tela (receita − compra = margem; margem − variáveis − vales − fixas = lucro)`,
    v.receita - v.cmv === v.margem && Math.abs(v.margem - v.variaveis - v.vales - v.fixas - lucro) <= 1);
  const alinhado = await pagina.evaluate(() => [...document.querySelectorAll(".lista.dre li .valor")].map((e) => Math.round(e.getBoundingClientRect().right)));
  conferir(`${rotulo}: os valores da DRE alinhados à direita`, alinhado.length >= 12 && alinhado.every((x) => x === alinhado[0]));
  conferir(`${rotulo}: DRE sem rolagem lateral a 327px`, await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
  // uma rota: só as vendas, os vales e as despesas dela (menos que a empresa toda)
  await pagina.selectOption("#f-dre-rota", "3");
  await pagina.waitForFunction(() => /Rota 3/.test(document.querySelector(".cab-tela .apoio").textContent));
  conferir(`${rotulo}: a DRE de uma rota mostra só a receita dela`, reaisDe(await txt("#dre-receita .valor")) < v.receita
    && reaisDe(await txt("#dre-cmv .valor")) === 0 && (await pagina.evaluate(() => document.activeElement.id)) === "f-dre-rota");
  await pagina.selectOption("#f-dre-rota", "");
  await pagina.waitForFunction(() => /Empresa toda/.test(document.querySelector(".cab-tela .apoio").textContent));
  // o financeiro também chega pelo topo da tela dele
  await pagina.goto(base + "/#/financeiro");
  await pagina.waitForSelector(".rotas li");
  await pagina.getByRole("link", { name: "DRE do mês" }).click();
  await pagina.waitForSelector("#dre-total");
  conferir(`${rotulo}: financeiro abre a DRE pelo topo da tela dele`, (await txt("h1")) === "DRE do mês" && (await pagina.evaluate(() => location.hash)) === "#/financeiro/dre");
  // o resto do polimento do designer nas telas do financeiro: o caixa do dia na faixa do topo e UMA ação por rota
  // ("Fechar caixa" destacada na rota que espera o fechamento); o caixa fechado diz primeiro o resultado e o que fazer
  await pagina.goto(base + "/#/financeiro");
  await pagina.waitForSelector("#faixa-caixa");
  const fin = await pagina.evaluate(() => ({ faixa: document.querySelector("#faixa-caixa").getBoundingClientRect().bottom <= document.querySelector(".rotas").getBoundingClientRect().top,
    acoes: [...document.querySelectorAll(".rotas li")].map((li) => li.querySelectorAll(".acao").length), fechar: [...document.querySelectorAll(".rotas .acao.principal")].map((a) => a.textContent),
    conferidas: [...document.querySelectorAll(".rotas .selo-conferida")].length }));
  conferir(`${rotulo}: caixa das rotas com o resumo no topo e uma ação em cada rota`, fin.faixa && fin.acoes.length === 7 && fin.acoes.every((n) => n === 1) && fin.fechar.length === fin.conferidas && fin.fechar.every((t) => t === "Fechar caixa"));
  await pagina.goto(base + "/#/financeiro/7");
  await pagina.waitForSelector("#t-fechado");
  const fech = await pagina.evaluate(() => ({ antes: document.querySelector("#proximo-passo").getBoundingClientRect().top < document.querySelector(".resumo").getBoundingClientRect().top,
    texto: document.querySelector("#proximo-passo").textContent.replace(/\s+/g, " ") }));
  conferir(`${rotulo}: caixa fechado diz o resultado e o próximo passo antes dos valores`, fech.antes && fech.texto.includes("Agora: acertar a falta de R$ 20,00 com Wellington"));
};
