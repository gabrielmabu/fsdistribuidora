"use strict";
// O caminho de quem usa, no Chromium, a 327px: o motorista lança um pedido com vazios e pagamento parcial, a conta
// de garrafões do cliente muda; o conferente lança a carga e confere a volta; e a demonstração estática (Pages) faz
// a tarefa 1 sem servidor. Termina com "tudo certo".
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const express = require("express");
const { chromium } = require("playwright");
const { criarApp } = require("../server.js");
const despesas = require("./e2e-despesas.js");
const resultado = require("./e2e-resultado.js");
const desempenho = require("./e2e-desempenho.js");
const acesso = require("./e2e-acesso.js");
const planilha = require("./e2e-planilha.js");

let falhas = 0;
function conferir(nome, ok) {
  console.log(`${ok ? "ok" : "FALHOU"} — ${nome}`);
  if (!ok) falhas++;
}
// um PNG de verdade (40×60, um "cupom" cinza) pra anexar como foto do comprovante
function pngDeComprovante() {
  const zlib = require("node:zlib");
  const tabela = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let x = -1; for (const v of b) x = tabela[(x ^ v) & 255] ^ (x >>> 8); return (x ^ -1) >>> 0; };
  const pedaco = (tipo, dados) => {
    const tam = Buffer.alloc(4); tam.writeUInt32BE(dados.length);
    const td = Buffer.concat([Buffer.from(tipo), dados]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([tam, td, c]);
  };
  const w = 40, h = 60, cab = Buffer.alloc(13);
  cab.writeUInt32BE(w, 0); cab.writeUInt32BE(h, 4); cab[8] = 8; cab[9] = 0;
  const bruto = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) bruto[y * (w + 1) + 1 + x] = y % 6 === 3 && x > 4 && x < 34 ? 80 : 245;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pedaco("IHDR", cab), pedaco("IDAT", zlib.deflateSync(bruto)), pedaco("IEND", Buffer.alloc(0))]);
}

// o topo mostra o símbolo (carregado de verdade) e o nome; a tela inicial, a logo grande e a frase do que é o app
async function conferirMarca(pagina, base, rotulo) {
  await pagina.goto(base + "/#/");
  await pagina.waitForSelector(".capa img");
  const m = await pagina.evaluate(async () => {
    const imgs = [...document.querySelectorAll(".marca img, .capa img")];
    await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
    const icone = document.querySelector(".marca img"), logo = document.querySelector(".capa img");
    const fav = document.querySelector('link[rel="icon"][type="image/svg+xml"]');
    return {
      nome: document.querySelector(".marca").textContent.trim(), icone: icone && icone.naturalWidth > 0, logo: logo && logo.naturalWidth > 0,
      logoAlt: logo && logo.alt, titulo: document.title, fav: fav && (await fetch(fav.href)).ok, frase: document.querySelector("#o-que-e").textContent,
      corpo: document.body.textContent, rola: document.documentElement.scrollWidth > 327,
    };
  });
  conferir(`${rotulo}: topo mostra a logo e o nome F.S. Distribuidora`, m.icone && m.nome === "F.S. Distribuidora");
  conferir(`${rotulo}: tela inicial com a logo grande e a frase do que é e pra quem é`, m.logo && m.logoAlt === "F.S. Distribuidora" && /7 rotas/.test(m.frase) && /motorista/.test(m.frase));
  conferir(`${rotulo}: título e ícone da aba com F.S. Distribuidora`, m.titulo.startsWith("F.S. Distribuidora") && m.fav);
  conferir(`${rotulo}: "Vai e Volta" não aparece mais na tela`, !m.corpo.includes("Vai e Volta") && !m.titulo.includes("Vai e Volta"));
  conferir(`${rotulo}: início sem rolagem lateral a 327px`, !m.rola);
  // motorista com pressa, no meio do pedido, toca duas vezes na marca do topo: volta ao início com a logo
  await pagina.goto(base + "/#/motorista/1");
  await pagina.waitForSelector("#cliente");
  await pagina.locator(".marca").dblclick();
  await pagina.waitForSelector(".capa img");
  conferir(`${rotulo}: toque na marca do topo volta à tela inicial`, (await pagina.locator(".papel").count()) === 4 && (await pagina.evaluate(() => location.hash)) === "#/");
}

