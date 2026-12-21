// O acesso por papel: cada pessoa escolhe o nome dela na entrada e vê só o que é do papel dela (dono, financeiro,
// conferente, motorista — o motorista só a própria rota); o lançamento guarda quem fez (quem_id). As MESMAS regras no
// servidor, na demonstração e no modo planilha. Decisão do dono (loop.config.json → produto.decidido_pelo_dono.senha):
// dono, financeiro e conferente entram com a senha padrão "fs2027"; o motorista entra direto, sem senha. A senha não é
// guardada: só o hash (SHA-256 de "fs:" + senha), o mesmo que o Apps Script da planilha calcula (planilha/Codigo.gs).
(function (raiz) {
  "use strict";
  const Dominio = typeof module !== "undefined" && module.exports ? require("./dominio.js") : raiz.Dominio;
  const { Recusa } = Dominio.interno;

  const PAPEIS = [
    { id: "dono", nome: "Dono" }, { id: "financeiro", nome: "Financeiro" },
    { id: "conferente", nome: "Conferente de carga" }, { id: "motorista", nome: "Motorista" },
  ];
  const SENHA_PADRAO = "fs2027";
  const pedeSenha = (papel) => papel !== "motorista";
  const nomePapel = (id) => (PAPEIS.find((p) => p.id === id) || { nome: id }).nome.toLowerCase();


  // ── SHA-256 (síncrono: o domínio roda igual no Node e no navegador, sem crypto.subtle) ──────────
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
    0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f,
    0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70,
    0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function sha256(texto) {
    const bytes = Array.from(unescape(encodeURIComponent(texto)), (c) => c.charCodeAt(0));
    const bits = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (let i = 7; i >= 0; i--) bytes.push(i > 3 ? 0 : (bits >>> (i * 8)) & 0xff);
    const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < bytes.length; o += 64) {
      const w = new Array(64);
      for (let i = 0; i < 16; i++) w[i] = (bytes[o + i * 4] << 24) | (bytes[o + i * 4 + 1] << 16) | (bytes[o + i * 4 + 2] << 8) | bytes[o + i * 4 + 3];
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      [a, b, c, d, e, f, g, h].forEach((x, i) => { H[i] = (H[i] + x) | 0; });
    }
    return H.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
  }
  const hashDoPin = (pin) => sha256("fs:" + pin);

  // ── pessoas ─────────────────────────────────────────────────────────────────────
  const publica = (p) => p && { id: p.id, nome: p.nome, papel: p.papel, rota_id: p.rota_id == null ? null : p.rota_id, ativo: p.ativo ? 1 : 0,
    rota: p.rota || null };
  const COM_ROTA = "SELECT p.*, r.nome AS rota FROM pessoas p LEFT JOIN rotas r ON r.id = p.rota_id";
  function pessoaPorId(db, id) { return db.get(COM_ROTA + " WHERE p.id = ?", [Number(id)]); }

  function dadosValidos(db, c, atual) {
    const nome = String(c.nome != null ? c.nome : atual ? atual.nome : "").trim();
    if (nome.length < 2) throw new Recusa("Escreva o nome da pessoa (pelo menos 2 letras).");
    if (nome.length > 60) throw new Recusa("O nome passou de 60 letras: abrevie.");
    const papel = c.papel != null ? c.papel : atual ? atual.papel : "";
    if (!PAPEIS.some((p) => p.id === papel)) throw new Recusa("Escolha o papel da pessoa: dono, financeiro, conferente ou motorista.");
    let rotaId = null;
    if (papel === "motorista") {
      const r = c.rota_id != null && c.rota_id !== "" ? c.rota_id : atual ? atual.rota_id : null;
      if (!r) throw new Recusa("Escolha a rota do motorista.");
      rotaId = Dominio.interno.rotaOuRecusa(db, r).id;
    }
    return { nome, papel, rotaId };
  }

  function novaPessoa(db, c) {
    const { nome, papel, rotaId } = dadosValidos(db, c);
    db.run("INSERT INTO pessoas (nome, papel, rota_id, pin_hash, ativo, criado_em) VALUES (?, ?, ?, ?, 1, ?)",
      [nome, papel, rotaId, pedeSenha(papel) ? hashDoPin(SENHA_PADRAO) : "", new Date().toISOString()]);
    return { pessoa: publica(pessoaPorId(db, db.get("SELECT MAX(id) AS id FROM pessoas").id)) };
  }

  function mudarPessoa(db, id, c, quem) {
    const atual = pessoaPorId(db, id);
    if (!atual) throw new Recusa("Essa pessoa não existe.", 404);
    const { nome, papel, rotaId } = dadosValidos(db, c, atual);
    const ativo = c.ativo == null ? atual.ativo : (c.ativo === true || c.ativo === 1 || c.ativo === "1") ? 1 : 0;
    // o sistema nunca fica sem dono ativo: quem tira o último dono (ou a si mesmo) não consegue mais entrar pra desfazer
    const continuaDono = papel === "dono" && ativo;
    if (atual.papel === "dono" && atual.ativo && !continuaDono && db.get("SELECT COUNT(*) AS n FROM pessoas WHERE papel = 'dono' AND ativo = 1").n <= 1)
      throw new Recusa("Essa é a única pessoa com o papel de dono: cadastre outro dono antes de tirar este.", 409);
    if (quem && quem.id === atual.id && !ativo) throw new Recusa("Você não pode desativar a si mesmo: peça a outro dono.", 409);
    const hash = pedeSenha(papel) ? atual.pin_hash || hashDoPin(SENHA_PADRAO) : ""; // o motorista não tem senha
    db.run("UPDATE pessoas SET nome = ?, papel = ?, rota_id = ?, pin_hash = ?, ativo = ? WHERE id = ?", [nome, papel, rotaId, hash, ativo, atual.id]);
    return { pessoa: publica(pessoaPorId(db, atual.id)) };
  }

  // ── entrar ──────────────────────────────────────────────────────────────────────
  // quem pode aparecer na lista da entrada: só nome, papel e rota (nada de senha)
  const naEntrada = (db) => db.all(COM_ROTA + " WHERE p.ativo = 1 ORDER BY CASE p.papel WHEN 'dono' THEN 0 WHEN 'financeiro' THEN 1 WHEN 'conferente' THEN 2 ELSE 3 END, p.rota_id, p.nome").map(publica);
  // 5 senhas erradas seguidas travam a entrada por 1 minuto
  const TENTATIVAS = 5, ESPERA_MS = 60000;
  const erros = new WeakMap();
  function entrar(db, c) {
    const p = c.pessoa_id != null && c.pessoa_id !== "" ? pessoaPorId(db, c.pessoa_id) : null;
    if (!p || !p.ativo) throw new Recusa("Escolha o seu nome na lista pra entrar.");
    if (!pedeSenha(p.papel)) return { pessoa: publica(p) }; // o motorista entra direto (decisão do dono)
    const e = erros.get(db) || { n: 0, ate: 0 };
    if (e.ate > Date.now()) throw new Recusa("Muitas senhas erradas seguidas: espere 1 minuto e tente de novo.", 429);
    const senha = String(c.senha == null ? "" : c.senha).trim();
    if (!senha) throw new Recusa("Digite a senha.");
    if (hashDoPin(senha) !== (p.pin_hash || hashDoPin(SENHA_PADRAO))) {
      e.n += 1;
      if (e.n >= TENTATIVAS) { e.n = 0; e.ate = Date.now() + ESPERA_MS; }
      erros.set(db, e);
      throw new Recusa("Essa senha não confere. Confira e tente de novo.", 401);
    }
    erros.delete(db);
    return { pessoa: publica(p) };
  }

  // a primeira vez (ninguém cadastrado): quem chega dá o nome e vira o dono, com a senha padrão
  function primeiroAcesso(db, c) {
    if (db.get("SELECT COUNT(*) AS n FROM pessoas").n > 0) throw new Recusa("O primeiro acesso já foi feito: escolha o seu nome e entre.", 409);
    return novaPessoa(db, { nome: c.nome, papel: "dono" });
  }

  // ── quem pode o quê ─────────────────────────────────────────────────────────────
  const GESTAO = ["dono", "financeiro"];
  const daRota = (quem, rotaId) => quem.papel === "motorista" && quem.rota_id === Number(rotaId);
  const doCliente = (db, quem, clienteId) => {
    const c = db.get("SELECT rota_id FROM clientes WHERE id = ?", [Number(clienteId)]);
    return !c || daRota(quem, c.rota_id); // cliente que não existe: a regra responde "não existe"
  };
  const doPedido = (db, quem, pedidoId) => {
    const v = db.get("SELECT v.rota_id FROM pedidos p JOIN viagens v ON v.id = p.viagem_id WHERE p.id = ?", [Number(pedidoId)]);
    return !v || daRota(quem, v.rota_id);
  };
  // [método, caminho, papéis que podem, (opcional) o motorista pode quando…]
  const REGRAS = [
    ["GET", /^\/api\/acesso$/, "todos"], ["POST", /^\/api\/entrar$/, "todos"], ["POST", /^\/api\/primeiro-acesso$/, "todos"],
    ["GET", /^\/api\/eu$/, "logado"],
    ["GET", /^\/api\/produtos$/, "logado"],
    ["GET", /^\/api\/rotas$/, "logado"],
    ["GET", /^\/api\/rotas\/(\d+)\/dia$/, ["dono", "financeiro", "conferente"], (db, q, m) => daRota(q, m[1])],
    ["POST", /^\/api\/rotas\/(\d+)\/carga$/, ["dono", "conferente"]],
    ["POST", /^\/api\/rotas\/(\d+)\/conferencia$/, ["dono", "conferente"]],
    ["POST", /^\/api\/rotas\/(\d+)\/pedidos$/, ["dono"], (db, q, m) => daRota(q, m[1])],
    ["POST", /^\/api\/rotas\/(\d+)\/vales$/, ["dono"], (db, q, m) => daRota(q, m[1])],
    ["POST", /^\/api\/pedidos\/(\d+)\/cancelar$/, ["dono"], (db, q, m) => doPedido(db, q, m[1])],
    ["POST", /^\/api\/rotas\/(\d+)\/fechamento$/, GESTAO],
    ["GET", /^\/api\/clientes\/(\d+)$/, ["dono", "financeiro", "conferente"], (db, q, m) => doCliente(db, q, m[1])],
    ["POST", /^\/api\/clientes$/, GESTAO, (db, q, m, c) => daRota(q, c.rota_id)],
    // a gestão (o caixa da empresa): só o dono e o financeiro
    ["GET", /^\/api\/clientes$/, GESTAO], ["POST", /^\/api\/clientes\/(\d+)$/, GESTAO],
    ["GET", /^\/api\/pendencias$/, GESTAO], ["POST", /^\/api\/pedidos\/(\d+)\/recebimento$/, GESTAO],
    ["POST", /^\/api\/pedidos\/(\d+)\/confirmar-pix$/, GESTAO], ["POST", /^\/api\/pedidos\/(\d+)\/pix-nao-caiu$/, GESTAO],
    ["GET", /^\/api\/despesas$/, GESTAO], ["POST", /^\/api\/despesas$/, GESTAO], ["POST", /^\/api\/despesas\/(\d+)\/pagamento$/, GESTAO],
    ["GET", /^\/api\/resultado$/, GESTAO], ["GET", /^\/api\/desempenho\/(rotas|clientes)$/, GESTAO],
    // as pessoas: só o dono (o que não está nesta lista também é só do dono)
  ];
  const lista = (ps) => { const n = ps.map(nomePapel); return n.length > 1 ? n.slice(0, -1).join(", do ") + " e do " + n[n.length - 1] : n[0]; };

  // a pessoa da sessão, lida de novo a cada chamada: quem foi desativado perde o acesso na hora
  function resolver(db, sessao) {
    if (!sessao || !sessao.pessoa_id) return null;
    const p = pessoaPorId(db, sessao.pessoa_id);
    return p && p.ativo ? publica(p) : null;
  }
  // devolve null (pode) ou a resposta de recusa, com a frase inteira
  function autorizar(db, quem, metodo, caminho, m, corpo) {
    const r = REGRAS.find(([met, padrao]) => met === metodo && padrao.test(caminho));
    if (r && r[2] === "todos") return null;
    if (!quem) return { status: 401, corpo: { erro: "Entre no sistema pra continuar: escolha o seu nome na entrada.", entrar: true } };
    if (r && r[2] === "logado") return null;
    const papeis = r ? r[2] : ["dono"]; // o que não está na lista é só do dono
    if (papeis.includes(quem.papel)) return null;
    if (r && r[3] && quem.papel === "motorista") {
      if (r[3](db, quem, caminho.match(r[1]), corpo || {})) return null;
      if (!papeis.includes("motorista")) {
        const rota = db.get("SELECT nome FROM rotas WHERE id = ?", [quem.rota_id]);
        return { status: 403, corpo: { erro: `Você é motorista da ${rota ? rota.nome : "sua rota"}: só vê e lança o que é da sua rota.` } };
      }
    }
    return { status: 403, corpo: { erro: `Essa parte do sistema é só do ${lista(papeis)}: você entrou como ${nomePapel(quem.papel)} (${quem.nome}).` } };
  }

  // a demonstração: uma pessoa de cada papel e um motorista por rota
  function semear(db) {
    if (db.get("SELECT COUNT(*) AS n FROM pessoas").n) return;
    novaPessoa(db, { nome: "Dono", papel: "dono" });
    novaPessoa(db, { nome: "Ana (financeiro)", papel: "financeiro" });
    novaPessoa(db, { nome: "Carlos (conferente)", papel: "conferente" });
    db.all("SELECT id, motorista FROM rotas ORDER BY id").forEach((r) => novaPessoa(db, { nome: r.motorista, papel: "motorista", rota_id: r.id }));
  }

  Dominio.Acesso = { PAPEIS, SENHA_PADRAO, pedeSenha, hashDoPin, sha256, nomePapel };
  Dominio.estender({
    // quem lançou: cada lançamento guarda o id da pessoa que estava no sistema
    colunas: [["pedidos", "quem_id", "INTEGER"], ["vales", "quem_id", "INTEGER"], ["fechamentos", "quem_id", "INTEGER"],
      ["recebimentos", "quem_id", "INTEGER"], ["viagens", "carga_quem_id", "INTEGER"], ["viagens", "conferida_quem_id", "INTEGER"],
      ["clientes", "quem_id", "INTEGER"]],
    semear,
    acesso: { resolver, autorizar },
    rotas: [
      ["GET", /^\/api\/acesso$/, (db) => ({ primeiro_acesso: db.get("SELECT COUNT(*) AS n FROM pessoas").n === 0, pessoas: naEntrada(db) })],
      ["POST", /^\/api\/entrar$/, (db, m, q, c) => entrar(db, c)],
      ["POST", /^\/api\/primeiro-acesso$/, (db, m, q, c) => primeiroAcesso(db, c), 201],
      ["GET", /^\/api\/eu$/, (db, m, q, c, quem) => ({ pessoa: quem })],
      ["GET", /^\/api\/pessoas$/, (db) => ({ papeis: PAPEIS, pessoas: db.all(COM_ROTA + " ORDER BY p.ativo DESC, CASE p.papel WHEN 'dono' THEN 0 WHEN 'financeiro' THEN 1 WHEN 'conferente' THEN 2 ELSE 3 END, p.rota_id, p.nome").map(publica) })],
      ["POST", /^\/api\/pessoas$/, (db, m, q, c) => novaPessoa(db, c), 201],
      ["POST", /^\/api\/pessoas\/(\d+)$/, (db, m, q, c, quem) => mudarPessoa(db, m[1], c, quem)],
    ],
  });
  if (typeof module !== "undefined" && module.exports) module.exports = Dominio;
})(typeof self !== "undefined" ? self : this);
