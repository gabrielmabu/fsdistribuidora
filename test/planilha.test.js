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
    comodato_inicial_iaia: "", preco_crystal_centavos: "", preco_iaia_centavos: "" } }]);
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
  const g = p.chamar({ acao: "gravar", token: josue.token, base: v, mudancas: [{ tabela: "vales", id: 1, linha: { viagem_id: 1, tipo: "almoco", valor_centavos: 2500, foto } }] });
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