// o motorista lança um vale de combustível de R$ 50,00 com foto na Rota 1 e devolve o que a tela mostrou
// os ícones do conjunto (public/icones.svg) nos papéis da tela inicial: o <use> resolve de verdade — o sprite chega
// pelo caminho relativo, o símbolo existe nele, o desenho tem caixa > 0 — e é decorativo (aria-hidden)
async function conferirIcones(pagina, base, rotulo) {
  await pagina.goto(base + "/#/");
  await pagina.waitForSelector(".papel .ic");
  const r = await pagina.evaluate(async () => {
    const usos = [...document.querySelectorAll(".papel svg.ic")];
    const href = usos[0] && usos[0].querySelector("use").getAttribute("href");
    const resp = await fetch(new URL(href.split("#")[0], location.href));
    const sprite = new DOMParser().parseFromString(await resp.text(), "image/svg+xml");
    // o navegador busca o sprite à parte: espera o desenho do <use> ganhar tamanho
    for (let i = 0; i < 40 && !usos.every((s) => s.querySelector("use").getBBox().width > 0); i++) await new Promise((ok) => setTimeout(ok, 50));
    return {
      papeis: document.querySelectorAll(".papel").length, relativo: !/^(\/|https?:)/.test(href), ok: resp.ok,
      ids: usos.map((s) => s.querySelector("use").getAttribute("href").split("#")[1]),
      existem: usos.every((s) => sprite.getElementById(s.querySelector("use").getAttribute("href").split("#")[1])),
      desenhados: usos.every((s) => { const b = s.getBoundingClientRect(), d = s.querySelector("use").getBBox(); return b.width > 0 && b.height > 0 && d.width > 0 && d.height > 0; }),
      decorativos: usos.every((s) => s.getAttribute("aria-hidden") === "true"),
    };
  });
  conferir(`${rotulo}: ícones do ramo aparecem nos papéis da tela inicial`, r.papeis === 4 && r.ids.length === 4 && new Set(r.ids).size === 4
    && r.relativo && r.ok && r.existem && r.desenhados && r.decorativos);
  // e as rotas do conferente: um caminhão em cada cartão, o selo da etapa com o ícone dela
  await pagina.goto(base + "/#/conferente");
  await pagina.waitForSelector(".rotas li");
  const rotas = await pagina.evaluate(() => [...document.querySelectorAll(".rotas li")].every((li) =>
    li.querySelector('.ic-bola use[href$="#ic-caminhao"]') && li.querySelector(".selo svg.ic")));
  conferir(`${rotulo}: cada rota do conferente mostra o caminhão e o ícone da etapa`, rotas);
}

// a ilustração do ramo (public/ramo.svg): o caminhão com os garrafões nas boas-vindas, na lista vazia e no caixa
// fechado — carregada de verdade pelo caminhão relativo, decorativa (alt vazio e aria-hidden), sem imagem embutida
async function conferirRamo(pagina, base, rotulo) {
  const ver = (sel) => pagina.evaluate(async (s) => {
    const img = document.querySelector(s);
    if (!img) return { existe: false };
    await img.decode().catch(() => {});
    const txt = await (await fetch(img.src)).text();
    return { existe: true, carregou: img.naturalWidth > 0, relativo: !/^(\/|https?:)/.test(img.getAttribute("src")), alt: img.getAttribute("alt"),
      oculto: img.getAttribute("aria-hidden") === "true", limpo: !/<image|data:/i.test(txt), largura: img.getBoundingClientRect().width };
  }, sel);
  const ok = (r) => r.existe && r.carregou && r.relativo && r.alt === "" && r.oculto && r.limpo && r.largura > 100;
  await pagina.goto(base + "/#/");
  await pagina.waitForSelector(".capa .ramo");
  const inicio = await ver(".capa .ramo");
  conferir(`${rotulo}: a tela inicial mostra a ilustração do ramo`, ok(inicio) && (await pagina.evaluate(() => document.querySelector(".capa img").alt)) === "F.S. Distribuidora");
  await pagina.goto(base + "/#/motorista/3");
  await pagina.waitForSelector("#t-pedidos");
  conferir(`${rotulo}: lista de pedidos vazia mostra a ilustração e a frase`, ok(await ver(".vazio-ramo .ramo")) && (await pagina.textContent(".vazio-ramo")).includes("Nenhum pedido lançado ainda hoje"));
  await pagina.goto(base + "/#/financeiro/7");
  await pagina.waitForSelector("#t-fechado");
  conferir(`${rotulo}: caixa fechado mostra a ilustração do ramo`, ok(await ver("#t-fechado ~ .ramo, .cartao .ramo")));
  // as listas com valor: o ícone da situação na frente, o valor alinhado à direita (todas as linhas na mesma borda)
  await pagina.goto(base + "/#/motorista/1");
  await pagina.waitForSelector(".pedidos li .valor");
  const lista = await pagina.evaluate(() => [...document.querySelectorAll(".pedidos:not(.mais-pedidos *) > li > a")].map((a) => {
    const v = a.querySelector(".valor").getBoundingClientRect(), n = a.querySelector(".nome").getBoundingClientRect(), caixa = a.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(a).paddingRight);
    return { direita: Math.round(v.right), borda: Math.round(caixa.right - pad), aDireitaDoNome: v.left >= n.right - 1, mesmaLinha: Math.abs(v.top - n.top) < 12,
      icone: (a.querySelector(".ic-bola use") || { getAttribute: () => "" }).getAttribute("href"), texto: a.querySelector(".valor").textContent };
  }));
  const sit = ["#ic-certo", "#ic-relogio", "#ic-alerta", "#ic-pix"];
  conferir(`${rotulo}: lista de pedidos com o valor alinhado à direita e o ícone da situação na frente`, lista.length >= 5
    && lista.every((l) => Math.abs(l.direita - l.borda) <= 1 && l.direita === lista[0].direita && l.aDireitaDoNome && l.mesmaLinha && /R\$/.test(l.texto)
      && sit.some((s) => l.icone.endsWith(s))) && new Set(lista.map((l) => l.icone)).size >= 2);
  // o cabeçalho comum: toda tela de trabalho tem o título e o caminhão do ramo pequeno ao lado, decorativo
  const cab = [];
  for (const [hash, sel] of [["#/conferente", ".rotas li"], ["#/motorista/1", "#t-pedidos"], ["#/cliente/1", ".extrato"], ["#/conferente/1", ".cab-tela"],
    ["#/financeiro", ".rotas li"], ["#/financeiro/1", ".resumo"], ["#/pendencias", "#t-pend"]]) {
    await pagina.goto(base + "/" + hash);
    await pagina.waitForSelector(sel);
    const r = await ver(".cab-tela .ramo");
    cab.push(r.existe && r.carregou && r.alt === "" && r.oculto && r.largura >= 64 && (await pagina.locator(".cab-tela h1").count()) === 1);
  }
  conferir(`${rotulo}: cada tela de trabalho tem o cabeçalho com a ilustração do ramo`, cab.length === 7 && cab.every(Boolean));
}

