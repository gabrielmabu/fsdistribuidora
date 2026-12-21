"use strict";
// O servidor de verdade, com banco em memória: cada teste sobe um app novo.
const test = require("node:test");
const assert = require("node:assert/strict");
const { criarApp } = require("../server.js");

const DATA = "2026-03-10";
async function subir(opcoes = { demo: true, data: DATA }) {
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

test("lista as 7 rotas com a etapa do dia", async () => {
  const a = await subir();
  const r = await a.chamar("GET", `/api/rotas?data=${DATA}`);
  assert.equal(r.status, 200);
  assert.equal(r.corpo.rotas.length, 7);
  assert.equal(r.corpo.rotas[0].etapa, "na_rua");
  assert.equal(r.corpo.rotas[2].etapa, "sem_carga");
  a.fechar();
});

test("os dois produtos com preço: Crystal 20L e Iaiá 20L", async () => {
  const a = await subir();
  const r = await a.chamar("GET", "/api/produtos");
  assert.deepEqual(r.corpo.produtos.map((p) => p.nome), ["Crystal 20L", "Iaiá 20L"]);
  a.fechar();
});

test("pedido com vazios recolhidos atualiza a conta corrente de garrafões do cliente, por marca", async () => {
  const a = await subir();
  const antes = (await a.chamar("GET", "/api/clientes/4")).corpo; // Dona Lourdes: 2 Crystal, 0 Iaiá
  assert.deepEqual(antes.comodato, { crystal: 2, iaia: 0 });
  const r = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 4, crystal: 2, iaia: 1, vazios_crystal: 1, vazios_iaia: 0, pagamento: { tipo: "total", forma: "dinheiro" } });
  assert.equal(r.status, 201);
  assert.deepEqual(r.corpo.cliente.comodato, { crystal: 3, iaia: 1 });
  assert.equal(r.corpo.pedido.total_centavos, 2 * 1400 + 1200);
  assert.equal(r.corpo.pedido.situacao, "pago");
  const conta = (await a.chamar("GET", "/api/clientes/4")).corpo;
  assert.equal(conta.extrato.length, 2);
  assert.equal(conta.extrato[1].saldo_crystal, 3);
  a.fechar();
});

