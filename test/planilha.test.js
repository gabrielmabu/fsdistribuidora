"use strict";
// O banco na planilha Google: o planilha/Codigo.gs de verdade, rodando sobre uma planilha de mentira
// (test/planilha-falsa.js). Confere a entrada (o nome e a senha padrão; o motorista sem senha), o token, a versão (ninguém grava por cima), o "desde", a foto no Drive e a
// edição à mão.
const test = require("node:test");
const assert = require("node:assert/strict");
const { criarPlanilha } = require("./planilha-falsa.js");

function nova() {
  const p = criarPlanilha();
  p.configurar();
  const dono = p.chamar({ acao: "primeiro-acesso", nome: "Fábio" });
  return { p, dono };
}

test("configurar cria as abas, as 7 rotas e os 2 produtos; o primeiro acesso cria o dono uma vez só", () => {
  const p = criarPlanilha();
  p.configurar();
  assert.equal(p.chamar({ acao: "estado" }).primeiro_acesso, true);
  assert.equal(p.linhas("rotas").length, 7);
  assert.deepEqual(p.linhas("produtos").map((x) => x.id), ["crystal", "iaia"]);
  assert.match(p.chamar({ acao: "primeiro-acesso", nome: "F" }).erro, /pelo menos 2 letras/);
  const r = p.chamar({ acao: "primeiro-acesso", nome: "Fábio" });
  assert.equal(r.pessoa.papel, "dono");
  assert.ok(r.token);
  assert.equal(p.linhas("pessoas")[0].pin_hash, require("node:crypto").createHash("sha256").update("fs:fs2027").digest("hex"));
  assert.match(p.chamar({ acao: "primeiro-acesso", nome: "Outro" }).erro, /já foi feito/);
  assert.equal(p.chamar({ acao: "estado" }).primeiro_acesso, false);
});

test("o app da Web se configura sozinho na primeira chamada (sem rodar nada no editor)", () => {
  const p = criarPlanilha();
  assert.equal(JSON.parse(p.ctx.doGet().texto).ok, true);
  assert.equal(p.linhas("rotas").length, 7);
  assert.equal(p.chamar({ acao: "estado" }).primeiro_acesso, true);
  // a planilha que já tem dados (as bases antigas) não é mexida
  p.chamar({ acao: "primeiro-acesso", nome: "Fábio" });
  p.ctx.doGet();
  assert.equal(p.linhas("pessoas").length, 1);
});

test("a correção de dados à parte (fora do repositório) roda em cada chamada e decide sozinha se já rodou", () => {
  const p = criarPlanilha();
  let vezes = 0;
  p.ctx.correcoes_ = () => { vezes += 1; };
  p.ctx.doGet();
  p.chamar({ acao: "estado" });
  assert.equal(vezes, 2);
});

test("o dono entra com o nome e a senha padrão; senha errada e token falso não entram; o hash nunca sai", () => {
  const { p } = nova();
  const lista = p.chamar({ acao: "estado" }).pessoas;
  assert.deepEqual(lista.map((x) => [x.id, x.nome, x.papel]), [[1, "Fábio", "dono"]]);
  assert.equal(lista[0].pin_hash, undefined);
  const r = p.chamar({ acao: "entrar", pessoa_id: 1, senha: "fs2027" });
  assert.equal(r.pessoa.nome, "Fábio");
  assert.match(p.chamar({ acao: "entrar", pessoa_id: 1, senha: "fs2028" }).erro, /não confere/);
  assert.match(p.chamar({ acao: "entrar", pessoa_id: 1 }).erro, /Digite a senha/);
  assert.match(p.chamar({ acao: "entrar", pessoa_id: 9 }).erro, /Escolha o seu nome/);
  assert.equal(p.chamar({ acao: "tudo", token: "1.9999999999999.falso" }).entrar, true);
  const t = p.chamar({ acao: "tudo", token: r.token });
  assert.equal(t.tabelas.rotas.length, 7);
  assert.ok(t.tabelas.pessoas.every((x) => x.pin_hash === ""));
  for (let i = 0; i < 4; i++) p.chamar({ acao: "entrar", pessoa_id: 1, senha: "9081" });
  assert.match(p.chamar({ acao: "entrar", pessoa_id: 1, senha: "fs2027" }).erro, /espere 1 minuto/);
});

