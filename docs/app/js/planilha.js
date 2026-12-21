// O modo planilha: o banco mora numa planilha Google (planilha/Codigo.gs, implantado como App da Web) e o app roda
// no GitHub Pages, sem servidor. As regras são as mesmas (public/shared/): o navegador carrega as abas num SQLite em
// WebAssembly, roda o pedido aqui e manda pra planilha só as linhas que mudaram, com o número da versão em que se
// baseou. Se outro celular gravou antes (conflito), busca o que mudou, desfaz e refaz — ninguém grava por cima.
(function () {
  "use strict";
  const CHAVE_URL = "fs-planilha-url";
  const CHAVE_GUARDADOS = "fs-pedidos-guardados";
  const FRESCO_MS = 15000; // antes de ler, busca o que os outros celulares gravaram se a última conversa passou disso
  let db = null, versao = 0, ultimaConversa = 0, fila = Promise.resolve();

  const url = () => localStorage.getItem(CHAVE_URL) || window.PLANILHA_URL || "";
  function conectar(endereco) {
    const e = String(endereco || "").trim();
    if (!/^https:\/\/script\.google(usercontent)?\.com\/.+\/exec$/.test(e))
      throw new Error("Esse endereço não é o do app da planilha: ele começa com https://script.google.com/ e termina com /exec.");
    localStorage.setItem(CHAVE_URL, e);
    db = null;
  }

  async function conversar(acao, dados) {
    if (!url()) { const e = new Error("Este aparelho ainda não está ligado à planilha."); e.conectar = true; throw e; }
    let r;
    try {
      // text/plain: o Apps Script não responde ao "preflight" do navegador; assim o pedido vai direto
      const resp = await fetch(url(), { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({ acao }, dados)) });
      r = await resp.json();
    } catch (e) { const x = new Error("Sem conexão com a planilha. Confira a internet e tente de novo."); x.semRede = true; throw x; }
    ultimaConversa = Date.now();
    if (r.entrar) { window.sessao.gravar(null); db = null; const e = new Error(r.erro); e.entrar = true; throw e; }
    if (r.erro) throw new Error(r.erro);
    return r;
  }

  // ── o SQLite do aparelho ────────────────────────────────────────────────────
  const tipos = {};
  function colunasDe(t) {
    if (!tipos[t]) tipos[t] = db.all(`PRAGMA table_info(${t})`).map((c) => ({ nome: c.name, inteiro: /INT/i.test(c.type), nulo: !c.notnull, padrao: c.dflt_value }));
    return tipos[t];
  }
  // a planilha guarda tudo como texto: "" num campo que aceita vazio vira NULL; número vira número
  function valorDe(c, v) {
    if (v === undefined || v === null || v === "") return c.nulo ? null : c.inteiro ? 0 : "";
    if (c.inteiro) { const n = Number(String(v).replace(",", ".")); return Number.isFinite(n) ? Math.round(n) : (c.nulo ? null : 0); }
    return String(v);
  }
  function porLinha(t, linha) {
    const cols = colunasDe(t).filter((c) => c.nome in linha || c.nome === "id");
    db.run(`INSERT OR REPLACE INTO ${t} (${cols.map((c) => c.nome).join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`,
      cols.map((c) => valorDe(c, linha[c.nome])));
  }
  function tabelasDoBanco() { return db.all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").map((x) => x.name); }

  async function carregar(token) {
    const r = await conversar("tudo", { token });
    const SQL = await window.FSBanco.carregarSqlJs();
    db = window.FSBanco.embrulhar(new SQL.Database());
    Object.keys(tipos).forEach((k) => delete tipos[k]);
    window.Dominio.preparar(db);
    db.exec("BEGIN");
    const existe = tabelasDoBanco();
    Object.entries(r.tabelas).forEach(([t, linhas]) => { if (existe.includes(t)) linhas.forEach((l) => porLinha(t, l)); });
    db.exec("COMMIT");
    // o que muda em cada chamada: um gatilho por tabela anota (tabela, id) em _mud
    db.exec("CREATE TEMP TABLE IF NOT EXISTS _mud (tabela TEXT, id)");
    existe.forEach((t) => ["INSERT", "UPDATE", "DELETE"].forEach((op) => db.exec(
      `CREATE TEMP TRIGGER IF NOT EXISTS _m_${t}_${op} AFTER ${op} ON main.${t} BEGIN INSERT INTO _mud VALUES ('${t}', ${op === "DELETE" ? "OLD" : "NEW"}.id); END;`)));
    versao = r.versao;
  }

  async function sincronizar(token) {
    const r = await conversar("desde", { token, versao });
    if (r.recarregar) return carregar(token);
    if (r.mudancas.length) {
      db.exec("BEGIN");
      r.mudancas.forEach((m) => {
        if (!tabelasDoBanco().includes(m.tabela)) return;
        if (m.linha) porLinha(m.tabela, m.linha); else db.run(`DELETE FROM ${m.tabela} WHERE id = ?`, [m.id]);
      });
      db.run("DELETE FROM _mud");
      db.exec("COMMIT");
    }
    versao = r.versao;
  }

  // roda a chamada aqui; se mexeu em alguma linha, grava na planilha antes de confirmar
  async function executar(metodo, caminho, corpo, s) {
    for (let tentativa = 0; tentativa < 6; tentativa++) {
      db.exec("BEGIN");
      db.run("DELETE FROM _mud");
      const r = window.Dominio.atender(db, metodo, "/" + caminho, corpo ? structuredClone(corpo) : {}, { pessoa_id: s.pessoa.id });
      const pares = db.all("SELECT DISTINCT tabela, id FROM _mud");
      if (r.status >= 400 || !pares.length) { db.exec(r.status >= 400 ? "ROLLBACK" : "COMMIT"); return r; }
      const mudancas = pares.map((p) => ({ tabela: p.tabela, id: p.id, linha: db.get(`SELECT * FROM ${p.tabela} WHERE id = ?`, [p.id]) || null }));
      let g;
      try { g = await conversar("gravar", { token: s.token, base: versao, mudancas }); }
      catch (e) { db.exec("ROLLBACK"); throw e; }
      if (g.conflito) { db.exec("ROLLBACK"); await sincronizar(s.token); continue; }
      (g.ajustes || []).forEach((a) => db.run(`UPDATE ${a.tabela} SET ${a.campo} = ? WHERE id = ?`, [a.valor, a.id]));
      db.run("DELETE FROM _mud");
      db.exec("COMMIT");
      versao = g.versao;
      return r;
    }
    return { status: 409, corpo: { erro: "Muita gente gravando ao mesmo tempo: tente de novo em instantes." } };
  }

  function tratar(r) {
    if (r.status === 401 && r.corpo.entrar) { window.sessao.gravar(null); const e = new Error(r.corpo.erro); e.entrar = true; throw e; }
    if (r.status >= 400) throw new Error(r.corpo.erro);
    return r.corpo;
  }

  // uma chamada por vez: duas gravações do mesmo aparelho nunca se cruzam
  function enfileirar(f) { const p = fila.then(f, f); fila = p.catch(() => {}); return p; }

  // ── sem sinal na rua: o pedido fica guardado no aparelho e vai pra planilha quando a internet volta ──────────
  // Só o pedido (é o que não pode esperar o cliente). Vai com a data do dia em que foi feito: chegando depois da
  // meia-noite, entra no dia certo. Quem manda é a mesma pessoa que lançou (o token dela).
  const PEDIDO = /^api\/rotas\/(\d+)\/pedidos$/;
  const lerGuardados = () => { try { return JSON.parse(localStorage.getItem(CHAVE_GUARDADOS) || "[]"); } catch (e) { return []; } };
  const gravarGuardados = (l) => { if (l.length) localStorage.setItem(CHAVE_GUARDADOS, JSON.stringify(l)); else localStorage.removeItem(CHAVE_GUARDADOS); };
  function guardar(caminho, corpo, s) {
    const c = db && db.get("SELECT nome FROM clientes WHERE id = ?", [Number(corpo.cliente_id)]);
    const l = lerGuardados();
    l.push({ caminho, corpo: Object.assign({}, corpo, { data: corpo.data || window.Dominio.hojeLocal() }), pessoa_id: s.pessoa.id,
      rota_id: Number(caminho.match(PEDIDO)[1]), cliente: c ? c.nome : "cliente", guardado_em: new Date().toISOString() });
    gravarGuardados(l);
    return l[l.length - 1];
  }
  // os pedidos guardados (e os que a planilha recusou ao chegar) desta rota, pra tela do motorista mostrar
  function guardados(rotaId) { return lerGuardados().filter((g) => g.rota_id === Number(rotaId)); }
  let enviando = false;
  async function enviarGuardados() {
    const s = window.sessao && window.sessao.ler && window.sessao.ler();
    if (enviando || !s || !s.token || !lerGuardados().some((g) => !g.recusa && g.pessoa_id === s.pessoa.id)) return 0;
    enviando = true;
    let foram = 0;
    try {
      await enfileirar(async () => {
        if (!db) await carregar(s.token); else await sincronizar(s.token);
        for (const g of lerGuardados()) {
          if (g.recusa || g.pessoa_id !== s.pessoa.id) continue;
          const r = await executar("POST", g.caminho, g.corpo, s); // sem rede de novo: para aqui e tenta depois
          const l = lerGuardados(), i = l.findIndex((x) => x.guardado_em === g.guardado_em);
          if (r.status >= 400) l[i].recusa = r.corpo.erro; else { l.splice(i, 1); foram += 1; }
          gravarGuardados(l);
        }
      });
    } catch (e) { if (!e.semRede) throw e; }
    finally { enviando = false; }
    if (foram) window.dispatchEvent(new CustomEvent("fs-guardados-enviados", { detail: { foram } }));
    return foram;
  }
  // o pedido recusado ao chegar (a volta já conferida, o cliente mudou de rota…): o motorista lê o porquê e descarta
  function descartarGuardado(guardadoEm) { gravarGuardados(lerGuardados().filter((g) => g.guardado_em !== guardadoEm)); }
  window.addEventListener("online", () => { enviarGuardados().catch(() => {}); });
  setInterval(() => { if (navigator.onLine !== false) enviarGuardados().catch(() => {}); }, 30000);

  async function chamar(metodo, caminho, corpo, s) {
    if (caminho === "api/acesso") { const e = await conversar("estado", {}); return { primeiro_acesso: e.primeiro_acesso, pessoas: e.pessoas || [] }; }
    if (caminho === "api/entrar" || caminho === "api/primeiro-acesso") {
      const r = caminho === "api/entrar" ? await conversar("entrar", { pessoa_id: corpo.pessoa_id, senha: corpo.senha }) : await conversar("primeiro-acesso", { nome: corpo.nome });
      db = null;
      return r;
    }
    if (!s || !s.token) { const e = new Error("Entre no sistema pra continuar: escolha o seu nome na entrada."); e.entrar = true; throw e; }
    return enfileirar(async () => {
      if (!db) await carregar(s.token);
      else if (Date.now() - ultimaConversa > FRESCO_MS) {
        // sem sinal: o aparelho segue com o que já tem (o motorista vê o dia e lança; o pedido fica guardado)
        try { await sincronizar(s.token); } catch (e) { if (!e.semRede) throw e; }
      }
      try { return tratar(await executar(metodo, caminho, corpo, s)); }
      catch (e) {
        if (!e.semRede || metodo !== "POST" || !PEDIDO.test(caminho)) throw e;
        const g = guardar(caminho, corpo, s);
        const x = new Error(`Sem sinal: o pedido de ${g.cliente} ficou guardado neste aparelho e vai pra planilha sozinho quando a internet voltar.`);
        x.guardado = true;
        throw x;
      }
    }).finally(() => { if (metodo !== "GET" || lerGuardados().length) setTimeout(() => enviarGuardados().catch(() => {}), 0); });
  }

  window.Planilha = { chamar, conectar, url, sair() { db = null; }, conversar, guardados, enviarGuardados, descartarGuardado };
})();