test("pagamento parcial, fiado e pix a confirmar ficam como a receber", async () => {
  const a = await subir();
  const base = { data: DATA, cliente_id: 1, crystal: 2, iaia: 0, vazios_crystal: 2 };
  const parcial = await a.chamar("POST", "/api/rotas/1/pedidos", { ...base, pagamento: { tipo: "parcial", forma: "dinheiro", valor: 1000 } });
  assert.equal(parcial.corpo.pedido.situacao, "parcial");
  assert.equal(parcial.corpo.pedido.recebido_centavos, 1000);
  const fiado = await a.chamar("POST", "/api/rotas/1/pedidos", { ...base, pagamento: { tipo: "fiado" } });
  assert.equal(fiado.corpo.pedido.situacao, "pendente");
  const pix = await a.chamar("POST", "/api/rotas/1/pedidos", { ...base, pagamento: { tipo: "total", forma: "pix" } });
  assert.equal(pix.corpo.pedido.situacao, "a_confirmar");
  const dia = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`)).corpo;
  assert.equal(dia.resumo.pedidos, 44 + 3); // os 44 da demonstração + os 3 deste teste
  assert.equal(dia.resumo.pix_centavos, 78400 + 2800); // o pix da demonstração + o deste teste
  a.fechar();
});

test("pedido recusado com frase inteira: vazio, cliente de outra rota, parcial que cobre tudo", async () => {
  const a = await subir();
  const vazio = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 1, pagamento: { tipo: "total" } });
  assert.equal(vazio.status, 400);
  assert.match(vazio.corpo.erro, /pedido está vazio/);
  const outra = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 5, crystal: 1, pagamento: { tipo: "total" } });
  assert.match(outra.corpo.erro, /outra rota/);
  const cobre = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 1, crystal: 1, pagamento: { tipo: "parcial", valor: 1400 } });
  assert.match(cobre.corpo.erro, /marque como pago/);
  const negativo = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 1, crystal: -1, pagamento: { tipo: "total" } });
  assert.match(negativo.corpo.erro, /número inteiro/);
  a.fechar();
});

test("conferente lança a carga da manhã pela placa", async () => {
  const a = await subir();
  const r = await a.chamar("POST", "/api/rotas/3/carga", { data: DATA, placa: "uio7c89", crystal: 20, iaia: 10 });
  assert.equal(r.status, 200);
  assert.equal(r.corpo.viagem.saida_crystal, 20);
  assert.equal(r.corpo.viagem.placa, "UIO7C89");
  const ruim = await a.chamar("POST", "/api/rotas/3/carga", { data: DATA, placa: "x", crystal: 1 });
  assert.match(ruim.corpo.erro, /Placa inválida/);
  a.fechar();
});

test("conferência da volta confronta cheias (boas + baixa + verde) e vazios com as vendas", async () => {
  const a = await subir();
  // Rota 1 saiu com 400 Crystal e 300 Iaiá; vendeu 178 Crystal e 124 Iaiá em 44 pedidos; recolheu 172 vazios Crystal e 120 Iaiá
  const r = await a.chamar("POST", "/api/rotas/1/conferencia", { data: DATA,
    cheias_crystal: 220, baixa_crystal: 1, verde_crystal: 1, vazios_crystal: 172,
    cheias_iaia: 175, baixa_iaia: 0, verde_iaia: 0, vazios_iaia: 119 });
  assert.equal(r.status, 200);
  const [c, i] = r.corpo.confronto.linhas;
  assert.equal(c.esperado_cheias, 222);
  assert.equal(c.contado_cheias, 222);
  assert.equal(c.diferenca_cheias, 0);
  assert.equal(c.diferenca_vazios, 0);
  assert.equal(i.diferenca_cheias, -1); // falta uma Iaiá cheia
  assert.equal(i.diferenca_vazios, -1); // falta um vazio Iaiá
  assert.equal(r.corpo.confronto.bate, false);
  const depois = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 1, crystal: 1, pagamento: { tipo: "total" } });
  assert.equal(depois.status, 409);
  assert.match(depois.corpo.erro, /já foi conferida/);
  const sem = await a.chamar("POST", "/api/rotas/4/conferencia", { data: DATA });
  assert.match(sem.corpo.erro, /carga da manhã/);
  a.fechar();
});

test("cliente novo na rota já entra com os garrafões que estão com ele", async () => {
  const a = await subir();
  const r = await a.chamar("POST", "/api/clientes", { nome: "Açougue Boi Gordo", rota_id: 2, comodato_crystal: 2, comodato_iaia: 1 });
  assert.equal(r.status, 201);
  assert.deepEqual(r.corpo.comodato, { crystal: 2, iaia: 1 });
  const curto = await a.chamar("POST", "/api/clientes", { nome: "A", rota_id: 2 });
  assert.match(curto.corpo.erro, /nome do cliente/);
  a.fechar();
});

test("endereço que não existe responde com frase, não com código", async () => {
  const a = await subir();
  const r = await a.chamar("GET", "/api/nada");
  assert.equal(r.status, 404);
  assert.match(r.corpo.erro, /não existe/);
  a.fechar();
});

test("a frase de 404 diz F.S. Distribuidora", async () => {
  const a = await subir();
  for (const url of ["/api/nada", "/api/rotas/1/coisa-que-nao-tem"]) {
    const r = await a.chamar("GET", url);
    assert.equal(r.status, 404);
    assert.equal(r.corpo.erro, "Esse endereço não existe na F.S. Distribuidora.");
  }
  a.fechar();
});

test("logo e ícone são SVG de verdade, sem imagem nem dado embutido", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  for (const nome of ["logo.svg", "icone.svg"]) {
    const svg = fs.readFileSync(path.join(__dirname, "..", "public", nome), "utf8");
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[\d .]+"/, `${nome} começa com <svg> e viewBox`);
    assert.match(svg.trim(), /<\/svg>$/, `${nome} fecha o <svg>`);
    assert.doesNotMatch(svg, /<image|data:|<script|href="http/i, `${nome} sem imagem, dado ou script embutido`);
    assert.match(svg, /<title[^>]*>F\.S\. Distribuidora<\/title>/, `${nome} com o nome da empresa no título`);
    // as tags abrem e fecham em par (o navegador recusa SVG mal formado)
    const pilha = [];
    for (const [, fecha, tag, auto] of svg.matchAll(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g)) {
      if (auto) continue;
      if (fecha) assert.equal(pilha.pop(), tag, `${nome}: </${tag}> fecha a tag certa`);
      else pilha.push(tag);
    }
    assert.deepEqual(pilha, [], `${nome}: toda tag aberta foi fechada`);
  }
  assert.match(fs.readFileSync(path.join(__dirname, "..", "public", "logo.svg"), "utf8"), />F\.S\. Distribuidora<\/text>/);
});

test("a ilustração do ramo (public/ramo.svg) é SVG feito no projeto, sem imagem nem dado embutido", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const svg = fs.readFileSync(path.join(__dirname, "..", "public", "ramo.svg"), "utf8");
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 320 140"/, "começa com <svg> e viewBox");
  assert.match(svg.trim(), /<\/svg>$/, "fecha o <svg>");
  assert.doesNotMatch(svg, /<image|data:|<script|href="(?!#)/i, "sem imagem, dado, script nem referência de fora (só #id de dentro)");
  assert.match(svg, /^<svg[^>]*aria-hidden="true"/, "decorativa: o próprio SVG já vem aria-hidden");
  // o caminhão com os garrafões: o desenho do garrafão de 20L repetido na carroceria, nas cores da logo
  assert.ok((svg.match(/<use href="#garrafao"/g) || []).length >= 10, "a carroceria leva os garrafões");
  for (const cor of ["#0a56bd", "#0b2545"]) assert.ok(svg.includes(cor), `usa a cor ${cor} da logo`);
  const pilha = [];
  for (const [, fecha, tag, auto] of svg.replace(/<!--[^]*?-->/g, "").matchAll(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g)) {
    if (auto) continue;
    if (fecha) assert.equal(pilha.pop(), tag, `</${tag}> fecha a tag certa`);
    else pilha.push(tag);
  }
  assert.deepEqual(pilha, [], "toda tag aberta foi fechada");
});

test("o conjunto de ícones (public/icones.svg) é SVG feito no projeto, sem imagem nem dado embutido", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const svg = fs.readFileSync(path.join(__dirname, "..", "public", "icones.svg"), "utf8");
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, "começa com <svg>");
  assert.match(svg.trim(), /<\/svg>$/, "fecha o <svg>");
  assert.doesNotMatch(svg, /<image|data:|<script|href=/i, "sem imagem, dado, script nem referência de fora");
  // os símbolos que a proposta pediu, cada um 24×24 em traço 2px na cor do texto (o azul vem do CSS)
  const simbolos = [...svg.matchAll(/<symbol id="ic-([a-z]+)"([^>]*)>/g)];
  const ids = simbolos.map((m) => m[1]);
  for (const id of ["garrafao", "caminhao", "prancheta", "dinheiro", "dono", "pix", "recibo", "camera", "cliente", "alerta"]) assert.ok(ids.includes(id), `tem o ícone ${id}`);
  assert.equal(new Set(ids).size, ids.length, "nenhum id repetido");
  for (const [, id, atr] of simbolos) {
    assert.match(atr, /viewBox="0 0 24 24"/, `${id} em 24×24`);
    assert.match(atr, /stroke="currentColor"/, `${id} na cor do texto`);
    assert.match(atr, /stroke-width="2"/, `${id} com traço 2px`);
  }
  // todo ícone que as telas pedem existe no sprite
  const telas = ["app.js", "financeiro.js", "pendencias.js"].map((f) => fs.readFileSync(path.join(__dirname, "..", "public", "js", f), "utf8")).join("\n");
  const pedidos = new Set([...telas.matchAll(/\b(?:ic|bola)\("([a-z]+)"/g)].map((m) => m[1]));
  for (const id of pedidos) assert.ok(ids.includes(id), `a tela pede o ícone ${id} e ele existe no sprite`);
  // as tags abrem e fecham em par
  const pilha = [];
  for (const [, fecha, tag, auto] of svg.matchAll(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g)) {
    if (auto) continue;
    if (fecha) assert.equal(pilha.pop(), tag, `</${tag}> fecha a tag certa`);
    else pilha.push(tag);
  }
  assert.deepEqual(pilha, [], "toda tag aberta foi fechada");
});

test("endereço de cliente que não existe responde com frase", async () => {
  const a = await subir();
  const c = await a.chamar("GET", "/api/clientes/999");
  assert.match(c.corpo.erro, /cliente não existe/);
  a.fechar();
});

const FOTO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR42mP4DwABAQEAG7buVgAAAABJRU5ErkJggg==";

test("vale com foto abate do dinheiro a entregar", async () => {
  const a = await subir();
  // Rota 1 na demonstração: R$ 2.462,00 em dinheiro (pedidos pagos + parte dos parciais) e um vale de almoço de R$ 25,00
  const antes = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`)).corpo;
  assert.equal(antes.resumo.dinheiro_centavos, 246200);
  assert.equal(antes.resumo.vales_centavos, 2500);
  assert.equal(antes.resumo.dinheiro_a_entregar_centavos, 243700);
  const r = await a.chamar("POST", "/api/rotas/1/vales", { data: DATA, tipo: "combustivel", valor: 15000, foto: FOTO, observacao: "Posto da saída" });
  assert.equal(r.status, 201);
  assert.equal(r.corpo.vale.tipo, "combustivel");
  assert.equal(r.corpo.vale.foto, FOTO);
  assert.equal(r.corpo.dia.resumo.vales_centavos, 17500);
  assert.equal(r.corpo.dia.resumo.dinheiro_a_entregar_centavos, 246200 - 17500);
  const dia = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`)).corpo;
  assert.deepEqual(dia.vales.map((v) => v.tipo), ["combustivel", "almoco"]);
  assert.equal(dia.vales[0].observacao, "Posto da saída");
  // rota sem carga nem pedido: o vale abre o dia dela
  const outra = await a.chamar("POST", "/api/rotas/5/vales", { data: DATA, tipo: "reparo", valor: 8000, foto: FOTO });
  assert.equal(outra.status, 201);
  assert.equal(outra.corpo.dia.resumo.dinheiro_a_entregar_centavos, -8000);
  a.fechar();
});

test("vale sem foto, sem tipo, sem valor ou com foto que não é imagem é recusado com frase inteira", async () => {
  const a = await subir();
  const base = { data: DATA, tipo: "diaria", valor: 5000, foto: FOTO };
  const semFoto = await a.chamar("POST", "/api/rotas/1/vales", { ...base, foto: "" });
  assert.equal(semFoto.status, 400);
  assert.match(semFoto.corpo.erro, /Anexe a foto do comprovante/);
  const semTipo = await a.chamar("POST", "/api/rotas/1/vales", { ...base, tipo: "cerveja" });
  assert.match(semTipo.corpo.erro, /tipo do vale/);
  const zero = await a.chamar("POST", "/api/rotas/1/vales", { ...base, valor: 0 });
  assert.match(zero.corpo.erro, /maior que zero/);
  const alto = await a.chamar("POST", "/api/rotas/1/vales", { ...base, valor: 500001 });
  assert.match(alto.corpo.erro, /passou de R\$ 5\.000,00/);
  const naoImagem = await a.chamar("POST", "/api/rotas/1/vales", { ...base, foto: "data:text/html;base64,PHNjcmlwdD4=" });
  assert.match(naoImagem.corpo.erro, /não é uma imagem/);
  const grande = await a.chamar("POST", "/api/rotas/1/vales", { ...base, foto: "data:image/jpeg;base64," + "A".repeat(700000) });
  assert.match(grande.corpo.erro, /grande demais/);
  const dia = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`)).corpo;
  assert.equal(dia.vales.length, 1); // só o vale da demonstração: nenhum recusado entrou
  a.fechar();
});