test("gravar com a versão velha dá conflito; o desde traz o que o outro gravou", () => {
  const { p, dono } = nova();
  const v0 = p.chamar({ acao: "tudo", token: dono.token }).versao;
  const a = p.chamar({ acao: "gravar", token: dono.token, base: v0, mudancas: [{ tabela: "clientes", id: 1, linha: { nome: "Ailton", rota_id: 1 } }] });
  assert.equal(a.ok, true);
  assert.equal(a.versao, v0 + 1);
  // o outro celular ainda está na v0 e tenta gravar o cliente 1 também: conflito, nada gravado
  const b = p.chamar({ acao: "gravar", token: dono.token, base: v0, mudancas: [{ tabela: "clientes", id: 1, linha: { nome: "Outro", rota_id: 2 } }] });
  assert.equal(b.conflito, true);
  assert.equal(p.linhas("clientes")[0].nome, "Ailton");
  const d = p.chamar({ acao: "desde", token: dono.token, versao: v0 });
  assert.deepEqual(d.mudancas, [{ tabela: "clientes", id: 1, linha: { id: "1", nome: "Ailton", rota_id: "1", endereco: "", telefone: "", comodato_inicial_crystal: "",
    comodato_inicial_iaia: "", preco_crystal_centavos: "", preco_iaia_centavos: "", ativo: "" } }]);
  // atualiza a linha (não duplica) e cria coluna nova quando o app tem uma
  p.chamar({ acao: "gravar", token: dono.token, base: d.versao, mudancas: [{ tabela: "clientes", id: 1, linha: { nome: "Ailton Silva", quem_id: 1 } }] });
  assert.equal(p.linhas("clientes").length, 1);
  assert.equal(p.linhas("clientes")[0].nome, "Ailton Silva");
  assert.equal(p.linhas("clientes")[0].rota_id, "1");
  assert.equal(p.linhas("clientes")[0].quem_id, "1");
  assert.equal(p.chamar({ acao: "desde", token: dono.token, versao: -1 }).recarregar, true);
});

test("só o dono grava pessoas; o motorista entra sem senha; a foto do vale vai pro Drive", () => {
  const { p, dono } = nova();
  const hash = (pin) => require("node:crypto").createHash("sha256").update("fs:" + pin).digest("hex");
  let v = p.chamar({ acao: "tudo", token: dono.token }).versao;
  const ok = p.chamar({ acao: "gravar", token: dono.token, base: v, mudancas: [{ tabela: "pessoas", id: 2, linha: { nome: "Josué", papel: "motorista", rota_id: 1, pin_hash: "", ativo: 1 } }] });
  v = ok.versao;
  assert.deepEqual(p.chamar({ acao: "estado" }).pessoas.map((x) => [x.nome, x.rota]), [["Fábio", null], ["Josué", "Rota 1"]]);
  const josue = p.chamar({ acao: "entrar", pessoa_id: 2 });
  assert.equal(josue.pessoa.rota_id, 1);
  assert.match(p.chamar({ acao: "gravar", token: josue.token, base: v, mudancas: [{ tabela: "pessoas", id: 3, linha: { nome: "X", papel: "dono", pin_hash: hash("7777"), ativo: 1 } }] }).erro, /Só o dono/);
  // a financeira cadastrada pelo app (com o hash da senha padrão) entra com a senha; regravada sem o hash (veio da
  // planilha assim), a senha continua a mesma
  v = p.chamar({ acao: "gravar", token: dono.token, base: v, mudancas: [{ tabela: "pessoas", id: 3, linha: { nome: "Ana", papel: "financeiro", pin_hash: hash("fs2027"), ativo: 1 } }] }).versao;
  assert.match(p.chamar({ acao: "entrar", pessoa_id: 3 }).erro, /Digite a senha/);
  v = p.chamar({ acao: "gravar", token: dono.token, base: v, mudancas: [{ tabela: "pessoas", id: 3, linha: { nome: "Ana Souza", pin_hash: "" } }] }).versao;
  assert.equal(p.chamar({ acao: "entrar", pessoa_id: 3, senha: "fs2027" }).pessoa.nome, "Ana Souza");
  const foto = "data:image/jpeg;base64," + Buffer.from("jpeg de mentira").toString("base64");
  const g = p.chamar({ acao: "gravar", token: josue.token, base: v, mudancas: [{ tabela: "viagens", id: 1, linha: { rota_id: 1, data: "2026-03-10", placa: "ABC1D23", carga_conferida: 0 } },
    { tabela: "vales", id: 1, linha: { viagem_id: 1, tipo: "almoco", valor_centavos: 2500, foto } }] });
  assert.equal(g.ajustes[0].valor, "https://drive.google.com/thumbnail?id=foto1&sz=w1000");
  assert.equal(p.linhas("vales")[0].foto, g.ajustes[0].valor);
  assert.equal(p.fotos.length, 1);
  // desativado perde o acesso na hora
  v = g.versao;
  p.chamar({ acao: "gravar", token: dono.token, base: v, mudancas: [{ tabela: "pessoas", id: 2, linha: { ativo: 0 } }] });
  assert.equal(p.chamar({ acao: "tudo", token: josue.token }).entrar, true);
});

