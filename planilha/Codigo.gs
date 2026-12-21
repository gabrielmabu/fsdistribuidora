/**
 * F.S. Distribuidora — o banco de dados na planilha Google.
 *
 * Cole este arquivo em Extensões › Apps Script da planilha, rode "configurar" uma vez e implante como
 * App da Web (Executar como: você; Quem pode acessar: qualquer pessoa). O passo a passo está em
 * docs/planilha.md, no repositório.
 *
 * Como funciona: cada aba é uma tabela do app (a primeira coluna é o id; a linha 1, os nomes das colunas). O app
 * (no GitHub Pages) carrega as abas, roda as regras no navegador e manda pra cá só as linhas que mudaram. Cada
 * gravação ganha um número de versão (aba _log): quem gravou com a versão velha recebe "conflito", busca o que
 * mudou e refaz — assim dois celulares nunca gravam por cima um do outro. A senha não é guardada: só o hash.
 *
 * Entrada (decisão do dono): cada pessoa escolhe o nome; dono, financeiro e conferente com a senha padrão "fs2027",
 * o motorista entra direto.
 */

var TABELAS = ["produtos", "rotas", "clientes", "pessoas", "viagens", "pedidos", "vales", "fechamentos", "recebimentos", "despesas"];
var VALIDADE_TOKEN_DIAS = 30;
var TENTATIVAS = 5, ESPERA_MS = 60000;
var MAX_ATRASO = 500; // versões: mais que isso atrás, o app recarrega tudo
var PASTA_FOTOS = "F.S. Distribuidora — comprovantes dos vales";

// ── a porta de entrada ──────────────────────────────────────────────────────────
function doGet() {
  garantirConfigurado_();
  return json_({ ok: true, app: "F.S. Distribuidora", versao: versao_() });
}
// a primeira chamada ao app da Web (o dono abrindo o endereço pra autorizar) já deixa a planilha pronta
function garantirConfigurado_() {
  if (PropertiesService.getScriptProperties().getProperty("VERSAO") == null) configurar();
  // uma correção de dados que o dono mandou aplicar (ex.: os preços das bases antigas) vem num arquivo à parte, que
  // não entra no repositório porque tem nome de cliente; ela mesma cuida de rodar uma vez só
  if (typeof correcoes_ === "function") correcoes_();
}

function doPost(e) {
  var pedido;
  try { pedido = JSON.parse((e && e.postData && e.postData.contents) || "{}"); }
  catch (x) { return json_({ erro: "O pedido chegou quebrado. Tente de novo." }); }
  try { garantirConfigurado_(); return json_(atender_(pedido)); }
  catch (x) {
    if (x && x.frase) return json_(x.resposta || { erro: x.frase });
    return json_({ erro: "A planilha não conseguiu responder agora. Tente de novo em instantes." });
  }
}

function atender_(p) {
  switch (p.acao) {
    case "estado": return estado_();
    case "entrar": return entrar_(p.pessoa_id, p.senha);
    case "primeiro-acesso": return primeiroAcesso_(p.nome);
    case "tudo": quem_(p.token); return tudo_();
    case "desde": quem_(p.token); return desde_(Number(p.versao));
    case "gravar": return gravar_(quem_(p.token), Number(p.base), p.mudancas || []);
    default: throw recusa_("Esse pedido não existe na planilha da F.S. Distribuidora.");
  }
}

function recusa_(frase, resposta) { return { frase: frase, resposta: resposta }; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// ── configurar (roda sozinho na primeira chamada; dá pra rodar no editor também) ─────────────────────────────────────────
function configurar() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var CABECALHOS = {
    produtos: ["id", "nome", "preco_centavos"],
    rotas: ["id", "nome", "placa", "motorista"],
    clientes: ["id", "nome", "rota_id", "endereco", "telefone", "comodato_inicial_crystal", "comodato_inicial_iaia", "preco_crystal_centavos", "preco_iaia_centavos", "ativo"],
    pessoas: ["id", "nome", "papel", "rota_id", "pin_hash", "ativo", "criado_em"],
  };
  TABELAS.concat(["_log"]).forEach(function (t) {
    var aba = ss.getSheetByName(t) || ss.insertSheet(t);
    aba.getRange(1, 1, aba.getMaxRows(), Math.max(aba.getMaxColumns(), 30)).setNumberFormat("@");
    if (aba.getLastRow() === 0) {
      var cab = t === "_log" ? ["versao", "mudancas", "quando", "quem"] : (CABECALHOS[t] || ["id"]);
      aba.getRange(1, 1, 1, cab.length).setValues([cab]);
      aba.setFrozenRows(1);
    }
  });
  if (linhas_("produtos").length === 0) {
    acrescentar_("produtos", { id: "crystal", nome: "Crystal 20L", preco_centavos: 760 });
    acrescentar_("produtos", { id: "iaia", nome: "Iaiá 20L", preco_centavos: 450 });
  }
  if (linhas_("rotas").length === 0) {
    for (var i = 1; i <= 7; i++) acrescentar_("rotas", { id: i, nome: "Rota " + i, placa: "ABC-1D2" + (i % 10), motorista: "Motorista " + i });
  }
  segredo_();
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty("VERSAO")) props.setProperty("VERSAO", "0");
  return "Planilha pronta: as abas existem e o segredo dos tokens foi criado.";
}