test("vale ainda entra depois da conferência da volta: é dinheiro, quem fecha o caixa é o financeiro", async () => {
  const a = await subir();
  const conf = await a.chamar("POST", "/api/rotas/1/conferencia", { data: DATA, cheias_crystal: 222, cheias_iaia: 176, vazios_crystal: 172, vazios_iaia: 120 });
  assert.equal(conf.corpo.confronto.bate, true);
  const r = await a.chamar("POST", "/api/rotas/1/vales", { data: DATA, tipo: "combustivel", valor: 10000, foto: FOTO });
  assert.equal(r.status, 201);
  assert.equal(r.corpo.dia.resumo.dinheiro_a_entregar_centavos, 246200 - 2500 - 10000);
  a.fechar();
});

test("carga de 700 águas numa placa é aceita", async () => {
  const a = await subir();
  const r = await a.chamar("POST", "/api/rotas/3/carga", { data: DATA, placa: "UIO-7C89", crystal: 400, iaia: 300 });
  assert.equal(r.status, 200);
  assert.equal(r.corpo.viagem.saida_crystal + r.corpo.viagem.saida_iaia, 700);
  // a volta sem nenhuma venda: as 700 cheias voltam e batem
  const volta = await a.chamar("POST", "/api/rotas/3/conferencia", { data: DATA, cheias_crystal: 400, cheias_iaia: 300 });
  assert.equal(volta.status, 200);
  assert.equal(volta.corpo.confronto.bate, true);
  // a demonstração já está na escala do dono: ~700 por placa nas rotas que saíram e dezenas de pedidos na Rota 1
  const rotas = (await a.chamar("GET", `/api/rotas?data=${DATA}`)).corpo.rotas;
  assert.equal(rotas[0].pedidos, 44);
  for (const id of [1, 2]) {
    const v = (await a.chamar("GET", `/api/rotas/${id}/dia?data=${DATA}`)).corpo.viagem;
    assert.equal(v.saida_crystal + v.saida_iaia, 700);
  }
  a.fechar();
});