// Teste (motorista com pressa, a 327px): o dedo cai em cima do ícone, não no texto. Tocar no ícone do Pix escolhe o
// pix, no do Almoço escolhe o almoço; e o leitor de tela ouve o botão só pelo texto ("Lançar pedido"), sem ícone no nome
async function toqueNoIcone(pagina, base) {
  await pagina.goto(base + "/#/motorista/2");
  await pagina.waitForSelector("#form-pedido");
  await pagina.locator('#form-pedido label:has(input[value="pix"]) svg.ic').click();
  await pagina.click("#abrir-vale");
  await pagina.locator('#form-vale label:has(input[value="almoco"]) svg.ic').click();
  const r = await pagina.evaluate(() => ({ pix: document.querySelector('#form-pedido input[value="pix"]').checked,
    almoco: document.querySelector('#form-vale input[value="almoco"]').checked }));
  const nomes = await Promise.all(["Lançar pedido", "Lançar vale"].map((n) => pagina.getByRole("button", { name: n, exact: true }).count()));
  conferir("tocar no ícone escolhe a opção (pix, almoço) e o botão com ícone se chama só pelo texto", r.pix && r.almoco && nomes.every((n) => n === 1));
}

async function lancarVale(pagina, base) {
  await pagina.goto(base + "/#/motorista/1");
  await pagina.waitForSelector("#abrir-vale");
  await pagina.click("#abrir-vale"); // o vale é a ação secundária: abre com um toque
  const vista = { antes: await pagina.textContent("#r-entregar"), valesAntes: await pagina.locator(".vales li").count() };
  await pagina.check("input[name=tipo_vale][value=combustivel]");
  await pagina.fill("#valor-vale", "50,00");
  await pagina.click("#form-vale button[type=submit]");
  vista.semFoto = await pagina.textContent("#erro-vale");
  await pagina.setInputFiles("#foto-vale", { name: "cupom.png", mimeType: "image/png", buffer: pngDeComprovante() });
  await pagina.waitForSelector("#previa-vale:not([hidden])");
  vista.previa = await pagina.$eval("#previa-vale", (i) => i.src.startsWith("data:image/jpeg"));
  await pagina.fill("#obs-vale", "Posto da saída");
  await pagina.click("#form-vale button[type=submit]");
  await pagina.waitForSelector("#aviso .sucesso");
  vista.aviso = await pagina.textContent("#aviso");
  vista.depois = await pagina.textContent("#r-entregar");
  vista.valesDepois = await pagina.locator(".vales li").count();
  vista.primeiro = (await pagina.textContent(".vales li")).replace(/\s+/g, " ");
  vista.miniatura = await pagina.$eval(".vales li .miniatura", (i) => i.complete && i.naturalWidth > 0 && i.src.startsWith("data:image/jpeg"));
  await pagina.click(".vales li summary");
  vista.fotoGrande = await pagina.isVisible(".vales li .foto-grande");
  vista.semRolagem = await pagina.evaluate(() => document.documentElement.scrollWidth <= 327);
  return vista;
}