// ── pessoas, senha e token ────────────────────────────────────────────────────────
var SENHA_PADRAO = "fs2027";
function pedeSenha_(papel) { return papel !== "motorista"; }
function hashDoPin_(pin) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, "fs:" + pin, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ((b + 256) % 256 + 0x100).toString(16).slice(1); }).join("");
}
function segredo_() {
  var props = PropertiesService.getScriptProperties();
  var s = props.getProperty("SEGREDO");
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty("SEGREDO", s); }
  return s;
}
function assinar_(texto) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(texto, segredo_())).replace(/=+$/, "");
}
function token_(pessoa) {
  var corpo = pessoa.id + "." + (Date.now() + VALIDADE_TOKEN_DIAS * 86400000);
  return corpo + "." + assinar_(corpo);
}
// a pessoa do token, lida de novo na aba: quem foi desativado perde o acesso na hora
function quem_(token) {
  var frase = "Entre no sistema de novo: escolha o seu nome na entrada.";
  var sair = recusa_(frase, { erro: frase, entrar: true });
  var partes = String(token || "").split(".");
  if (partes.length !== 3 || assinar_(partes[0] + "." + partes[1]) !== partes[2] || Number(partes[1]) < Date.now()) throw sair;
  var p = buscar_("pessoas", partes[0]);
  if (!p || String(p.ativo) !== "1") throw sair;
  return p;
}
function publica_(p) {
  return { id: Number(p.id), nome: p.nome, papel: p.papel, rota_id: p.rota_id === "" || p.rota_id == null ? null : Number(p.rota_id), ativo: 1 };
}
// a lista da entrada: só nome, papel e rota de quem está ativo (nada de senha)
function estado_() {
  var pessoas = linhas_("pessoas");
  var rotas = {}; linhas_("rotas").forEach(function (r) { rotas[String(r.id)] = r.nome; });
  var ordem = { dono: 0, financeiro: 1, conferente: 2, motorista: 3 };
  var lista = pessoas.filter(function (x) { return String(x.ativo) === "1"; }).map(function (x) {
    var o = publica_(x); o.rota = o.rota_id != null ? rotas[String(o.rota_id)] || null : null; return o;
  }).sort(function (a, b) { return (ordem[a.papel] - ordem[b.papel]) || ((a.rota_id || 0) - (b.rota_id || 0)) || (a.nome < b.nome ? -1 : 1); });
  return { primeiro_acesso: pessoas.length === 0, pessoas: lista };
}
function entrar_(pessoaId, senha) {
  var p = pessoaId == null || pessoaId === "" ? null : buscar_("pessoas", pessoaId);
  if (!p || String(p.ativo) !== "1") throw recusa_("Escolha o seu nome na lista pra entrar.");
  if (!pedeSenha_(p.papel)) return { token: token_(p), pessoa: publica_(p) }; // o motorista entra direto
  var props = PropertiesService.getScriptProperties();
  if (Number(props.getProperty("BLOQUEIO") || 0) > Date.now()) throw recusa_("Muitas senhas erradas seguidas: espere 1 minuto e tente de novo.");
  senha = String(senha == null ? "" : senha).trim();
  if (!senha) throw recusa_("Digite a senha.");
  if (hashDoPin_(senha) !== (p.pin_hash || hashDoPin_(SENHA_PADRAO))) {
    var erros = Number(props.getProperty("ERROS") || 0) + 1;
    if (erros >= TENTATIVAS) { erros = 0; props.setProperty("BLOQUEIO", String(Date.now() + ESPERA_MS)); }
    props.setProperty("ERROS", String(erros));
    throw recusa_("Essa senha não confere. Confira e tente de novo.");
  }
  props.setProperty("ERROS", "0");
  return { token: token_(p), pessoa: publica_(p) };
}
function primeiroAcesso_(nome) {
  var trava = LockService.getScriptLock(); trava.waitLock(20000);
  try {
    if (linhas_("pessoas").length) throw recusa_("O primeiro acesso já foi feito: escolha o seu nome e entre.");
    nome = String(nome || "").trim();
    if (nome.length < 2) throw recusa_("Escreva o seu nome (pelo menos 2 letras).");
    var p = { id: 1, nome: nome, papel: "dono", rota_id: "", pin_hash: hashDoPin_(SENHA_PADRAO), ativo: 1, criado_em: new Date().toISOString() };
    acrescentar_("pessoas", p);
    registrar_([["pessoas", 1]], "primeiro acesso");
    return { token: token_(p), pessoa: publica_(p) };
  } finally { trava.releaseLock(); }
}