test("acima do que cabe num caminhão a carga e a volta são recusadas; o pedido de um cliente tem teto menor", async () => {
  const a = await subir();
  const campo = await a.chamar("POST", "/api/rotas/3/carga", { data: DATA, placa: "UIO-7C89", crystal: 1501 });
  assert.equal(campo.status, 400);
  assert.match(campo.corpo.erro, /Crystal cheias passou de 1\.500/);
  const soma = await a.chamar("POST", "/api/rotas/3/carga", { data: DATA, placa: "UIO-7C89", crystal: 900, iaia: 700 });
  assert.match(soma.corpo.erro, /A carga somou 1\.600 águas: passa de 1\.500, mais do que cabe num caminhão/);
  await a.chamar("POST", "/api/rotas/3/carga", { data: DATA, placa: "UIO-7C89", crystal: 1500 });
  const volta = await a.chamar("POST", "/api/rotas/3/conferencia", { data: DATA, cheias_crystal: 1000, vazios_crystal: 600 });
  assert.match(volta.corpo.erro, /A volta somou 1\.600 garrafões/);
  const pedido = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 1, crystal: 301, pagamento: { tipo: "total" } });
  assert.match(pedido.corpo.erro, /Crystal cheias passou de 300/);
  const grande = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 1, crystal: 300, vazios_crystal: 300, pagamento: { tipo: "fiado" } });
  assert.equal(grande.status, 201);
  a.fechar();
});