// 5. o dono vê quem cobrar em todas as rotas, filtra, registra um recebimento e confirma um pix; o financeiro chega lá
async function cobranca(pagina, base) {
  const txt = async (sel) => (await pagina.textContent(sel)).replace(/\s+/g, " ");
  const reaisDe = (t) => Math.round(parseFloat(t.replace(/[^\d,]/g, "").replace(",", ".")) * 100);
  await pagina.goto(base + "/#/");
  await pagina.getByRole("link", { name: /Dono/ }).click();
  await pagina.waitForSelector(".pendencias li");
  const n = await pagina.locator(".pendencias li").count();
  const primeira = await txt(".pendencias li");
  conferir("dono vê quem cobrar", (await txt("h1")) === "Quem cobrar" && n >= 30 && new Set((await txt(".pendencias")).match(/Rota \d/g)).size === 6
    && reaisDe(await txt("#p-total")) > 0 && (await txt("#t-pend")).startsWith(`${n} pendências`));
  conferir("a pendência mais antiga vem primeiro, com desde quando", primeira.includes("Salão Bela Flor") && primeira.includes("Rota 4") && primeira.includes("(há 9 dias)") && primeira.includes("Deve R$ 40,00 de R$ 40,00"));
  conferir("cobrança sem rolagem lateral a 327px", await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
  // compacta (proposta Quem cobrar compacto + padrões comuns): a primeira pendência inteira sem rolar, com o botão de
  // receber de 48px na mesma linha, e 5 pendências cabem numa tela de 740px (abaixo do topo fixo)
  const tela = await pagina.evaluate(() => {
    const li = [...document.querySelectorAll(".pendencias li")].slice(0, 5).map((l) => l.getBoundingClientRect());
    const b = document.querySelector(".pendencias li .receber summary, .pendencias li .confirmar-pix").getBoundingClientRect();
    return { h: innerHeight, topo: document.querySelector(".topo").getBoundingClientRect().height, li, b };
  });
  conferir("quem cobrar mostra a primeira pendência sem rolar e 5 pendências numa tela", tela.li.length === 5 && tela.li[0].bottom <= tela.h
    && tela.li[4].bottom - tela.li[0].top <= tela.h - tela.topo && tela.b.height >= 48 && tela.b.bottom <= tela.li[0].bottom);
  await pagina.locator("label[for=f-tipo-fiado]").click();
  await pagina.waitForFunction(() => document.querySelector("#t-pend") && !/^3\d/.test(document.querySelector("#t-pend").textContent));
  conferir("filtro por tipo mostra só o fiado", (await pagina.locator(".pendencias .selo").allTextContents()).every((t) => t.startsWith("Fiado")));
  await pagina.locator("label[for=f-tipo-todos]").click();
  await pagina.selectOption("#f-rota", "2");
  await pagina.waitForFunction(() => document.querySelectorAll(".pendencias li").length === 2);
  const antes = reaisDe(await txt("#p-total"));
  const bar = pagina.locator(".pendencia", { hasText: "Bar do Tião" });
  conferir("filtro por rota e o pago depois no balcão", (await bar.textContent()).replace(/\s+/g, " ").includes("Deve R$ 58,00 de R$ 108,00"));
  await bar.locator("summary").click();
  await bar.locator("input[name=valor]").fill("80,00");
  await bar.locator("button[type=submit]").click();
  await pagina.waitForSelector(".pendencia .erro:not([hidden])");
  conferir("receber mais do que deve avisa com frase inteira", (await bar.locator(".erro").textContent()).includes("passou do que o cliente deve nesse pedido (R$ 58,00)"));
  await bar.locator("input[name=valor]").fill("20,00");
  await bar.locator("label", { hasText: "Pix" }).click();
  await bar.locator("button[type=submit]").click();
  await pagina.waitForSelector("#aviso .sucesso");
  conferir("dono registra o recebimento pela tela e o saldo baixa", (await txt("#aviso")).includes("Recebido R$ 20,00 de Bar do Tião. Ainda deve R$ 38,00")
    && (await txt(".pendencias")).includes("Deve R$ 38,00 de R$ 108,00") && reaisDe(await txt("#p-total")) === antes - 2000);
  await pagina.selectOption("#f-rota", "");
  await pagina.locator("label[for=f-tipo-pix]").click();
  await pagina.waitForFunction(() => document.querySelector(".confirmar-pix") && !document.querySelector(".form-receber"));
  const pix = await pagina.locator(".pendencias li").count(), pixTotal = reaisDe(await txt("#p-pix"));
  const quem = await pagina.locator(".confirmar-pix").first().getAttribute("data-cliente");
  const valorPix = reaisDe(await pagina.locator(".pendencias li .valor").first().textContent());
  await pagina.locator(".confirmar-pix").first().click();
  await pagina.waitForSelector("#aviso .sucesso");
  conferir("confirmar pix tira o pedido da lista", (await txt("#aviso")).includes(`Pix de ${quem} confirmado`) && (await pagina.locator(".pendencias li").count()) === pix - 1
    && reaisDe(await txt("#p-pix")) === pixTotal - valorPix);
  // o pix que não caiu na conta: volta a ser cobrado como fiado (o caixa da rota não muda)
  const naoCaiu = pagina.locator(".pendencia", { has: pagina.locator(".nao-caiu") }).first();
  const quemNao = await naoCaiu.locator(".pix-nao-caiu").getAttribute("data-cliente");
  await naoCaiu.locator(".nao-caiu summary").click();
  conferir("o pix que não caiu explica antes do toque e cabe em 327px", (await naoCaiu.locator(".nao-caiu p").textContent()).includes("O caixa da rota não muda")
    && await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
  await naoCaiu.locator(".pix-nao-caiu").click();
  await pagina.waitForFunction(() => document.querySelector("#aviso").textContent.includes("não caiu"));
  conferir("o pix que não caiu volta a ser cobrado", (await txt("#aviso")).includes(`O pix de ${quemNao} não caiu: o pedido voltou a ser cobrado como fiado`)
    && (await pagina.locator(".pendencias li").count()) === pix - 2);
  // o preço da tabela: o dono muda e vale dali pra frente
  await pagina.goto(base + "/#/clientes");
  await pagina.waitForSelector(".clientes-lista");
  await pagina.locator(".tabela-preco summary").click();
  const crystalAntes = await pagina.inputValue("#t-crystal");
  await pagina.fill("#t-crystal", "0");
  await pagina.click("#form-tabela button[type=submit]");
  await pagina.waitForSelector("#form-tabela .erro:not([hidden])");
  conferir("preço da tabela zerado avisa com frase inteira", (await txt("#form-tabela .erro")).includes("Informe o preço do"));
  await pagina.fill("#t-crystal", "13,50");
  await pagina.click("#form-tabela button[type=submit]");
  await pagina.waitForSelector("#aviso .sucesso");
  conferir("o dono muda o preço da tabela", (await txt("#conteudo")).includes("Tabela: Crystal R$ 13,50")
    && await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
  await pagina.locator(".tabela-preco summary").click();
  await pagina.fill("#t-crystal", crystalAntes);
  await pagina.click("#form-tabela button[type=submit]");
  await pagina.waitForFunction((v) => document.querySelector("#conteudo").textContent.replace(/\s+/g, " ").includes("Tabela: Crystal R$ " + v), crystalAntes);
  await pagina.goto(base + "/#/financeiro");
  await pagina.getByRole("link", { name: "Pendências a receber de todas as rotas" }).click();
  await pagina.waitForSelector("#t-pend");
  conferir("financeiro também abre as pendências de todas as rotas", (await txt("h1")) === "Quem cobrar" && (await txt("#topo-sub")).includes("financeiro"));
  await pagina.locator("label[for=f-tipo-todos]").click();
}

const ouvir = (app) => new Promise((ok) => { const s = app.listen(0, () => ok(s)); });

// a troca de água avariada no cliente (pedido do dono): o motorista lança no pedido, sem cobrar e sem mexer nos
// garrafões do cliente; na volta, o confronto separa as trocadas nos clientes das achadas na carga
async function trocaDeAvariada(pagina, base) {
  await pagina.goto(base + "/#/motorista/2");
  await pagina.waitForSelector("#form-pedido");
  await pagina.selectOption("#cliente", { label: "Bar do Tião" });
  await pagina.click("#troca summary");
  await pagina.click('button[aria-label="Aumentar Crystal verde"]');
  await pagina.click("#form-pedido button[type=submit]");
  await pagina.waitForSelector("#aviso .sucesso");
  const aviso = (await pagina.textContent("#aviso")).replace(/\s+/g, " ");
  conferir("motorista lança troca de água verde no pedido", aviso.includes("Troca de avariada: 1 Crystal verde, sem cobrar")
    && aviso.includes("3 Crystal e 1 Iaiá") && (await pagina.textContent(".pedidos")).includes("Trocou avariada: 1 Crystal verde")
    && (await pagina.textContent(".resumo")).includes("379 Crystal"));
  conferir("troca no pedido sem rolagem lateral a 327px", await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
  await pagina.goto(base + "/#/conferente/2");
  await pagina.waitForSelector("#form-volta");
  conferir("conferente vê as avariadas trocadas nos clientes antes de contar", (await pagina.textContent(".resumo")).replace(/\s+/g, " ").includes("Avariadas trocadas nos clientes (voltam no caminhão)1 Crystal · 0 Iaiá"));
  // no caminhão: 378 boas, a verde da troca e uma baixa que o conferente achou na própria carga
  for (const [sel, n] of [["#c-cheias_crystal", 378], ["#c-verde_crystal", 1], ["#c-baixa_crystal", 1], ["#c-cheias_iaia", 320]]) {
    await pagina.click(sel); await pagina.keyboard.type(String(n));
  }
  await pagina.click("#form-volta button[type=submit]");
  await pagina.waitForSelector("#t-conf");
  const conf = (await pagina.textContent(".confronto")).replace(/\s+/g, " ");
  conferir("confronto separa as avariadas trocadas nos clientes das achadas na carga", (await pagina.textContent("#t-conf")).includes("A volta bate")
    && conf.includes("Avariadas trocadas nos clientes (lançadas nos pedidos)1") && conf.includes("Avariadas achadas na carga (contadas − trocadas)1"));
  conferir("confronto com as avariadas sem rolagem lateral a 327px", await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
}

async function tarefaPedido(pagina, base, rotulo) {
  await pagina.goto(base + "/#/motorista");
  await pagina.waitForSelector(".rotas li");
  conferir(`${rotulo}: motorista vê as 7 rotas`, (await pagina.locator(".rotas li").count()) === 7);
  await pagina.getByRole("link", { name: /Rota 1 — Centro/ }).click();
  await pagina.waitForSelector("#form-pedido");
  await pagina.selectOption("#cliente", { label: "Dona Lourdes" });
  await pagina.click('button[aria-label="Aumentar Crystal 20L"]');
  await pagina.click('button[aria-label="Aumentar Crystal 20L"]');
  // o vazio repete a entrega (2 cheias, 2 vazios); a Dona Lourdes só devolveu 1: o motorista diminui
  conferir(`${rotulo}: os vazios repetem as cheias entregues`, (await pagina.inputValue("#c-vazios_crystal")) === "2" && (await pagina.inputValue("#c-vazios_iaia")) === "0");
  await pagina.click('button[aria-label="Diminuir Vazios Crystal"]');
  await pagina.click('button[aria-label="Aumentar Iaiá 20L"]');
  await pagina.click('button[aria-label="Diminuir Iaiá 20L"]');
  conferir(`${rotulo}: o vazio mudado à mão não volta a seguir as cheias`, (await pagina.inputValue("#c-vazios_crystal")) === "1" && (await pagina.inputValue("#c-vazios_iaia")) === "0");
  conferir(`${rotulo}: total do pedido aparece em reais`, (await pagina.textContent("#total")).includes("28,00"));
  await pagina.check('input[name=tipo][value=parcial]');
  conferir(`${rotulo}: pagamento parcial pede o valor pago`, await pagina.isVisible("#valor"));
  await pagina.fill("#valor", "10,00");
  await pagina.click("#form-pedido button[type=submit]");
  await pagina.waitForSelector("#aviso .sucesso");
  const aviso = await pagina.textContent("#aviso");
  conferir(`${rotulo}: pedido lançado mostra os garrafões em comodato do cliente`, /3 Crystal/.test(aviso) && /0 Iaiá/.test(aviso));
  conferir(`${rotulo}: dezenas de pedidos com os recentes à vista e o resto a um toque`, (await pagina.textContent("#t-pedidos")).includes("(45)")
    && (await pagina.locator(".pedidos").first().locator("li").count()) === 8 && (await pagina.textContent(".mais-pedidos summary")).includes("Ver os outros 37 pedidos"));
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
    await acesso(pagina, base, conferir, "servidor");
    await pagina.goto(base + "/");
    conferir("início mostra os papéis motorista, conferente, financeiro e dono", (await pagina.locator(".papel").count()) === 4
      && (await pagina.textContent(".papeis")).includes("Financeiro") && (await pagina.textContent(".papeis")).includes("Dono"));
    await conferirMarca(pagina, base, "servidor");
    await conferirIcones(pagina, base, "servidor");
    await conferirRamo(pagina, base, "servidor");
    await toqueNoIcone(pagina, base);
    await tarefaPedido(pagina, base, "servidor");

    // vale do motorista: sem foto não entra; com foto abate do dinheiro a entregar (R$ 2.447,00 − R$ 50,00)
    const vale = await lancarVale(pagina, base);
    conferir("vale sem foto avisa que falta o comprovante", vale.semFoto.includes("Anexe a foto do comprovante"));
    conferir("foto do comprovante é reduzida pra JPEG antes de enviar", vale.previa);
    conferir("motorista lança vale com foto", vale.valesDepois === vale.valesAntes + 1 && vale.primeiro.includes("Combustível · R$ 50,00") && vale.miniatura);
    conferir("vale abate do dinheiro a entregar", vale.antes.includes("2.447,00") && vale.depois.includes("2.397,00") && vale.aviso.replace(/\s/g, " ").includes("R$ 2.397,00"));
    conferir("toque na miniatura abre a foto do comprovante", vale.fotoGrande);
    conferir("vales sem rolagem lateral a 327px", vale.semRolagem);

    // pedido sem cliente: frase na tela
    await pagina.goto(base + "/#/motorista/1");
    await pagina.waitForSelector("#form-pedido");
    await pagina.click("#form-pedido button[type=submit]");
    conferir("pedido sem cliente avisa com frase inteira", (await pagina.textContent("#erro-pedido")).includes("Escolha o cliente"));

    // cliente novo já vem escolhido no pedido
    await pagina.getByRole("link", { name: "Cliente novo nesta rota" }).click();
    await pagina.fill("#nome", "Quitanda da Rosa");
    await pagina.fill("#telefone", "(81) 98888-1234");
    await pagina.fill("#preco-crystal", "13,00");
    await pagina.click('button[aria-label="Aumentar Crystal"]');
    conferir("cliente novo do motorista sem rolagem lateral a 327px", await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
    await pagina.click("#form-cliente button[type=submit]");
    await pagina.waitForSelector("#form-pedido");
    conferir("cliente novo cadastrado já vem escolhido no pedido", (await pagina.$eval("#cliente", (s) => s.selectedOptions[0].textContent)) === "Quitanda da Rosa");
    await pagina.fill("#c-crystal", "2");
    await pagina.dispatchEvent("#c-crystal", "input");
    conferir("o motorista cadastra o cliente já com o preço combinado", (await pagina.textContent("#preco-cliente")).replace(/\s+/g, " ").includes("Crystal R$ 13,00")
      && (await pagina.textContent("#total")).includes("26,00"));

    // 2. conferente: carga da manhã numa rota sem carga, depois a volta
    await pagina.goto(base + "/#/conferente");
    await pagina.waitForSelector(".rotas li");
    conferir("conferente vê a etapa de cada rota", (await pagina.textContent(".rotas")).includes("Sem carga lançada"));
    // padrões comuns, passo 2: a faixa com as etapas no topo, antes da lista, e UMA ação em cada rota, à direita
    const pc = await pagina.evaluate(() => {
      const f = document.querySelector("#faixa-rotas"), l = document.querySelector(".rotas");
      const li = [...document.querySelectorAll(".rotas li")];
      return { faixa: f ? f.textContent.replace(/\s+/g, " ") : "", antes: !!(f && f.getBoundingClientRect().bottom <= l.getBoundingClientRect().top),
        acoes: li.map((x) => x.querySelectorAll(".acao").length), direita: li.every((x) => { const a = x.querySelector(".acao"), n = x.querySelector(".nome");
          return a && a.getBoundingClientRect().left > n.getBoundingClientRect().left + 100; }), textos: li.map((x) => x.querySelector(".acao").textContent) };
    });
    conferir("rotas do conferente mostram o resumo no topo e uma ação em cada rota", pc.antes && /Na rua agora \d de 7/.test(pc.faixa) && pc.faixa.includes("sem carga")
      && pc.acoes.length === 7 && pc.acoes.every((n) => n === 1) && pc.direita && pc.textos.includes("Lançar carga") && pc.textos.includes("Conferir"));
    await pagina.getByRole("link", { name: /Rota 3/ }).click();
    await pagina.waitForSelector("#form-carga");
    // a carga real (~700 por caminhão) se digita direto: o toque no campo seleciona o 0 e o número o substitui
    const digitar = async (sel, n) => { await pagina.click(sel); await pagina.keyboard.type(String(n)); };
    await digitar("#c-crystal", 1600);
    await pagina.click("#form-carga button[type=submit]");
    await pagina.waitForSelector("#erro-carga:not([hidden])");
    conferir("carga acima do que cabe no caminhão avisa com frase inteira", (await pagina.textContent("#erro-carga")).includes("passou de 1.500"));
    await digitar("#c-crystal", 400);
    await digitar("#c-iaia", 300);
    conferir("conferente digita 700 cheias na carga da manhã e vê o total", (await pagina.inputValue("#c-crystal")) === "400" && (await pagina.textContent("#total-carga")) === "700 águas");
    await pagina.click('button[aria-label="Diminuir Crystal 20L"]');
    await pagina.click('button[aria-label="Aumentar Crystal 20L"]');
    conferir("o − e o + ajustam o número digitado", (await pagina.inputValue("#c-crystal")) === "400");
    await pagina.click("#form-carga button[type=submit]");
    await pagina.waitForSelector("#form-volta");
    conferir("carga da manhã registrada por placa", (await pagina.textContent(".resumo")).includes("400 Crystal · 300 Iaiá"));
    // a volta sem venda nenhuma: o conferente digita 700 cheias (398 boas + 1 verde de Crystal e 300 Iaiá: falta uma)
    await digitar("#c-cheias_crystal", 398);
    await digitar("#c-verde_crystal", 1);
    await digitar("#c-cheias_iaia", 300);
    conferir("conferente digita 700 cheias na volta", (await pagina.textContent("#total-volta")) === "699 garrafões");
    await pagina.click("#form-volta button[type=submit]");
    await pagina.waitForSelector("#t-conf");
    conferir("conferência da volta aponta a diferença com as vendas", (await pagina.textContent("#t-conf")).includes("não bate") && (await pagina.textContent(".confronto")).includes("Faltando 1"));
    // o confronto no padrão comum: o resultado na faixa do topo, antes da tabela; a linha que não bate é a primeira,
    // com esperado, contado e a diferença em palavra lado a lado
    const topoConf = await pagina.evaluate(() => {
      const f = document.querySelector(".faixa.nao-bate"), t = document.querySelector(".lado-a-lado");
      const l1 = t && t.querySelector("tbody tr");
      return { faixa: f ? f.textContent.replace(/\s+/g, " ") : "", antes: !!(f && t && f.getBoundingClientRect().bottom <= t.getBoundingClientRect().top),
        primeira: l1 ? [...l1.children].map((c) => c.textContent.trim()) : [], deOnde: !!document.querySelector(".de-onde a[href='#/motorista/3']") };
    });
    conferir("confronto mostra o resultado no topo e a linha que não bate primeiro", topoConf.antes && topoConf.faixa.includes("1 linha não bate: faltando 1 Crystal cheia")
      && topoConf.primeira.join("|") === "Crystal cheias|400|399|Falta 1" && topoConf.deOnde);
    conferir("conferente digita 700 cheias", /Saiu cheia de manhã\s*400/.test(await pagina.textContent(".confronto")) && /Voltou cheia \(398 boas, 0 baixa, 1 verde\)\s*399/.test(await pagina.textContent(".confronto")));
    conferir("conferência mostra avariadas baixa e verde", (await pagina.textContent(".confronto")).includes("1 verde"));
    conferir("conferência sem rolagem lateral a 327px", await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
    await trocaDeAvariada(pagina, base);

    // 3. financeiro: as rotas do dia com quanto cada uma entrega; fecha o caixa da Rota 6 (volta conferida)
    await pagina.getByRole("link", { name: "F.S. Distribuidora" }).first().click();
    await pagina.getByRole("link", { name: /Financeiro/ }).click();
    await pagina.waitForSelector(".rotas li");
    const listaFin = (await pagina.textContent(".rotas")).replace(/\s+/g, " ");
    conferir("financeiro vê as 7 rotas com o que cada uma deve entregar", (await pagina.locator(".rotas li").count()) === 7 && listaFin.includes("a entregar R$"));
    conferir("rota já fechada mostra a diferença na lista", /Rota 7[^]*Caixa fechado Faltando R\$ 20,00/.test(listaFin));
    await pagina.goto(base + "/#/financeiro/1");
    await pagina.waitForSelector("#f-esperado");
    // decisão do dono: o financeiro fecha sem esperar a conferência; a tela só avisa
    conferir("rota ainda na rua já pode fechar o caixa, com o aviso da conferência", (await pagina.locator("#form-fechar").count()) === 1
      && (await pagina.textContent("#nota-fechar")).includes("ainda não foi conferida"));
    const porCli = await pagina.locator(".por-cliente li").count();
    conferir("o fechamento traz o resumo dos clientes com as águas, o valor e como pagou", porCli > 5
      && /\d+ Crystal[^]*·[^]*(Dinheiro|Pix|Fiado)/.test((await pagina.textContent(".por-cliente li")).replace(/\s+/g, " "))
      && (await pagina.textContent("#t-por-cliente")).includes(`(${porCli})`));
    conferir("resumo dos clientes sem rolagem lateral a 327px", await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
    await pagina.goto(base + "/#/financeiro");
    await pagina.getByRole("link", { name: /Rota 6/ }).click();
    await pagina.waitForSelector("#form-fechar");
    const esperadoTxt = (await pagina.textContent("#f-esperado")).replace(/\s/g, " ");
    const esperado = Math.round(parseFloat(esperadoTxt.replace(/[^\d,]/g, "").replace(",", ".")) * 100);
    await pagina.click("#form-fechar button[type=submit]");
    conferir("fechar sem o dinheiro contado avisa com frase inteira", (await pagina.textContent("#erro-fechar")).includes("Informe quanto dinheiro foi contado"));
    const contado = ((esperado - 1000) / 100).toFixed(2).replace(".", ",");
    await pagina.fill("#contado", contado);
    conferir("a diferença aparece enquanto o financeiro digita", (await pagina.textContent("#previa-dif")).replace(/\s/g, " ").includes("Faltando R$ 10,00"));
    await pagina.fill("#obs-fechar", "Conferir com o motorista amanhã");
    await pagina.click("#form-fechar button[type=submit]");
    await pagina.waitForSelector("#t-fechado");
    conferir("financeiro fecha o caixa da rota e vê a diferença", (await pagina.textContent("#aviso")).replace(/\s/g, " ").includes("Faltando R$ 10,00")
      && (await pagina.textContent("#f-diferenca")).replace(/\s/g, " ") === "Faltando R$ 10,00" && (await pagina.textContent("#t-fechado")).includes("Caixa fechado"));
    conferir("caixa fechado mostra o contado e a observação, sem o formulário", (await pagina.locator("#form-fechar").count()) === 0
      && (await pagina.textContent("main")).includes("Conferir com o motorista amanhã"));
    conferir("fechamento sem rolagem lateral a 327px", await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
    await pagina.goto(base + "/#/motorista/6");
    await pagina.waitForSelector("#caixa-fechado");
    conferir("rota fechada não aceita mais vale na tela do motorista", (await pagina.locator("#form-vale").count()) === 0 && (await pagina.locator("#form-pedido").count()) === 0);
    await cobranca(pagina, base);
    await despesas(pagina, base, conferir, "servidor");
    await resultado(pagina, base, conferir, "servidor");
    await desempenho(pagina, base, conferir, "servidor");
  } finally { srv.close(); }

  // 4. a demonstração estática (o que o dono abre no Pages), sem servidor de API
  const pasta = path.join(__dirname, "..", "demo-e2e");
  execFileSync(process.execPath, [path.join(__dirname, "..", "scripts", "demo.js")], { env: { ...process.env, DEMO_SAIDA: pasta } });
  const estatico = express(); estatico.use("/app", express.static(pasta));
  const srv2 = await ouvir(estatico);
  const pagina404 = require("node:fs").readFileSync(path.join(pasta, "404.html"), "utf8");
  conferir("demonstração: a página de endereço perdido diz F.S. Distribuidora", pagina404.includes("Abrindo a F.S. Distribuidora") && !pagina404.includes("Vai e Volta"));
  conferir("demonstração leva a logo, o ícone e o conjunto de ícones em SVG", ["logo.svg", "icone.svg", "icones.svg", "ramo.svg"].every((f) => require("node:fs").existsSync(path.join(pasta, f))));
  try {
    await acesso(pagina, `http://localhost:${srv2.address().port}/app`, conferir, "demonstração");
    await conferirMarca(pagina, `http://localhost:${srv2.address().port}/app`, "demonstração");
    await conferirIcones(pagina, `http://localhost:${srv2.address().port}/app`, "demonstração");
    await conferirRamo(pagina, `http://localhost:${srv2.address().port}/app`, "demonstração");
    await tarefaPedido(pagina, `http://localhost:${srv2.address().port}/app`, "demonstração");
    const valeDemo = await lancarVale(pagina, `http://localhost:${srv2.address().port}/app`);
    conferir("demonstração: vale com foto abate do dinheiro a entregar", valeDemo.valesDepois === 2 && valeDemo.depois.includes("2.397,00") && valeDemo.miniatura);
    await pagina.goto(`http://localhost:${srv2.address().port}/app/#/financeiro/7`);
    await pagina.waitForSelector("#t-fechado");
    conferir("demonstração: financeiro vê o caixa fechado da Rota 7 faltando R$ 20,00", (await pagina.textContent("#f-diferenca")).replace(/\s/g, " ") === "Faltando R$ 20,00");
    await pagina.goto(`http://localhost:${srv2.address().port}/app/#/pendencias`);
    await pagina.waitForSelector(".pendencias li");
    const nDemo = await pagina.locator(".pendencias li").count();
    await pagina.locator(".confirmar-pix").first().click();
    await pagina.waitForSelector("#aviso .sucesso");
    conferir("demonstração: dono vê quem cobrar e confirma um pix", nDemo >= 30 && (await pagina.textContent(".pendencias li")).includes("Salão Bela Flor")
      && (await pagina.locator(".pendencias li").count()) === nDemo - 1);
    await despesas(pagina, `http://localhost:${srv2.address().port}/app`, conferir, "demonstração");
    await resultado(pagina, `http://localhost:${srv2.address().port}/app`, conferir, "demonstração");
    await desempenho(pagina, `http://localhost:${srv2.address().port}/app`, conferir, "demonstração");
  } finally {
    srv2.close();
    require("node:fs").rmSync(pasta, { recursive: true, force: true });
  }

  // 5. o sistema de verdade no Pages, com o banco na planilha Google
  await planilha(navegador, ouvir, conferir);

  conferir("nenhum erro de JavaScript na página", errosJs.length === 0);
  if (errosJs.length) console.log(errosJs);
  await navegador.close();
  if (falhas) { console.log(`${falhas} conferência(s) falharam`); process.exit(1); }
  console.log("tudo certo");
})().catch((e) => { console.error(e); process.exit(1); });
