"use strict";
// O caminho do dono até o desempenho, no Chromium a 327px: chega pelo topo da tela dele (Quem cobrar), compara as 7
// rotas ordenadas pelo resultado, lê o aviso da rota que destoa, abre o detalhe de uma rota com um toque, passa pra aba
// Clientes, vê quem parou de comprar e abre a conta do cliente. Chamado pelo test/e2e.js, no app e na demonstração.
module.exports = async function desempenho(pagina, base, conferir, rotulo) {
  const txt = async (sel) => (await pagina.textContent(sel)).replace(/\s+/g, " ").trim();
  const reaisDe = (t) => Math.round(parseFloat(t.replace(/[^\d,]/g, "").replace(",", ".")) * 100) * (/−/.test(t) ? -1 : 1);
  await pagina.goto("about:blank");
  await pagina.goto(base + "/#/pendencias");
  await pagina.waitForSelector(".pendencias li");
  const topo = await pagina.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect();
    return { des: r("#ir-desempenho"), lista: r(".pendencias li"), h: innerHeight };
  });
  conferir(`${rotulo}: o atalho Desempenho fica no topo do dono, sem tirar a 1ª pendência da tela`,
    topo.des.bottom < topo.lista.top && topo.des.height >= 48 && topo.lista.bottom <= topo.h);
  await pagina.locator("#ir-desempenho").click();
  await pagina.waitForSelector("#rota-1");
  // as 7 rotas, ordenadas pelo resultado, cada uma com o resultado e os números-chave na linha
  const rotas = await pagina.evaluate(() => [...document.querySelectorAll(".ranking > li")].map((li) => ({
    id: li.id, valor: li.querySelector(".valor").textContent.trim(), chaves: li.querySelector(".chaves").textContent,
    alto: li.querySelector("summary").getBoundingClientRect().height })));
  const valores = rotas.map((r) => reaisDe(r.valor));
  const aviso = await txt("#avisos-rotas");
  conferir("dono compara o desempenho das 7 rotas", (await txt("h1")) === "Desempenho" && rotas.length === 7
    && valores.every((v, i) => i === 0 || valores[i - 1] >= v) && rotas.every((r) => /águas\/dia · ticket R\$\s.* · fiado [\d,]+% · vales [\d,]+%/.test(r.chaves))
    && /Rota 5 — Zona Rural: [\d,]+% do faturamento em despesas da rota, a média das rotas é [\d,]+%\./.test(aviso));
  conferir(`${rotulo}: cada rota numa linha compacta a 327px (nome, resultado e 4 números em até 4 linhas de texto)`, rotas.every((r) => r.alto <= 136));
  await pagina.locator("#rota-3 summary").click();
  const det = await pagina.evaluate(() => [...document.querySelectorAll("#rota-3 dt")].map((d) => d.textContent));
  conferir(`${rotulo}: o toque na rota abre o detalhe com todos os indicadores`, det.length === 14 && det.includes("Cheias que faltaram na volta") && det.includes("Diferença do caixa")
    && (await pagina.isVisible("#rota-3 dl")));
  conferir(`${rotulo}: desempenho das rotas sem rolagem lateral a 327px`, await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
  // o período: hoje mostra menos vendas que os 30 dias
  const total30 = reaisDe(await txt("#faixa-desempenho p:nth-child(2)"));
  await pagina.locator('label[for="f-per-dia"]').click();
  await pagina.waitForFunction(() => /hoje/.test(document.querySelector(".cab-tela .apoio").textContent));
  conferir(`${rotulo}: o período "Hoje" mostra só as vendas do dia`, reaisDe(await txt("#faixa-desempenho p:nth-child(2)")) < total30
    && (await pagina.evaluate(() => document.activeElement.id)) === "f-per-dia");
  await pagina.locator('label[for="f-per-mes"]').click();
  await pagina.waitForFunction(() => /30 dias/.test(document.querySelector(".cab-tela .apoio").textContent));
  // a aba Clientes: os avisos em frase no topo e o ranking; o toque abre a conta
  await pagina.locator("#aba-clientes").click();
  await pagina.waitForSelector("#avisos-clientes");
  const avisos = await txt("#avisos-clientes");
  const primeiro = await pagina.evaluate(() => document.querySelector("#avisos-clientes li").getBoundingClientRect().bottom <= innerHeight);
  conferir("dono vê os clientes que pararam de comprar", /Mercado Bom Preço: sem pedido há \d+ dias, comprava toda semana\./.test(avisos)
    && primeiro && (await pagina.locator(".ranking.clientes > li").count()) === 20);
  // Teste (dono, 327px): a faixa dizia "1 pararam de comprar"; a frase concorda com o número
  conferir(`${rotulo}: a faixa dos clientes diz "1 parou de comprar" no singular`, /· 1 parou de comprar$/.test(await txt("#faixa-clientes p:nth-child(2)")));
  conferir(`${rotulo}: desempenho dos clientes sem rolagem lateral a 327px`, await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
  await pagina.locator("#avisos-clientes a", { hasText: "Mercado Bom Preço" }).click();
  await pagina.waitForSelector("#saldo-crystal");
  conferir(`${rotulo}: tocar no cliente do aviso abre a conta dele`, (await txt("h1")) === "Mercado Bom Preço");
  // o financeiro também chega pelo topo da tela dele
  await pagina.goto(base + "/#/financeiro");
  await pagina.waitForSelector(".rotas li");
  await pagina.locator("#ir-desempenho").click();
  await pagina.waitForSelector("#rota-1");
  conferir(`${rotulo}: financeiro abre o desempenho pelo topo da tela dele`, (await pagina.evaluate(() => location.hash)) === "#/financeiro/desempenho");
};