test("fechamento de caixa mostra a diferença entre o esperado e o contado", async () => {
  const a = await subir();
  // Rota 6 na demonstração: voltou, foi conferida e espera o financeiro
  const antes = (await a.chamar("GET", `/api/rotas/6/dia?data=${DATA}`)).corpo;
  assert.equal(antes.fechamento, null);
  assert.ok(antes.viagem.conferida_em);
  const esperado = antes.resumo.dinheiro_centavos - antes.resumo.vales_centavos;
  assert.equal(antes.resumo.dinheiro_a_entregar_centavos, esperado);
  assert.ok(esperado > 0);
  const semValor = await a.chamar("POST", "/api/rotas/6/fechamento", { data: DATA });
  assert.equal(semValor.status, 400);
  assert.match(semValor.corpo.erro, /Informe quanto dinheiro foi contado/);
  const negativo = await a.chamar("POST", "/api/rotas/6/fechamento", { data: DATA, contado: -100 });
  assert.match(negativo.corpo.erro, /de zero pra cima/);
  const r = await a.chamar("POST", "/api/rotas/6/fechamento", { data: DATA, contado: esperado + 500, observacao: "Nota de 5 a mais" });
  assert.equal(r.status, 200);
  assert.equal(r.corpo.fechamento.esperado_centavos, esperado);
  assert.equal(r.corpo.fechamento.contado_centavos, esperado + 500);
  assert.equal(r.corpo.fechamento.diferenca_centavos, 500);
  assert.equal(r.corpo.fechamento.vales_centavos, antes.resumo.vales_centavos);
  assert.equal(r.corpo.fechamento.observacao, "Nota de 5 a mais");
  const deNovo = await a.chamar("POST", "/api/rotas/6/fechamento", { data: DATA, contado: esperado });
  assert.equal(deNovo.status, 409);
  assert.match(deNovo.corpo.erro, /já foi fechado/);
  // a lista do financeiro: a 6 e a 7 fechadas (a 7 na demonstração, faltando R$ 20,00), a 1 ainda na rua
  const rotas = (await a.chamar("GET", `/api/rotas?data=${DATA}`)).corpo.rotas;
  assert.equal(rotas[5].etapa, "fechada");
  assert.equal(rotas[5].diferenca_centavos, 500);
  assert.equal(rotas[6].etapa, "fechada");
  assert.equal(rotas[6].diferenca_centavos, -2000);
  assert.equal(rotas[0].a_entregar_centavos, 243700);
  // contado bate: diferença zero
  await a.chamar("POST", "/api/rotas/1/conferencia", { data: DATA, cheias_crystal: 222, cheias_iaia: 176, vazios_crystal: 172, vazios_iaia: 120 });
  const bate = await a.chamar("POST", "/api/rotas/1/fechamento", { data: DATA, contado: 243700 });
  assert.equal(bate.corpo.fechamento.diferenca_centavos, 0);
  a.fechar();
});

