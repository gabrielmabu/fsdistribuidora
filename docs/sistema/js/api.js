// Fala com a API, em três jeitos com as MESMAS regras (public/shared/):
// - servidor: por fetch, com o token de quem entrou;
// - demonstração (Pages, /app/): as regras rodam aqui no navegador, num SQLite em WebAssembly (sql.js) com os dados
//   de exemplo — volta ao começo quando a página recarrega;
// - planilha (Pages, /sistema/): o mesmo SQLite no navegador, carregado da planilha Google e gravado nela a cada
//   lançamento (js/planilha.js e planilha/Codigo.gs).
// A sessão (quem entrou) fica no aparelho até a pessoa tocar em "Sair".
(function () {
  "use strict";
  const CHAVE = "fs-sessao" + (window.MODO_DEMO ? "-demo" : window.MODO === "planilha" ? "-planilha" : "");
  let bancoDemo = null;

  const sessao = {
    ler() { try { return JSON.parse(localStorage.getItem(CHAVE)) || null; } catch (e) { return null; } },
    gravar(s) { if (s) localStorage.setItem(CHAVE, JSON.stringify(s)); else localStorage.removeItem(CHAVE); },
    pessoa() { const s = sessao.ler(); return s && s.pessoa; },
  };
  window.sessao = sessao;

  async function carregarSqlJs() {
    if (window.initSqlJs) return window.initSqlJs({ locateFile: (f) => "js/" + f });
    await new Promise((ok, falha) => {
      const s = document.createElement("script");
      s.src = "js/sql-wasm.js"; s.onload = ok; s.onerror = () => falha(new Error("Não deu pra carregar o banco no navegador. Confira a internet e recarregue a página."));
      document.head.appendChild(s);
    });
    return window.initSqlJs({ locateFile: (f) => "js/" + f });
  }
  // o "banco" que o domínio usa (exec/run/all/get), sobre um sql.js
  function embrulhar(bruto) {
    const todos = (sql, p) => {
      const st = bruto.prepare(sql); const linhas = [];
      st.bind(p || []);
      while (st.step()) linhas.push(st.getAsObject());
      st.free();
      return linhas;
    };
    return { bruto, exec: (sql) => bruto.exec(sql), run: (sql, p) => bruto.run(sql, p || []), all: todos, get: (sql, p) => todos(sql, p)[0] };
  }
  window.FSBanco = { carregarSqlJs, embrulhar };

  async function abrirDemo() {
    if (bancoDemo) return bancoDemo;
    const SQL = await carregarSqlJs();
    bancoDemo = embrulhar(new SQL.Database());
    window.Dominio.preparar(bancoDemo);
    window.Dominio.semear(bancoDemo, {});
    return bancoDemo;
  }

  // a resposta de "precisa entrar" apaga a sessão guardada: a tela volta pra entrada
  function tratar(status, corpo) {
    if (status === 401 && corpo && corpo.entrar) { sessao.gravar(null); const e = new Error(corpo.erro); e.entrar = true; throw e; }
    if (status >= 400) { const e = new Error((corpo && corpo.erro) || "Algo deu errado. Tente de novo."); e.status = status; throw e; }
    return corpo;
  }

  async function chamar(metodo, url, corpo) {
    const s = sessao.ler();
    if (window.MODO_DEMO) {
      const db = await abrirDemo();
      const r = window.Dominio.atender(db, metodo, "/" + url, corpo ? structuredClone(corpo) : {}, s && s.pessoa ? { pessoa_id: s.pessoa.id } : null);
      return tratar(r.status, r.corpo);
    }
    if (window.MODO === "planilha") return window.Planilha.chamar(metodo, url, corpo, s);
    let resp;
    const cab = Object.assign(corpo ? { "Content-Type": "application/json" } : {}, s && s.token ? { Authorization: "Bearer " + s.token } : {});
    try {
      resp = await fetch(url, { method: metodo, headers: cab, body: corpo ? JSON.stringify(corpo) : undefined });
    } catch (e) { throw new Error("Sem conexão com o servidor. Confira a internet e tente de novo."); }
    const dados = await resp.json().catch(() => ({}));
    return tratar(resp.status, dados);
  }

  window.api = chamar;
  // entrar (a pessoa escolhida na lista e, se não for motorista, a senha) ou criar o dono no primeiro acesso:
  // guarda quem entrou no aparelho
  window.api.entrar = async function (pessoaId, senha, primeiro) {
    const r = await chamar("POST", primeiro ? "api/primeiro-acesso" : "api/entrar", primeiro ? { nome: primeiro.nome } : { pessoa_id: pessoaId, senha });
    sessao.gravar({ token: r.token || null, pessoa: r.pessoa });
    return r.pessoa;
  };
  window.api.sair = async function () {
    const s = sessao.ler();
    sessao.gravar(null);
    if (!window.MODO_DEMO && window.MODO !== "planilha" && s && s.token) {
      await fetch("api/sair", { method: "POST", headers: { Authorization: "Bearer " + s.token } }).catch(() => {});
    }
    if (window.MODO === "planilha" && window.Planilha) window.Planilha.sair();
  };
})();
