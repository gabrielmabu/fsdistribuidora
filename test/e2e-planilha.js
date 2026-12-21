"use strict";
// O sistema de verdade no GitHub Pages (/sistema/) com o banco na planilha Google, no Chromium a 327px: o aparelho se
// liga à planilha, o dono faz o primeiro acesso, põe na rota um cliente que veio das bases antigas com o preço
// combinado e cadastra o motorista; o motorista, em OUTRO celular, escolhe o nome, entra sem senha e lança o pedido com o preço do
// cliente; o dono, que ficou com a planilha velha na memória, grava depois sem apagar o pedido (conflito resolvido).
// A planilha é o planilha/Codigo.gs de verdade sobre a planilha de mentira (test/planilha-falsa.js).
const path = require("node:path");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const express = require("express");
const { criarPlanilha, servir } = require("./planilha-falsa.js");

module.exports = async function planilha(navegador, ouvir, conferir) {
  const pasta = path.join(__dirname, "..", "sistema-e2e");
  execFileSync(process.execPath, [path.join(__dirname, "..", "scripts", "sistema.js")], { env: { ...process.env, SISTEMA_SAIDA: pasta, SISTEMA_PLANILHA_URL: "" } });
  const p = criarPlanilha();
  p.configurar();
  // dois clientes migrados das bases antigas: sem rota, com o preço combinado
  p.preencher("clientes", ["id", "nome", "rota_id", "endereco", "telefone", "comodato_inicial_crystal", "comodato_inicial_iaia", "preco_crystal_centavos", "preco_iaia_centavos"],
    [{ id: 1, nome: "Ailton", rota_id: "", preco_crystal_centavos: 760, preco_iaia_centavos: 450 },
      { id: 2, nome: "Adriano Vitória", rota_id: "", preco_iaia_centavos: 440 }]);
  const estatico = express(); estatico.use("/sistema", express.static(pasta));
  const srvA = await ouvir(estatico), srvP = await ouvir(servir(p, express));
  const base = `http://localhost:${srvA.address().port}/sistema/`;
  const urlPlanilha = `http://localhost:${srvP.address().port}/macros/s/teste/exec`;
  const celular = async () => {
    const ctx = await navegador.newContext({ viewport: { width: 327, height: 740 }, hasTouch: true, isMobile: true });
    const pg = await ctx.newPage();
    pg.erros = []; pg.on("pageerror", (e) => pg.erros.push(e.message));
    return pg;
  };
  const txt = async (pg, sel) => (await pg.textContent(sel)).replace(/\s+/g, " ").trim();
  try {
    const dono = await celular();
    await dono.goto(base);
    await dono.waitForSelector("#form-conectar");
    await dono.fill("#url-planilha", "https://exemplo.com/planilha");
    await dono.click("#form-conectar button[type=submit]");
    conferir("planilha: endereço errado da planilha avisa com frase inteira", (await txt(dono, "#erro-conectar")).includes("começa com https://script.google.com/ e termina com /exec"));
    // o endereço do teste não é do Google: liga direto no aparelho
    await dono.evaluate((u) => localStorage.setItem("fs-planilha-url", u), urlPlanilha);
    await dono.goto(base + "#/");
    await dono.reload();
    await dono.waitForSelector("#form-entrar #nome-dono");
    conferir("planilha: o primeiro aparelho cria o dono", (await txt(dono, "#t-entrar")).includes("Primeiro acesso"));
    await dono.fill("#nome-dono", "Fábio");
    await dono.click("#form-entrar button[type=submit]");
    await dono.waitForSelector(".papel");
    conferir("planilha: o dono entra e vê os 4 papéis", (await dono.locator(".papel").count()) === 4 && p.linhas("pessoas").length === 1);
    // os clientes que vieram das bases antigas: sem rota primeiro; o dono põe o Ailton na Rota 1
    await dono.click("#ir-clientes");
    await dono.waitForSelector(".clientes-lista");
    conferir("planilha: os clientes das bases antigas aparecem sem rota, com o preço combinado", (await txt(dono, "#c-rota")).includes("Sem rota (2)")
      && (await txt(dono, ".clientes-lista")).includes("Ailton R$ 7,60 · R$ 4,50"));
    await dono.locator(".cliente-linha", { hasText: "Ailton" }).locator("summary").click();
    await dono.selectOption("#cr-1", "1");
    await dono.click('.form-cliente[data-id="1"] button[type=submit]');
    await dono.waitForSelector("#aviso .sucesso");
    conferir("planilha: o dono põe o cliente na rota e a planilha guarda", p.linhas("clientes").find((c) => c.id === "1").rota_id === "1");
    // cadastra o motorista da Rota 1
    await dono.goto(base + "#/pessoas");
    await dono.waitForSelector("#form-pessoa");
    await dono.fill("#p-nome", "Josué");
    await dono.selectOption("#p-rota", "1");
    await dono.click("#form-pessoa button[type=submit]");
    await dono.waitForSelector("#aviso .sucesso");
    conferir("planilha: o dono cadastra o motorista e o link pra equipe aparece", p.linhas("pessoas").length === 2
      && (await txt(dono, "#link-equipe")).includes("#/conectar/"));

    // OUTRO celular: o motorista abre o link da equipe, entra e lança o pedido
    const mot = await celular();
    await mot.goto(base + "#/conectar/" + encodeURIComponent("https://script.google.com/macros/s/teste/exec"));
    await mot.waitForFunction(() => localStorage.getItem("fs-planilha-url") && location.hash === "#/");
    conferir("planilha: o link da equipe liga o aparelho sozinho", (await mot.evaluate(() => localStorage.getItem("fs-planilha-url"))).startsWith("https://script.google.com/"));
    await mot.evaluate((u) => localStorage.setItem("fs-planilha-url", u), urlPlanilha);
    await mot.reload();
    await mot.waitForSelector("#form-entrar");
    await mot.selectOption("#quem-entra", "2");
    conferir("planilha: o motorista escolhe o nome e entra sem senha", await mot.isHidden("#campo-senha"));
    await mot.click("#form-entrar button[type=submit]");
    await mot.waitForSelector("#form-pedido");
    await mot.selectOption("#cliente", "1");
    await mot.fill("#c-crystal", "30");
    await mot.dispatchEvent("#c-crystal", "input");
    conferir("planilha: o pedido usa o preço combinado com o cliente", (await txt(mot, "#total")) === "R$ 228,00" && (await txt(mot, "#preco-cliente")).includes("Crystal R$ 7,60"));
    await mot.click("#form-pedido button[type=submit]");
    await mot.waitForSelector("#aviso .sucesso");
    const ped = p.linhas("pedidos");
    conferir("planilha: o pedido do motorista fica gravado na planilha com quem lançou", ped.length === 1 && ped[0].total_centavos === "22800" && ped[0].quem_id === "2"
      && p.linhas("viagens").length === 1);

    // o dono estava com a planilha velha na memória: grava o outro cliente; dá conflito, ele busca o que mudou e refaz
    await dono.goto(base + "#/clientes");
    await dono.waitForSelector(".clientes-lista");
    await dono.locator(".cliente-linha", { hasText: "Adriano" }).locator("summary").click();
    await dono.selectOption("#cr-2", "2");
    await dono.click('.form-cliente[data-id="2"] button[type=submit]');
    await dono.waitForSelector("#aviso .sucesso");
    conferir("planilha: dois celulares gravando não apagam um ao outro", p.linhas("pedidos").length === 1 && p.linhas("clientes").find((c) => c.id === "2").rota_id === "2");
    await dono.goto(base + "#/motorista/1");
    await dono.waitForSelector("#t-pedidos");
    conferir("planilha: o dono vê o pedido que o motorista lançou no outro celular", (await txt(dono, ".pedidos")).includes("Ailton") && (await txt(dono, ".pedidos")).includes("R$ 228,00"));
    // o vale com foto: a foto vai pro Drive e a planilha guarda o endereço
    await mot.click("#abrir-vale");
    await mot.check("input[name=tipo_vale][value=almoco]");
    await mot.fill("#valor-vale", "25,00");
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
    await mot.setInputFiles("#foto-vale", { name: "cupom.png", mimeType: "image/png", buffer: png });
    await mot.waitForSelector("#previa-vale:not([hidden])");
    await mot.click("#form-vale button[type=submit]");
    // o aviso de sucesso do pedido ainda pode estar na tela: espera o vale chegar na planilha (até 10 s)
    for (let i = 0; i < 100 && p.linhas("vales").length === 0; i++) await mot.waitForTimeout(100);
    await mot.waitForSelector("#aviso .sucesso");
    conferir("planilha: a foto do vale vai pro Drive e a planilha guarda o endereço", p.fotos.length === 1 && p.linhas("vales")[0].foto.startsWith("https://drive.google.com/thumbnail")
      && (await mot.getAttribute(".vales li .miniatura", "src")).startsWith("https://drive.google.com/thumbnail"));

    // pedido feito sem rede chega depois: sem sinal na rua, o pedido fica guardado no aparelho e sobe quando a internet volta
    await mot.context().setOffline(true);
    await mot.waitForSelector("#form-pedido");
    await mot.selectOption("#cliente", "1");
    await mot.fill("#c-crystal", "2");
    await mot.dispatchEvent("#c-crystal", "input");
    await mot.click("#form-pedido button[type=submit]");
    await mot.waitForSelector("#guardados");
    conferir("planilha: pedido feito sem rede fica guardado no aparelho, com frase inteira", (await txt(mot, "#aviso")).includes("Sem sinal: o pedido de Ailton ficou guardado neste aparelho")
      && (await txt(mot, "#guardados")).includes("Ailton: 2 Crystal") && p.linhas("pedidos").length === 1);
    conferir("planilha: o cartão do pedido guardado cabe em 327px", await mot.evaluate(() => document.documentElement.scrollWidth <= 327));
    await mot.context().setOffline(false);
    for (let i = 0; i < 150 && p.linhas("pedidos").length < 2; i++) await mot.waitForTimeout(100);
    await mot.waitForSelector("#aviso .sucesso");
    conferir("planilha: pedido feito sem rede chega depois", p.linhas("pedidos").length === 2 && p.linhas("pedidos")[1].total_centavos === "1520"
      && (await txt(mot, "#aviso")).includes("O sinal voltou") && !(await mot.$("#guardados")));
    // o lançado errado: o motorista cancela antes da conferência, e a planilha apaga a linha
    await mot.locator(".pedidos li", { hasText: "R$ 15,20" }).locator(".cancelar summary").click();
    await mot.locator(".pedidos li", { hasText: "R$ 15,20" }).locator(".cancelar-pedido").click();
    // o aviso de "o sinal voltou" ainda está na tela: espera o do cancelamento
    await mot.waitForFunction(() => document.querySelector("#aviso").textContent.includes("foi cancelado"));
    conferir("planilha: o motorista cancela o pedido lançado errado", p.linhas("pedidos").length === 1 && (await txt(mot, "#aviso")).includes("foi cancelado"));
    conferir("planilha: sem rolagem lateral a 327px", await mot.evaluate(() => document.documentElement.scrollWidth <= 327));
    conferir("planilha: nenhum erro de JavaScript nos dois celulares", !dono.erros.length && !mot.erros.length);
    if (dono.erros.length || mot.erros.length) console.log(dono.erros, mot.erros);
  } finally {
    srvA.close(); srvP.close();
    fs.rmSync(pasta, { recursive: true, force: true });
  }
};