test("o caixa fecha sem esperar a conferência da volta, e a rota que não saiu fecha com zero", async () => {
  // decisão do dono: o financeiro segue com o fechamento independente das águas lançadas ou da conferência
  const a = await subir();
  const antes = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`)).corpo;
  assert.equal(antes.viagem.conferida_em, null);
  const naRua = await a.chamar("POST", "/api/rotas/1/fechamento", { data: DATA, contado: antes.resumo.dinheiro_a_entregar_centavos });
  assert.equal(naRua.status, 200, naRua.corpo.erro);
  assert.equal(naRua.corpo.fechamento.diferenca_centavos, 0);
  // fechado, não entra mais pedido; a conferência do caminhão ainda pode ser feita depois
  const cliente = antes.clientes[0].id;
  assert.equal((await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: cliente, crystal: 1, pagamento: { tipo: "total", forma: "dinheiro" } })).status, 409);
  const conf = await a.chamar("POST", "/api/rotas/1/conferencia", { data: DATA, cheias_crystal: 222, cheias_iaia: 176, vazios_crystal: 172, vazios_iaia: 120 });
  assert.equal(conf.status, 200, conf.corpo.erro);
  // a Rota 3 não saiu (sem carga, sem pedido): fecha com zero e some da lista de espera
  const semCarga = await a.chamar("POST", "/api/rotas/3/fechamento", { data: DATA, contado: 0 });
  assert.equal(semCarga.status, 200, semCarga.corpo.erro);
  assert.equal(semCarga.corpo.fechamento.diferenca_centavos, 0);
  const rotas = (await a.chamar("GET", `/api/rotas?data=${DATA}`)).corpo.rotas;
  assert.equal(rotas[0].etapa, "fechada");
  assert.equal(rotas[2].etapa, "fechada");
  a.fechar();
});

test("o fechamento traz o resumo por cliente: as águas de cada marca, o valor e como pagou", async () => {
  const a = await subir();
  const dia = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`)).corpo;
  const c1 = dia.clientes[0].id, c2 = dia.clientes[1].id;
  const pedir = (cliente_id, crystal, iaia, pagamento) => a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id, crystal, iaia, pagamento });
  await pedir(c1, 2, 0, { tipo: "total", forma: "dinheiro" });
  await pedir(c1, 0, 1, { tipo: "fiado" });
  await pedir(c2, 3, 0, { tipo: "total", forma: "pix" });
  const r = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`)).corpo.por_cliente;
  const um = r.find((x) => x.cliente_id === c1), dois = r.find((x) => x.cliente_id === c2);
  const p1 = dia.clientes[0].precos, p2 = dia.clientes[1].precos;
  assert.ok(um.crystal >= 2 && um.iaia >= 1);
  assert.match(um.pagamento, /Dinheiro/); assert.match(um.pagamento, /Fiado/);
  assert.match(dois.pagamento, /Pix a confirmar/);
  // o valor soma os pedidos do cliente no dia
  const soDele = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`)).corpo.pedidos.filter((p) => p.cliente_id === c1);
  assert.equal(um.total_centavos, soDele.reduce((t, p) => t + p.total_centavos, 0));
  assert.ok(soDele.some((p) => p.total_centavos === 2 * p1.crystal));
  assert.ok(dois.total_centavos >= 3 * p2.crystal);
  // a soma do resumo é o vendido no dia
  const dia2 = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`)).corpo;
  assert.equal(r.reduce((t, x) => t + x.total_centavos, 0), dia2.resumo.total_centavos);
  a.fechar();
});

test("rota fechada não aceita pedido nem vale", async () => {
  const a = await subir();
  // Rota 7 na demonstração: caixa já fechado pelo financeiro
  const dia = (await a.chamar("GET", `/api/rotas/7/dia?data=${DATA}`)).corpo;
  assert.ok(dia.fechamento);
  const cliente = dia.clientes[0].id;
  const pedido = await a.chamar("POST", "/api/rotas/7/pedidos", { data: DATA, cliente_id: cliente, crystal: 1, pagamento: { tipo: "total", forma: "dinheiro" } });
  assert.equal(pedido.status, 409);
  assert.match(pedido.corpo.erro, /O caixa dessa rota já foi fechado pelo financeiro: não dá mais pra lançar pedido/);
  const vale = await a.chamar("POST", "/api/rotas/7/vales", { data: DATA, tipo: "almoco", valor: 2000, foto: FOTO });
  assert.equal(vale.status, 409);
  assert.match(vale.corpo.erro, /não dá mais pra lançar vale/);
  const depois = (await a.chamar("GET", `/api/rotas/7/dia?data=${DATA}`)).corpo;
  assert.equal(depois.pedidos.length, dia.pedidos.length);
  assert.equal(depois.vales.length, dia.vales.length);
  assert.equal(depois.fechamento.contado_centavos, dia.fechamento.contado_centavos);
  a.fechar();
});

test("receber pendência baixa o saldo do cliente", async () => {
  const a = await subir();
  // Escritório Lima & Souza: fiado de 2 Iaiá (R$ 24,00) hoje na Rota 1
  const lista = (await a.chamar("GET", `/api/pendencias?hoje=${DATA}`)).corpo;
  const fiado = lista.pendencias.find((p) => p.cliente === "Escritório Lima & Souza");
  assert.equal(fiado.situacao, "pendente");
  assert.equal(fiado.saldo_centavos, 2400);
  assert.equal((await a.chamar("GET", `/api/clientes/${fiado.cliente_id}`)).corpo.devendo_centavos, 2400);
  const demais = await a.chamar("POST", `/api/pedidos/${fiado.pedido_id}/recebimento`, { valor: 2500, forma: "dinheiro" });
  assert.equal(demais.status, 400);
  assert.match(demais.corpo.erro, /passou do que o cliente deve nesse pedido \(R\$ 24,00\)/);
  const zero = await a.chamar("POST", `/api/pedidos/${fiado.pedido_id}/recebimento`, { valor: 0 });
  assert.match(zero.corpo.erro, /maior que zero/);
  const quem = await a.chamar("POST", `/api/pedidos/${fiado.pedido_id}/recebimento`, { valor: 100, quem: "motorista" });
  assert.match(quem.corpo.erro, /o dono ou o financeiro/);
  // paga uma parte no pix: o pedido vira "pago em parte" e o saldo baixa
  const parte = await a.chamar("POST", `/api/pedidos/${fiado.pedido_id}/recebimento`, { data: DATA, valor: 1000, forma: "pix", quem: "dono" });
  assert.equal(parte.status, 200);
  assert.equal(parte.corpo.saldo_centavos, 1400);
  assert.equal(parte.corpo.pedido.situacao, "parcial");
  assert.equal(parte.corpo.cliente.devendo_centavos, 1400);
  // o resto em dinheiro pelo financeiro: quitado, sai das pendências
  const resto = await a.chamar("POST", `/api/pedidos/${fiado.pedido_id}/recebimento`, { data: DATA, valor: 1400, forma: "dinheiro", quem: "financeiro" });
  assert.equal(resto.corpo.pedido.situacao, "pago");
  assert.equal(resto.corpo.cliente.devendo_centavos, 0);
  const depois = (await a.chamar("GET", `/api/pendencias?hoje=${DATA}`)).corpo;
  assert.equal(depois.pendencias.some((p) => p.pedido_id === fiado.pedido_id), false);
  assert.equal(depois.a_receber_centavos, lista.a_receber_centavos - 2400);
  const pago = await a.chamar("POST", `/api/pedidos/${fiado.pedido_id}/recebimento`, { valor: 100 });
  assert.equal(pago.status, 409);
  assert.match(pago.corpo.erro, /já está pago/);
  a.fechar();
});

test("recebimento depois não mexe no caixa da rota já fechado", async () => {
  const a = await subir();
  // Rota 7: caixa fechado faltando R$ 20,00; um fiado dela é pago no escritório
  const dia = (await a.chamar("GET", `/api/rotas/7/dia?data=${DATA}`)).corpo;
  const fiado = dia.pedidos.find((p) => p.situacao === "pendente");
  const r = await a.chamar("POST", `/api/pedidos/${fiado.id}/recebimento`, { data: DATA, valor: fiado.total_centavos, forma: "dinheiro", quem: "financeiro" });
  assert.equal(r.status, 200);
  const depois = (await a.chamar("GET", `/api/rotas/7/dia?data=${DATA}`)).corpo;
  assert.equal(depois.resumo.dinheiro_centavos, dia.resumo.dinheiro_centavos);
  assert.equal(depois.resumo.dinheiro_a_entregar_centavos, dia.resumo.dinheiro_a_entregar_centavos);
  assert.deepEqual(depois.fechamento, dia.fechamento);
  a.fechar();
});

test("confirmar pix tira o pedido das pendências", async () => {
  const a = await subir();
  const lista = (await a.chamar("GET", `/api/pendencias?tipo=pix&hoje=${DATA}`)).corpo;
  assert.ok(lista.pendencias.length > 0);
  assert.ok(lista.pendencias.every((p) => p.situacao === "a_confirmar"));
  const pix = lista.pendencias[0];
  assert.equal(lista.a_confirmar_centavos, lista.pendencias.reduce((t, p) => t + p.recebido_centavos, 0));
  // pix a confirmar não se "recebe" de novo: se confirma
  const receber = await a.chamar("POST", `/api/pedidos/${pix.pedido_id}/recebimento`, { valor: 100 });
  assert.equal(receber.status, 409);
  assert.match(receber.corpo.erro, /só falta confirmar/);
  const r = await a.chamar("POST", `/api/pedidos/${pix.pedido_id}/confirmar-pix`, { quem: "financeiro" });
  assert.equal(r.status, 200);
  assert.equal(r.corpo.pedido.situacao, "pago");
  const depois = (await a.chamar("GET", `/api/pendencias?tipo=pix&hoje=${DATA}`)).corpo;
  assert.equal(depois.pendencias.length, lista.pendencias.length - 1);
  assert.equal(depois.a_confirmar_centavos, lista.a_confirmar_centavos - pix.recebido_centavos);
  const deNovo = await a.chamar("POST", `/api/pedidos/${pix.pedido_id}/confirmar-pix`, {});
  assert.equal(deNovo.status, 409);
  assert.match(deNovo.corpo.erro, /não tem pix esperando confirmação/);
  const naoExiste = await a.chamar("POST", "/api/pedidos/99999/confirmar-pix", {});
  assert.equal(naoExiste.status, 404);
  assert.match(naoExiste.corpo.erro, /Esse pedido não existe/);
  a.fechar();
});

test("pendências de todas as rotas, da mais antiga, com filtro por rota e por tipo", async () => {
  const a = await subir();
  const todas = (await a.chamar("GET", `/api/pendencias?hoje=${DATA}`)).corpo;
  assert.deepEqual(todas.quantos, { fiado: 11, parcial: 7, pix: 17 });
  assert.equal(todas.pendencias[0].cliente, "Salão Bela Flor");
  assert.equal(todas.pendencias[0].dias, 9);
  assert.equal(new Set(todas.pendencias.map((p) => p.rota_id)).size, 6);
  assert.equal(todas.a_receber_centavos, todas.pendencias.reduce((t, p) => t + p.saldo_centavos, 0));
  // Bar do Tião: fiado de R$ 108,00 com R$ 50,00 pagos depois no balcão
  const bar = todas.pendencias.find((p) => p.cliente === "Bar do Tião");
  assert.equal(bar.situacao, "parcial");
  assert.equal(bar.saldo_centavos, 5800);
  const rota2 = (await a.chamar("GET", `/api/pendencias?rota=2&hoje=${DATA}`)).corpo;
  assert.ok(rota2.pendencias.length > 0 && rota2.pendencias.every((p) => p.rota_id === 2));
  const fiados = (await a.chamar("GET", `/api/pendencias?tipo=fiado&hoje=${DATA}`)).corpo;
  assert.equal(fiados.pendencias.length, 11);
  const tipoRuim = await a.chamar("GET", "/api/pendencias?tipo=cheque");
  assert.equal(tipoRuim.status, 400);
  assert.match(tipoRuim.corpo.erro, /fiado, pago em parte ou pix a confirmar/);
  const rotaRuim = await a.chamar("GET", "/api/pendencias?rota=99");
  assert.equal(rotaRuim.status, 404);
  a.fechar();
});

test("a lista de rotas da saúde (loop.config.json) é a mesma que a API atende", () => {
  require("../public/shared/caixa.js"); require("../public/shared/cobranca.js"); require("../public/shared/despesas.js"); require("../public/shared/resultado.js"); require("../public/shared/acesso.js");
  const Dominio = require("../public/shared/dominio.js");
  const lista = require("../loop.config.json").saude.rotas.lista;
  // cada rota da API vira o caminho com ":id" no lugar do número, como está na lista
  const daApi = Dominio.rotasDaApi.map((r) => r.split(" ")[1].replace(/^\^/, "").replace(/\$$/, "").replace(/\\\//g, "/").replace(/\(\\d\+\)/g, ":id"));
  // o mesmo caminho com dois métodos (GET e POST /api/despesas) é uma linha só na lista; a lista não repete caminho
  assert.deepEqual([...new Set(daApi)].sort(), [...lista].sort());
  assert.equal(new Set(lista).size, lista.length);
});

// ── troca de água avariada no cliente (pedido do dono: "Água baixa e verde pode ser identificada no ato da entrega do
// cliente, onde é substituída na hora por uma boa que está na carga, ou na carga, essa volta no carro e ambas devem
// passar pela conferência no final da rota")
test("troca de avariada no cliente não cobra nem mexe no comodato", async () => {
  const a = await subir();
  const dia0 = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`)).corpo.resumo;
  // Dona Lourdes devolveu 1 Crystal verde e 1 Crystal baixa e levou 2 boas da carga: só a troca, sem venda
  const r = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 4, troca_verde_crystal: 1, troca_baixa_crystal: 1, pagamento: { tipo: "total", forma: "dinheiro" } });
  assert.equal(r.status, 201);
  assert.equal(r.corpo.pedido.total_centavos, 0);
  assert.equal(r.corpo.pedido.troca_verde_crystal, 1);
  assert.equal(r.corpo.pedido.troca_baixa_crystal, 1);
  assert.deepEqual(r.corpo.cliente.comodato, { crystal: 2, iaia: 0 }); // o mesmo de antes
  assert.equal(r.corpo.cliente.devendo_centavos, 0);
  // troca junto com uma venda: cobra só a venda; o comodato só anda pela venda e pelos vazios
  const v = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 4, crystal: 1, troca_verde_crystal: 1, pagamento: { tipo: "fiado" } });
  assert.equal(v.corpo.pedido.total_centavos, 1400);
  assert.deepEqual(v.corpo.cliente.comodato, { crystal: 3, iaia: 0 });
  const dia = (await a.chamar("GET", `/api/rotas/1/dia?data=${DATA}`)).corpo.resumo;
  assert.equal(dia.total_centavos, dia0.total_centavos + 1400);
  assert.equal(dia.dinheiro_centavos, dia0.dinheiro_centavos);
  // as 3 boas que saíram nas trocas não estão mais no caminhão, nem a vendida
  assert.equal(dia.na_carga_crystal, dia0.na_carga_crystal - 3 - 1);
  assert.equal(dia.trocadas_crystal, 3);
  const ruim = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 4, troca_verde_iaia: -1, pagamento: { tipo: "total" } });
  assert.match(ruim.corpo.erro, /Troca Iaiá verde precisa ser um número inteiro/);
  a.fechar();
});