// ── ler ─────────────────────────────────────────────────────────────────────────
function aba_(t) { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(t); }
function cabecalho_(aba) {
  if (aba.getLastRow() === 0 || aba.getLastColumn() === 0) return [];
  return aba.getRange(1, 1, 1, aba.getLastColumn()).getDisplayValues()[0].map(function (c) { return String(c).trim(); });
}
function linhas_(t) {
  var aba = aba_(t);
  if (!aba || aba.getLastRow() < 2) return [];
  var cab = cabecalho_(aba);
  return aba.getRange(2, 1, aba.getLastRow() - 1, cab.length).getDisplayValues()
    .filter(function (l) { return String(l[0]).trim() !== ""; })
    .map(function (l) { var o = {}; cab.forEach(function (c, i) { if (c) o[c] = l[i]; }); return o; });
}
function linhaDoId_(aba, id) {
  if (aba.getLastRow() < 2) return 0;
  var achou = aba.getRange(2, 1, aba.getLastRow() - 1, 1).createTextFinder(String(id)).matchEntireCell(true).findNext();
  return achou ? achou.getRow() : 0;
}
function buscar_(t, id) {
  var aba = aba_(t);
  if (!aba) return null;
  var n = linhaDoId_(aba, id);
  if (!n) return null;
  var cab = cabecalho_(aba), l = aba.getRange(n, 1, 1, cab.length).getDisplayValues()[0], o = {};
  cab.forEach(function (c, i) { if (c) o[c] = l[i]; });
  return o;
}
// o hash da senha nunca sai da planilha
function semSegredo_(t, o) { if (t === "pessoas" && o) o.pin_hash = ""; return o; }
function versao_() { return Number(PropertiesService.getScriptProperties().getProperty("VERSAO") || 0); }

function tudo_() {
  var tabelas = {};
  TABELAS.forEach(function (t) {
    var aba = aba_(t);
    if (!aba || aba.getLastRow() === 0) return;
    tabelas[t] = linhas_(t).map(function (o) { return semSegredo_(t, o); });
  });
  return { versao: versao_(), tabelas: tabelas };
}

function desde_(base) {
  var v = versao_();
  if (!(base >= 0) || base > v || v - base > MAX_ATRASO) return { recarregar: true, versao: v };
  if (base === v) return { versao: v, mudancas: [] };
  var log = aba_("_log"), vistos = {}, mudancas = [];
  log.getRange(base + 2, 2, v - base, 1).getDisplayValues().forEach(function (l) {
    JSON.parse(l[0] || "[]").forEach(function (m) {
      var k = m[0] + "#" + m[1];
      if (vistos[k]) return;
      vistos[k] = true;
      mudancas.push({ tabela: m[0], id: m[1], linha: semSegredo_(m[0], buscar_(m[0], m[1])) });
    });
  });
  return { versao: v, mudancas: mudancas };
}

