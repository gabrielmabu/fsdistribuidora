// Fala com a API: no servidor, por fetch; na demonstração (Pages), com as mesmas regras rodando aqui no navegador,
// num SQLite em WebAssembly (sql.js) com os dados de demonstração — volta ao começo quando a página recarrega.
(function () {
  "use strict";
  let bancoDemo = null;

  async function abrirDemo() {
    if (bancoDemo) return bancoDemo;
    await new Promise((ok, falha) => {
      const s = document.createElement("script");
      s.src = "js/sql-wasm.js"; s.onload = ok; s.onerror = () => falha(new Error("Não deu pra carregar a demonstração."));
      document.head.appendChild(s);
    });
    const SQL = await window.initSqlJs({ locateFile: (f) => "js/" + f });
    const bruto = new SQL.Database();
    const todos = (sql, p) => {
      const st = bruto.prepare(sql); const linhas = [];
      st.bind(p || []);
      while (st.step()) linhas.push(st.getAsObject());
      st.free();
      return linhas;
    };
    bancoDemo = {
      exec: (sql) => bruto.exec(sql),
      run: (sql, p) => bruto.run(sql, p || []),
      all: todos,
      get: (sql, p) => todos(sql, p)[0],
    };
    window.Dominio.preparar(bancoDemo);
    window.Dominio.semear(bancoDemo, {});
    return bancoDemo;
  }

  window.api = async function api(metodo, url, corpo) {
    if (window.MODO_DEMO) {
      const db = await abrirDemo();
      const r = window.Dominio.atender(db, metodo, "/" + url, corpo ? JSON.parse(JSON.stringify(corpo)) : {});
      if (r.status >= 400) throw new Error(r.corpo.erro);
      return r.corpo;
    }
    let resp;
    try {
      resp = await fetch(url, { method: metodo, headers: corpo ? { "Content-Type": "application/json" } : {}, body: corpo ? JSON.stringify(corpo) : undefined });
    } catch (e) { throw new Error("Sem conexão com o servidor. Confira a internet e tente de novo."); }
    const dados = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(dados.erro || "Algo deu errado. Tente de novo.");
    return dados;
  };
})();
