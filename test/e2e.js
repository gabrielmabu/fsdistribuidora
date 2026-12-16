"use strict";
// O caminho de quem usa, no Chromium, a 327px: o motorista lança um pedido com vazios e pagamento parcial, a conta
// de garrafões do cliente muda; o conferente lança a carga e confere a volta; e a demonstração estática (Pages) faz
// a tarefa 1 sem servidor. Termina com "tudo certo".
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const express = require("express");
const { chromium } = require("playwright");
const { criarApp } = require("../server.js");

let falhas = 0;
function conferir(nome, ok) {
  console.log(`${ok ? "ok" : "FALHOU"} — ${nome}`);
  if (!ok) falhas++;
}
const ouvir = (app) => new Promise((ok) => { const s = app.listen(0, () => ok(s)); });

async function tarefaPedido(pagina, base, rotulo) {
  await pagina.goto(base + "/#/motorista");
  await pagina.waitForSelector(".rotas li");
  conferir(`${rotulo}: motorista vê as 7 rotas`, (await pagina.locator(".rotas li").count()) === 7);
  await pagina.getByRole("link", { name: /Rota 1 — Centro/ }).click();
  await pagina.waitForSelector("#form-pedido");
  await pagina.selectOption("#cliente", { label: "Dona Lourdes" });
  await pagina.click('button[aria-label="Aumentar Crystal 20L"]');
  await pagina.click('button[aria-label="Aumentar Crystal 20L"]');
  await pagina.click('button[aria-label="Aumentar Vazios Crystal"]');
  conferir(`${rotulo}: total do pedido aparece em reais`, (await pagina.textContent("#total")).includes("28,00"));
  await pagina.check('input[name=tipo][value=parcial]');
  conferir(`${rotulo}: pagamento parcial pede o valor pago`, await pagina.isVisible("#valor"));
  await pagina.fill("#valor", "10,00");
  await pagina.click("#form-pedido button[type=submit]");
  await pagina.waitForSelector("#aviso .sucesso");
  const aviso = await pagina.textContent("#aviso");
  conferir(`${rotulo}: pedido lançado mostra os garrafões em comodato do cliente`, /3 Crystal/.test(aviso) && /0 Iaiá/.test(aviso));
  conferir(`${rotulo}: pedido parcial entra na lista como pago em parte`, (await pagina.textContent(".pedidos")).replace(/\s/g, " ").includes("Pago em parte (R$ 10,00)"));
  await pagina.getByRole("link", { name: "Ver conta do cliente" }).click();
  await pagina.waitForSelector("#saldo-crystal");
  conferir(`${rotulo}: conta corrente de garrafões do cliente por marca`, (await pagina.textContent("#saldo-crystal")) === "3");
  conferir(`${rotulo}: nada rola de lado a 327px`, await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
}

(async () => {
  const navegador = await chromium.launch();
  const ctx = await navegador.newContext({ viewport: { width: 327, height: 740 }, hasTouch: true, isMobile: true });
  const pagina = await ctx.newPage();
  const errosJs = [];
  pagina.on("pageerror", (e) => errosJs.push(e.message));

  // 1. o app de verdade
  const srv = await ouvir(criarApp({ banco: ":memory:", demo: true }));
  const base = `http://localhost:${srv.address().port}`;
  try {
    await pagina.goto(base + "/");
    conferir("início mostra os papéis motorista e conferente", (await pagina.locator(".papel").count()) === 2);
    await tarefaPedido(pagina, base, "servidor");

    // pedido sem cliente: frase na tela
    await pagina.goto(base + "/#/motorista/1");
    await pagina.waitForSelector("#form-pedido");
    await pagina.click("#form-pedido button[type=submit]");
    conferir("pedido sem cliente avisa com frase inteira", (await pagina.textContent("#erro-pedido")).includes("Escolha o cliente"));

    // cliente novo já vem escolhido no pedido
    await pagina.getByRole("link", { name: "Cliente novo nesta rota" }).click();
    await pagina.fill("#nome", "Quitanda da Rosa");
    await pagina.click('button[aria-label="Aumentar Crystal"]');
    await pagina.click("#form-cliente button[type=submit]");
    await pagina.waitForSelector("#form-pedido");
    conferir("cliente novo cadastrado já vem escolhido no pedido", (await pagina.$eval("#cliente", (s) => s.selectedOptions[0].textContent)) === "Quitanda da Rosa");

    // 2. conferente: carga da manhã numa rota sem carga, depois a volta
    await pagina.goto(base + "/#/conferente");
    await pagina.waitForSelector(".rotas li");
    conferir("conferente vê a etapa de cada rota", (await pagina.textContent(".rotas")).includes("Sem carga lançada"));
    await pagina.getByRole("link", { name: /Rota 3/ }).click();
    await pagina.waitForSelector("#form-carga");
    await pagina.fill("#c-crystal", "20");
    await pagina.fill("#c-iaia", "10");
    await pagina.click("#form-carga button[type=submit]");
    await pagina.waitForSelector("#form-volta");
    conferir("carga da manhã registrada por placa", (await pagina.textContent(".resumo")).includes("20 Crystal · 10 Iaiá"));
    await pagina.fill("#c-cheias_crystal", "18");
    await pagina.fill("#c-verde_crystal", "1");
    await pagina.fill("#c-cheias_iaia", "10");
    await pagina.click("#form-volta button[type=submit]");
    await pagina.waitForSelector("#t-conf");
    conferir("conferência da volta aponta a diferença com as vendas", (await pagina.textContent("#t-conf")).includes("não bate") && (await pagina.textContent(".confronto")).includes("Faltando 1"));
    conferir("conferência mostra avariadas baixa e verde", (await pagina.textContent(".confronto")).includes("1 verde"));
    conferir("conferência sem rolagem lateral a 327px", await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
  } finally { srv.close(); }

  // 3. a demonstração estática (o que o dono abre no Pages), sem servidor de API
  const pasta = path.join(__dirname, "..", "demo-e2e");
  execFileSync(process.execPath, [path.join(__dirname, "..", "scripts", "demo.js")], { env: { ...process.env, DEMO_SAIDA: pasta } });
  const estatico = express(); estatico.use("/app", express.static(pasta));
  const srv2 = await ouvir(estatico);
  try {
    await tarefaPedido(pagina, `http://localhost:${srv2.address().port}/app`, "demonstração");
  } finally {
    srv2.close();
    require("node:fs").rmSync(pasta, { recursive: true, force: true });
  }

  conferir("nenhum erro de JavaScript na página", errosJs.length === 0);
  if (errosJs.length) console.log(errosJs);
  await navegador.close();
  if (falhas) { console.log(`${falhas} conferência(s) falharam`); process.exit(1); }
  console.log("tudo certo");
})().catch((e) => { console.error(e); process.exit(1); });