// ── gravar ──────────────────────────────────────────────────────────────────────
function valor_(v) { return v === null || v === undefined ? "" : String(v); }
function garantirColunas_(aba, campos) {
  var cab = cabecalho_(aba);
  if (!cab.length) { cab = ["id"]; aba.getRange(1, 1).setValue("id"); }
  var faltam = campos.filter(function (c) { return cab.indexOf(c) < 0; });
  if (faltam.length) {
    aba.getRange(1, cab.length + 1, aba.getMaxRows(), faltam.length).setNumberFormat("@");
    aba.getRange(1, cab.length + 1, 1, faltam.length).setValues([faltam]);
    cab = cab.concat(faltam);
  }
  return cab;
}
function acrescentar_(t, o) {
  var aba = aba_(t) || SpreadsheetApp.getActiveSpreadsheet().insertSheet(t);
  var cab = garantirColunas_(aba, Object.keys(o));
  var n = aba.getLastRow() + 1;
  var faixa = aba.getRange(n, 1, 1, cab.length);
  faixa.setNumberFormat("@");
  faixa.setValues([cab.map(function (c) { return valor_(o[c]); })]);
}
function regravar_(aba, n, o) {
  var cab = garantirColunas_(aba, Object.keys(o));
  var atual = aba.getRange(n, 1, 1, cab.length).getDisplayValues()[0];
  aba.getRange(n, 1, 1, cab.length).setValues([cab.map(function (c, i) { return c in o ? valor_(o[c]) : atual[i]; })]);
}
function registrar_(pares, quem) {
  var props = PropertiesService.getScriptProperties();
  var v = versao_() + 1;
  var log = aba_("_log") || SpreadsheetApp.getActiveSpreadsheet().insertSheet("_log");
  if (log.getLastRow() === 0) log.getRange(1, 1, 1, 4).setValues([["versao", "mudancas", "quando", "quem"]]);
  // a linha da versão v é a v + 1 (a 1 é o cabeçalho): o "desde" lê direto, sem procurar
  log.getRange(v + 1, 1, 1, 4).setNumberFormat("@").setValues([[String(v), JSON.stringify(pares), new Date().toISOString(), quem]]);
  props.setProperty("VERSAO", String(v));
  return v;
}

// a foto do comprovante (data:image…) vai pro Drive; a célula guarda o endereço da miniatura
function guardarFoto_(dataUrl, nome) {
  var m = /^data:(image\/(jpeg|png|webp));base64,(.+)$/.exec(dataUrl);
  if (!m) throw recusa_("A foto do comprovante não é uma imagem que a planilha consiga guardar: tire a foto de novo.");
  var pastas = DriveApp.getFoldersByName(PASTA_FOTOS);
  var pasta = pastas.hasNext() ? pastas.next() : DriveApp.createFolder(PASTA_FOTOS);
  var arq = pasta.createFile(Utilities.newBlob(Utilities.base64Decode(m[3]), m[1], nome));
  arq.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return "https://drive.google.com/thumbnail?id=" + arq.getId() + "&sz=w1000";
}

// quem grava o quê: as mesmas regras do app (public/shared/acesso.js), conferidas de novo aqui, porque o celular pode
// mandar qualquer lote. O dono grava tudo; o financeiro, tudo menos pessoas, rotas e preços da tabela; o conferente, só
// as viagens (a carga e a volta); o motorista, só o que é da rota dele: o pedido e o vale do dia (antes da conferência
// da volta), o cancelamento do pedido lançado errado, a viagem do dia e o cliente novo.
var SO_DONO = { pessoas: "Só o dono cadastra as pessoas.", rotas: "Só o dono muda as rotas e os preços da tabela.",
  produtos: "Só o dono muda as rotas e os preços da tabela." };