test("a conferência espera as avariadas trocadas no cliente", async () => {
  const a = await subir();
  // Rota 1: saiu 400 Crystal, vendeu 178; agora 2 Crystal avariadas trocadas nos clientes
  await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 4, troca_verde_crystal: 1, troca_baixa_crystal: 1, pagamento: { tipo: "total" } });
  // no caminhão: 219 boas, 1 verde e 2 baixas (uma baixa achada na própria carga)
  const r = await a.chamar("POST", "/api/rotas/1/conferencia", { data: DATA, cheias_crystal: 219, verde_crystal: 1, baixa_crystal: 2, vazios_crystal: 172, cheias_iaia: 176, vazios_iaia: 120 });
  const [c] = r.corpo.confronto.linhas;
  assert.equal(c.esperado_cheias, 222); // total cheio = saída − vendidas
  assert.equal(c.esperado_boas, 220); // boas = saída − vendidas − trocadas
  assert.equal(c.trocadas, 2);
  assert.equal(c.trocadas_verde, 1);
  assert.equal(c.avariadas, 3);
  assert.equal(c.achadas_na_carga, 1); // contadas − trocadas
  assert.equal(c.diferenca_avariadas, 0);
  assert.equal(r.corpo.confronto.bate, true);
  a.fechar();
  // a avariada trocada que não voltou no caminhão aparece, mesmo com o total de cheias batendo (veio uma boa no lugar)
  const b = await subir();
  await b.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 4, troca_verde_crystal: 2, pagamento: { tipo: "total" } });
  const s = await b.chamar("POST", "/api/rotas/1/conferencia", { data: DATA, cheias_crystal: 221, verde_crystal: 1, vazios_crystal: 172, cheias_iaia: 176, vazios_iaia: 120 });
  const [c2] = s.corpo.confronto.linhas;
  assert.equal(c2.diferenca_cheias, 0);
  assert.equal(c2.diferenca_avariadas, -1);
  assert.equal(s.corpo.confronto.bate, false);
  // a demonstração: a Rota 6 voltou com 2 verdes trocadas nos clientes e 1 baixa achada na carga, e bate
  const d6 = (await b.chamar("GET", `/api/rotas/6/dia?data=${DATA}`)).corpo.confronto;
  assert.equal(d6.bate, true);
  assert.equal(d6.linhas[0].trocadas, 2);
  assert.equal(d6.linhas[0].achadas_na_carga, 1);
  b.fechar();
});

test("um banco antigo (arquivo sem as colunas da troca) ganha as colunas ao abrir", async () => {
  const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
  const { DatabaseSync } = require("node:sqlite");
  const Dominio = require("../public/shared/dominio.js");
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "fs-banco-")), arquivo = path.join(pasta, "antigo.db");
  const antigo = new DatabaseSync(arquivo);
  const semTroca = Dominio.ESQUEMA.replace(/\s*troca_baixa_crystal[^\n]*\n\s*troca_verde_crystal[^\n]*\n/, "\n");
  assert.ok(!semTroca.includes("troca_"));
  antigo.exec(semTroca);
  antigo.close();
  const a = await subir({ banco: arquivo, demo: true, data: DATA });
  const r = await a.chamar("POST", "/api/rotas/1/pedidos", { data: DATA, cliente_id: 4, troca_baixa_iaia: 1, pagamento: { tipo: "total" } });
  assert.equal(r.status, 201);
  assert.equal(r.corpo.pedido.troca_baixa_iaia, 1);
  a.fechar();
  fs.rmSync(pasta, { recursive: true, force: true });
});