test("a edição à mão numa aba vira uma versão nova que os celulares buscam", () => {
  const { p, dono } = nova();
  const v = p.chamar({ acao: "tudo", token: dono.token }).versao;
  p.editar("rotas", 3, "nome", "Rota 3 — Boa Viagem");
  const d = p.chamar({ acao: "desde", token: dono.token, versao: v });
  assert.equal(d.versao, v + 1);
  assert.equal(d.mudancas[0].linha.nome, "Rota 3 — Boa Viagem");
});

test("na planilha, motorista não grava pedido de outra rota", () => {
  const { p, dono } = nova();
  let v = p.chamar({ acao: "tudo", token: dono.token }).versao;
  const pessoa = (id, nome, papel, rota_id) => ({ tabela: "pessoas", id, linha: { nome, papel, rota_id: rota_id || "", pin_hash: "", ativo: 1 } });
  v = p.chamar({ acao: "gravar", token: dono.token, base: v, mudancas: [pessoa(2, "Josué", "motorista", 1), pessoa(3, "Carlos", "conferente"),
    { tabela: "clientes", id: 1, linha: { nome: "Bar do Zé", rota_id: 2 } }, { tabela: "clientes", id: 2, linha: { nome: "Padaria", rota_id: 1 } }] }).versao;
  const josue = p.chamar({ acao: "entrar", pessoa_id: 2 }).token;
  const gravar = (token, mudancas) => p.chamar({ acao: "gravar", token, base: v, mudancas });
  const viagem = (id, rota_id, extra) => ({ tabela: "viagens", id, linha: Object.assign({ rota_id, data: "2026-03-10", placa: "ABC1D23", carga_conferida: 0 }, extra) });
  const pedido = (id, viagem_id, cliente_id) => ({ tabela: "pedidos", id, linha: { viagem_id, cliente_id, crystal: 2, total_centavos: 2400, forma: "dinheiro", situacao: "pago", criado_em: "2026-03-10T10:00:00Z" } });

  // a viagem e o pedido da rota 2, mandados pelo motorista da rota 1: nada entra (nem a viagem)
  assert.match(gravar(josue, [viagem(1, 2), pedido(1, 1, 1)]).erro, /motorista da Rota 1: só lança o que é da sua rota/);
  assert.equal(p.linhas("viagens").length, 0);
  assert.equal(p.linhas("pedidos").length, 0);
  // a viagem da rota 2 aberta pelo dono: o motorista da rota 1 não lança pedido nela
  v = gravar(dono.token, [viagem(1, 2)]).versao;
  assert.match(gravar(josue, [pedido(1, 1, 1)]).erro, /só lança o que é da sua rota/);
  // na rota dele, o pedido entra (com a viagem do dia no mesmo lote) e ele mesmo cancela o lançado errado
  let r = gravar(josue, [viagem(2, 1), pedido(2, 2, 2)]);
  assert.ok(r.ok, r.erro); v = r.versao;
  r = gravar(josue, [{ tabela: "pedidos", id: 2, linha: null }]);
  assert.ok(r.ok, r.erro); v = r.versao;
  assert.equal(p.linhas("pedidos").length, 0);
  // não mexe no pedido do dono na rota 2, nem apaga
  v = gravar(dono.token, [pedido(3, 1, 1)]).versao;
  assert.match(gravar(josue, [{ tabela: "pedidos", id: 3, linha: null }]).erro, /só lança o que é da sua rota/);
  assert.match(gravar(josue, [{ tabela: "pedidos", id: 3, linha: { viagem_id: 2 } }]).erro, /só lança o que é da sua rota/);
  // a carga, a conferência, o caixa e o recebimento não são do motorista
  assert.match(gravar(josue, [{ tabela: "viagens", id: 2, linha: { carga_conferida: 1, saida_crystal: 90 } }]).erro, /só lança o que é da sua rota/);
  assert.match(gravar(josue, [{ tabela: "recebimentos", id: 1, linha: { pedido_id: 3, valor_centavos: 100 } }]).erro, /dono ou do financeiro/);
  assert.match(gravar(josue, [{ tabela: "clientes", id: 1, linha: { rota_id: 1 } }]).erro, /só lança o que é da sua rota/);
  // depois da volta conferida, nem na rota dele
  v = gravar(dono.token, [{ tabela: "viagens", id: 2, linha: { conferida_em: "2026-03-10T18:00:00Z" } }]).versao;
  assert.match(gravar(josue, [pedido(4, 2, 2)]).erro, /só lança o que é da sua rota/);
  // o conferente só mexe nas viagens
  const conf = p.chamar({ acao: "entrar", pessoa_id: 3, senha: "fs2027" }).token;
  assert.match(gravar(conf, [pedido(4, 2, 2)]).erro, /O conferente só lança a carga/);
  r = gravar(conf, [{ tabela: "viagens", id: 1, linha: { carga_conferida: 1, saida_crystal: 90 } }]);
  assert.ok(r.ok, r.erro);
});