function podeGravar_(quem, m, lote) {
  if (TABELAS.indexOf(m.tabela) < 0) throw recusa_("A tabela " + m.tabela + " não é do app.");
  var papel = quem.papel;
  if (papel === "dono") return;
  if (SO_DONO[m.tabela]) throw recusa_(SO_DONO[m.tabela]);
  if (papel === "financeiro") return;
  if (papel === "conferente") {
    if (m.tabela === "viagens" && m.linha) return;
    throw recusa_("O conferente só lança a carga e a conferência da volta: isso é do dono ou do financeiro.");
  }
  if (papel !== "motorista") throw recusa_("Essa pessoa não tem um papel que grava na planilha: fale com o dono.");
  var rota = Number(quem.rota_id), nomeRota = (buscar_("rotas", rota) || {}).nome || "sua rota";
  var fora = recusa_("Você é motorista da " + nomeRota + ": só lança o que é da sua rota.");
  var atual = buscar_(m.tabela, m.id);
  var misturar = function (a, b) { var r = {}; [a, b].forEach(function (o) { Object.keys(o || {}).forEach(function (k) { r[k] = o[k]; }); }); return r; };
  var junto = function (o) { return misturar(atual, o); };
  // a viagem pode estar chegando no mesmo lote (o primeiro pedido do dia cria a viagem)
  var viagem = function (id) {
    var v = buscar_("viagens", id);
    for (var i = 0; i < lote.length; i++) if (lote[i].tabela === "viagens" && String(lote[i].id) === String(id) && lote[i].linha) return misturar(v, lote[i].linha);
    return v;
  };
  var daRota = function (v) { return v && Number(v.rota_id) === rota; };
  var aberta = function (v) { return daRota(v) && !v.conferida_em; };
  if (m.tabela === "viagens") {
    // o motorista só abre a viagem do dia da rota dele; a carga e a conferência são do conferente
    if (atual || !m.linha || !daRota(m.linha) || m.linha.conferida_em || Number(m.linha.carga_conferida || 0)) throw fora;
    return;
  }
  if (m.tabela === "pedidos" || m.tabela === "vales") {
    var antes = atual ? viagem(atual.viagem_id) : null;
    if (atual && !aberta(antes)) throw fora;
    if (m.linha && !aberta(viagem(junto(m.linha).viagem_id))) throw fora;
    if (!m.linha && m.tabela === "vales") throw fora;
    return;
  }
  if (m.tabela === "clientes") {
    if (atual || !m.linha || Number(m.linha.rota_id) !== rota) throw fora;
    return;
  }
  throw recusa_("Isso é do dono ou do financeiro: você entrou como motorista.");
}

function gravar_(quem, base, mudancas) {
  var trava = LockService.getScriptLock(); trava.waitLock(25000);
  try {
    var v = versao_();
    if (base !== v) return { conflito: true, versao: v };
    var pares = [], ajustes = [];
    // confere tudo antes de gravar a primeira linha: ou entra o lote inteiro, ou nada
    mudancas.forEach(function (m) { podeGravar_(quem, m, mudancas); });
    mudancas.forEach(function (m) {
      var aba = aba_(m.tabela) || SpreadsheetApp.getActiveSpreadsheet().insertSheet(m.tabela);
      var n = linhaDoId_(aba, m.id);
      if (!m.linha) { if (n) aba.deleteRow(n); pares.push([m.tabela, m.id]); return; }
      var o = {};
      Object.keys(m.linha).forEach(function (k) { o[k] = m.linha[k]; });
      o.id = m.id;
      if (m.tabela === "pessoas") {
        if (!o.pin_hash) delete o.pin_hash; // a pessoa veio da planilha sem o hash: a senha continua a mesma
      }
      if (m.tabela === "vales" && /^data:image\//.test(String(o.foto || ""))) {
        o.foto = guardarFoto_(o.foto, "vale-" + m.id + ".jpg");
        ajustes.push({ tabela: "vales", id: m.id, campo: "foto", valor: o.foto });
      }
      if (n) regravar_(aba, n, o); else acrescentar_(m.tabela, o);
      pares.push([m.tabela, m.id]);
    });
    var nova = pares.length ? registrar_(pares, quem.nome) : v;
    return { ok: true, versao: nova, ajustes: ajustes };
  } finally { trava.releaseLock(); }
}

// quem edita uma aba à mão (o dono acertando um preço, a rota de um cliente…): a edição vira uma versão nova, e os
// celulares buscam a linha na próxima conversa com a planilha
function onEdit(e) {
  try {
    var aba = e.range.getSheet(), t = aba.getName();
    if (TABELAS.indexOf(t) < 0) return;
    var ids = aba.getRange(e.range.getRow(), 1, e.range.getNumRows(), 1).getDisplayValues()
      .map(function (l) { return l[0]; }).filter(function (id) { return id && id !== "id"; });
    if (!ids.length) return;
    var trava = LockService.getScriptLock(); trava.waitLock(20000);
    try { registrar_(ids.map(function (id) { return [t, isNaN(Number(id)) ? id : Number(id)]; }), "edição na planilha"); }
    finally { trava.releaseLock(); }
  } catch (x) { /* a edição à mão nunca é bloqueada; no pior caso, os celulares veem ao recarregar */ }
}
