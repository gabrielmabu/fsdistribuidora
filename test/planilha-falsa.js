"use strict";
// Uma planilha Google de mentira pra testar o planilha/Codigo.gs DE VERDADE no Node: o mesmo arquivo roda num vm com
// SpreadsheetApp, PropertiesService, LockService, Utilities, ContentService e DriveApp falsos (só o que o script usa),
// e um servidor HTTP responde como o App da Web (POST com o corpo em texto, CORS aberto como o do Google).
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");

function criarPlanilha() {
  const abas = new Map(); // nome → matriz de textos (linha 0 = cabeçalho)
  const fotos = [];
  function aba(nome) {
    const m = abas.get(nome);
    const faixa = (r, c, nr, nc) => ({
      getDisplayValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => {
        const l = m[r - 1 + i]; const v = l ? l[c - 1 + j] : ""; return v == null ? "" : String(v); })),
      setValues(vals) {
        vals.forEach((l, i) => { while (m.length < r + i) m.push([]); l.forEach((v, j) => { m[r - 1 + i][c - 1 + j] = v == null ? "" : String(v); }); });
        return this;
      },
      setValue(v) { return this.setValues([[v]]); },
      setNumberFormat() { return this; },
      getRow: () => r, getNumRows: () => nr, getSheet: () => api,
      createTextFinder(txt) {
        let fim = false;
        return { matchEntireCell() { fim = true; return this; },
          findNext() {
            for (let i = 0; i < nr; i++) { const v = String((m[r - 1 + i] || [])[c - 1] ?? ""); if (fim ? v === txt : v.includes(txt)) return faixa(r + i, c, 1, 1); }
            return null;
          } };
      },
    });
    const api = {
      getName: () => nome,
      getLastRow: () => { let n = m.length; while (n && !(m[n - 1] || []).some((v) => v !== "" && v != null)) n--; return n; },
      getLastColumn: () => Math.max(0, ...m.map((l) => { let n = l.length; while (n && (l[n - 1] === "" || l[n - 1] == null)) n--; return n; })),
      getMaxRows: () => Math.max(1000, m.length), getMaxColumns: () => 30,
      getRange: (r, c, nr, nc) => faixa(r, c || 1, nr || 1, nc || 1),
      deleteRow: (n) => { m.splice(n - 1, 1); },
      setFrozenRows() {},
    };
    return api;
  }
  const ss = {
    getSheetByName: (n) => (abas.has(n) ? aba(n) : null),
    insertSheet: (n) => { abas.set(n, []); return aba(n); },
  };
  const props = new Map();
  const ctx = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ss },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (props.has(k) ? props.get(k) : null), setProperty: (k, v) => props.set(k, String(v)) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (t) => ({ texto: t, setMimeType() { return this; } }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: "sha256" }, Charset: { UTF_8: "utf8" },
      computeDigest: (alg, txt) => [...crypto.createHash("sha256").update(txt, "utf8").digest()].map((b) => (b > 127 ? b - 256 : b)),
      computeHmacSha256Signature: (txt, seg) => [...crypto.createHmac("sha256", seg).update(txt).digest()],
      base64EncodeWebSafe: (bytes) => Buffer.from(bytes.map((b) => (b + 256) % 256)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_"),
      base64Decode: (s) => [...Buffer.from(s, "base64")],
      newBlob: (bytes, tipo, nome) => ({ bytes, tipo, nome }),
      getUuid: () => crypto.randomUUID(),
    },
    DriveApp: {
      Access: { ANYONE_WITH_LINK: "link" }, Permission: { VIEW: "ver" },
      getFoldersByName: () => ({ hasNext: () => false }),
      createFolder: () => ({ createFile: (blob) => { fotos.push(blob); const id = "foto" + fotos.length; return { setSharing() {}, getId: () => id }; } }),
    },
    JSON, Date, Number, String, Object, Math, isNaN,
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "planilha", "Codigo.gs"), "utf8"), ctx, { filename: "Codigo.gs" });
  const chamar = (corpo) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(corpo) } }).texto);
  // uma aba como lista de objetos (pra o teste conferir o que ficou gravado)
  const linhas = (nome) => { const m = abas.get(nome) || []; return m.slice(1).filter((l) => l[0]).map((l) => Object.fromEntries(m[0].map((c, i) => [c, l[i] ?? ""]))); };
  // o dono escrevendo direto numa aba (como no Google Planilhas), com o onEdit
  function editar(nome, linha, coluna, valor) {
    const m = abas.get(nome); const j = m[0].indexOf(coluna);
    m[linha][j] = String(valor);
    ctx.onEdit({ range: aba(nome).getRange(linha + 1, j + 1, 1, 1) });
  }
  function preencher(nome, cab, dados) { abas.set(nome, [cab.slice(), ...dados.map((o) => cab.map((c) => (o[c] == null ? "" : String(o[c]))))]); }
  return { ctx, chamar, linhas, editar, preencher, fotos, configurar: () => ctx.configurar(), abas };
}

// o App da Web: POST em texto, resposta JSON, CORS aberto
function servir(planilha, express) {
  const app = express();
  app.use(express.text({ type: "*/*", limit: "5mb" }));
  app.use((req, res, next) => { res.set("Access-Control-Allow-Origin", "*"); next(); });
  app.post("/macros/s/teste/exec", (req, res) => res.json(JSON.parse(planilha.ctx.doPost({ postData: { contents: req.body } }).texto)));
  return app;
}

module.exports = { criarPlanilha, servir };
