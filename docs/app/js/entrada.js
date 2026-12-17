// A entrada (o nome e, fora o motorista, a senha), o início de cada papel e o cadastro das pessoas (só o dono). Usa os ajudantes do app.js (fs).
(function () {
  "use strict";
  const PAPEL = { dono: "Dono", financeiro: "Financeiro", conferente: "Conferente de carga", motorista: "Motorista" };
  // onde cada papel começa: o dono no início com os 4 papéis; os outros direto na tela deles
  const casa = (p) => p.papel === "motorista" ? `#/motorista/${p.rota_id}` : p.papel === "conferente" ? "#/conferente"
    : p.papel === "financeiro" ? "#/financeiro" : "#/";

  const FRASE = "O sistema da F.S. Distribuidora pra quem toca as 7 rotas de água Crystal e Iaiá 20L: motorista, conferente de carga, financeiro e dono acompanham vendas, garrafões em comodato, vales e o caixa de cada rota.";

  // a tela de entrada: o que é no topo; a pessoa escolhe o nome dela e entra (dono, financeiro e conferente com a
  // senha padrão; o motorista entra direto — decisão do dono). O aparelho lembra o último nome escolhido.
  const ULTIMO = "fs-ultimo-nome";
  async function entrar(fs, destino) {
    fs.sub("entrar");
    let primeiro = false, lista = [];
    try { const a = await fs.api("GET", "api/acesso"); primeiro = a.primeiro_acesso; lista = a.pessoas || []; }
    catch (e) { /* sem rede: a tela avisa ao tentar */ }
    const A = window.Dominio.Acesso;
    const ultimo = Number(localStorage.getItem(ULTIMO)) || 0;
    const opcao = (x) => `<option value="${x.id}"${x.id === ultimo ? " selected" : ""}>${fs.esc(x.nome)}${x.papel === "motorista" ? " — " + fs.esc(x.rota || "") : x.nome.toLowerCase().includes(x.papel) ? "" : ` (${PAPEL[x.papel].toLowerCase()})`}</option>`;
    const escritorio = lista.filter((x) => A.pedeSenha(x.papel)), motoristas = lista.filter((x) => !A.pedeSenha(x.papel));
    fs.conteudo.innerHTML = `
      <section class="capa capa-entrada" aria-label="F.S. Distribuidora">
        <img src="logo.svg" alt="F.S. Distribuidora" width="360" height="266">
        <p id="o-que-e">${FRASE}</p>
      </section>
      <form id="form-entrar" class="cartao" novalidate aria-labelledby="t-entrar">
        <h1 id="t-entrar">${primeiro ? "Primeiro acesso: quem é o dono?" : "Quem está entrando?"}</h1>
        ${primeiro ? `<p class="apoio">Ninguém foi cadastrado ainda. Quem entrar agora é o dono e depois cadastra o financeiro, o conferente e os motoristas. Dono, financeiro e conferente entram com a senha <strong>${A.SENHA_PADRAO}</strong>; o motorista entra direto.</p>
        <div class="campo"><label for="nome-dono">Seu nome</label><input id="nome-dono" name="nome" maxlength="60" autocomplete="name" required></div>` : `
        <div class="campo"><label for="quem-entra">Seu nome</label>
          <select id="quem-entra" name="pessoa" required><option value="">Escolha o seu nome</option>
            ${escritorio.length ? `<optgroup label="Escritório">${escritorio.map(opcao).join("")}</optgroup>` : ""}
            ${motoristas.length ? `<optgroup label="Motoristas">${motoristas.map(opcao).join("")}</optgroup>` : ""}
          </select></div>
        <div class="campo" id="campo-senha" hidden>
          <label for="senha">Senha</label>
          <input id="senha" name="senha" type="password" autocomplete="current-password" enterkeyhint="go" autocapitalize="none">
        </div>`}
        <p id="erro-entrar" class="erro" role="alert" hidden></p>
        <button type="submit" class="botao primario">${fs.ic("certo")}${primeiro ? "Criar e entrar" : "Entrar"}</button>
      </form>
      ${window.MODO_DEMO && !primeiro ? `<p class="senha-demo" id="senha-demo">Na demonstração, dono, financeiro e conferente usam a senha <strong>${A.SENHA_PADRAO}</strong>; o motorista entra direto.</p>` : ""}`;
    const form = fs.$("#form-entrar");
    const erro = fs.$("#erro-entrar");
    const quem = () => lista.find((x) => String(x.id) === (form.elements.pessoa ? form.elements.pessoa.value : ""));
    const mostrarSenha = () => {
      if (primeiro) return;
      const p = quem();
      fs.$("#campo-senha").hidden = !(p && A.pedeSenha(p.papel));
      erro.hidden = true;
    };
    if (!primeiro) { form.elements.pessoa.addEventListener("change", () => { mostrarSenha(); if (!fs.$("#campo-senha").hidden) form.elements.senha.focus(); }); mostrarSenha(); }
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      erro.hidden = true;
      const p = quem();
      if (!primeiro && !p) { erro.textContent = "Escolha o seu nome na lista pra entrar."; erro.hidden = false; return; }
      const botao = form.querySelector("button[type=submit]"); botao.disabled = true;
      try {
        const eu = primeiro ? await window.api.entrar(null, null, { nome: form.elements.nome.value })
          : await window.api.entrar(p.id, A.pedeSenha(p.papel) ? form.elements.senha.value : null);
        localStorage.setItem(ULTIMO, String(eu.id));
        const quer = destino && destino !== "#/" && destino !== "#/entrar" ? destino : casa(eu);
        if (location.hash === quer) window.dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = quer;
      } catch (ex) { erro.textContent = ex.message; erro.hidden = false; botao.disabled = false; if (form.elements.senha) form.elements.senha.select(); }
    });
  }

  // o modo planilha (GitHub Pages + planilha Google): cada aparelho é ligado uma vez ao endereço do app da planilha.
  // O dono manda o link "…/sistema/#/conectar/<endereço>" pelo WhatsApp e o aparelho já fica ligado.
  function conectar(fs, endereco) {
    fs.sub("ligar à planilha");
    if (endereco) {
      try { window.Planilha.conectar(decodeURIComponent(endereco)); location.replace("#/"); return; }
      catch (e) { /* mostra o formulário com a frase */ }
    }
    fs.conteudo.innerHTML = `
      <section class="capa capa-entrada" aria-label="F.S. Distribuidora">
        <img src="logo.svg" alt="F.S. Distribuidora" width="360" height="266">
        <p id="o-que-e">${FRASE}</p>
      </section>
      <form id="form-conectar" class="cartao" novalidate aria-labelledby="t-conectar">
        <h1 id="t-conectar">Ligar este aparelho à planilha</h1>
        <p class="apoio">Uma vez só em cada celular. Peça ao dono o link do sistema (ele já liga sozinho) ou cole aqui o endereço do app da planilha.</p>
        <div class="campo"><label for="url-planilha">Endereço do app da planilha</label>
          <input id="url-planilha" name="url" type="url" inputmode="url" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec" value="${fs.esc(window.Planilha.url())}" required></div>
        <p id="erro-conectar" class="erro" role="alert" ${endereco ? "" : "hidden"}>${endereco ? "Esse endereço não é o do app da planilha: ele começa com https://script.google.com/ e termina com /exec." : ""}</p>
        <button type="submit" class="botao primario">Ligar</button>
      </form>`;
    const form = fs.$("#form-conectar");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      try { window.Planilha.conectar(form.elements.url.value); window.sessao.gravar(null); location.hash = "#/"; }
      catch (ex) { const er = fs.$("#erro-conectar"); er.textContent = ex.message; er.hidden = false; }
    });
  }

  // o início do dono: o que é no topo e os 4 papéis logo abaixo (o dono vê e faz tudo)
  function inicio(fs) {
    const p = window.sessao.pessoa();
    if (p && p.papel !== "dono") { location.replace(casa(p)); return false; }
    fs.sub("dono");
    fs.conteudo.innerHTML = `
      <section class="capa capa-inicio" aria-label="F.S. Distribuidora">
        <img src="logo.svg" alt="F.S. Distribuidora" width="360" height="266">
        <p id="o-que-e">${FRASE}</p>
        ${fs.ramo("boas-vindas")}
      </section>
      <h1>Olá, ${fs.esc(p.nome)}. O que vai ver agora?</h1>
      <nav class="papeis" aria-label="Papéis">
        <a class="papel" href="#/pendencias">${fs.bola("dono")}<strong>Dono</strong><span>O lucro do mês na DRE, o desempenho das rotas e dos clientes, quem cobrar e as despesas a pagar</span></a>
        <a class="papel" href="#/financeiro">${fs.bola("dinheiro")}<strong>Financeiro</strong><span>Fechamento do caixa de cada rota, as pendências a receber, as despesas a pagar e a DRE do mês</span></a>
        <a class="papel" href="#/conferente">${fs.bola("prancheta")}<strong>Conferente de carga</strong><span>Carga da manhã e conferência da volta</span></a>
        <a class="papel" href="#/motorista">${fs.bola("caminhao")}<strong>Motorista</strong><span>Lançar pedidos, vazios recolhidos, pagamento e vales</span></a>
      </nav>
      <nav class="atalhos" aria-label="Cadastros"><a class="botao pequeno" id="ir-clientes" href="#/clientes">${fs.ic("cliente")}Clientes e preços</a>
        <a class="botao pequeno" id="ir-pessoas" href="#/pessoas">${fs.ic("dono")}Pessoas</a></nav>`;
    return true;
  }

  // ── pessoas (só o dono) ──────────────────────────────────────────────
  async function pessoas(fs, aviso) {
    fs.sub("dono · pessoas");
    const [{ pessoas: lista }, { rotas }] = await Promise.all([fs.api("GET", "api/pessoas"), fs.api("GET", "api/rotas")]);
    const ativos = lista.filter((x) => x.ativo);
    const opcaoRota = (sel) => rotas.map((r) => `<option value="${r.id}"${r.id === sel ? " selected" : ""}>${fs.esc(r.nome)}</option>`).join("");
    fs.conteudo.innerHTML = `
      ${fs.cabecalho("Pessoas", `${ativos.length} pessoa${ativos.length === 1 ? "" : "s"} com acesso. Cada uma escolhe o nome na entrada e vê só o que é do papel dela: dono, financeiro e conferente com a senha ${window.Dominio.Acesso.SENHA_PADRAO}, o motorista direto.`)}
      <div id="aviso" role="status" tabindex="-1">${aviso || ""}</div>
      <ul class="lista com-valor pessoas" aria-label="Pessoas">${lista.map((x) => `
        <li class="pessoa${x.ativo ? "" : " inativa"}"><div>
          <strong class="nome">${fs.esc(x.nome)}</strong>
          <span class="valor">${PAPEL[x.papel]}</span>
          <span>${x.papel === "motorista" ? fs.esc(x.rota || "") + " · " : ""}${x.ativo ? "com acesso" : "sem acesso"}</span>
          <details class="mudar"><summary>Mudar<span class="so-leitor"> ${fs.esc(x.nome)}</span></summary>
            <form class="form-mudar" data-id="${x.id}" novalidate>
              ${x.papel === "motorista" ? `<div class="campo"><label for="rota-${x.id}">Rota</label><select id="rota-${x.id}" name="rota_id">${opcaoRota(x.rota_id)}</select></div>` : ""}
              <label class="marcar"><input type="checkbox" name="ativo" value="1"${x.ativo ? " checked" : ""}> Com acesso ao sistema</label>
              <p class="erro" role="alert" hidden></p>
              <button type="submit" class="botao primario">Salvar ${fs.esc(x.nome)}</button>
            </form></details>
        </div></li>`).join("")}</ul>
      <form id="form-pessoa" class="cartao" novalidate aria-labelledby="t-nova-pessoa">
        <h2 id="t-nova-pessoa">${fs.ic("cliente")}Cadastrar pessoa</h2>
        <div class="campo"><label for="p-nome">Nome</label><input id="p-nome" name="nome" maxlength="60" autocomplete="off" required></div>
        <fieldset><legend>Papel</legend><div class="opcoes">
          ${Object.entries(PAPEL).map(([id, nome]) => `<label><input type="radio" name="papel" value="${id}"${id === "motorista" ? " checked" : ""}> ${nome}</label>`).join("")}
        </div></fieldset>
        <div class="campo" id="campo-rota"><label for="p-rota">Rota do motorista</label><select id="p-rota" name="rota_id">${opcaoRota(null)}</select></div>
        <p id="erro-pessoa" class="erro" role="alert" hidden></p>
        <button type="submit" class="botao primario">Cadastrar</button>
      </form>
      ${window.MODO === "planilha" ? `<section class="cartao" aria-labelledby="t-link"><h2 id="t-link">Link pra mandar à equipe</h2>
        <p class="apoio">Quem abrir este link no celular já fica ligado à planilha e só escolhe o nome pra entrar.</p>
        <p class="link-equipe" id="link-equipe">${fs.esc(location.href.split("#")[0] + "#/conectar/" + encodeURIComponent(window.Planilha.url()))}</p></section>` : ""}
      <p><a class="botao" href="#/">Voltar ao início</a></p>`;
    const form = fs.$("#form-pessoa");
    const rotaVisivel = () => { fs.$("#campo-rota").hidden = form.elements.papel.value !== "motorista"; };
    form.addEventListener("change", rotaVisivel); rotaVisivel();
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const erro = fs.$("#erro-pessoa"); erro.hidden = true;
      try {
        const papel = form.elements.papel.value;
        const r = await fs.api("POST", "api/pessoas", { nome: form.elements.nome.value, papel, rota_id: papel === "motorista" ? form.elements.rota_id.value : null });
        await pessoas(fs, `<p class="cartao sucesso"><strong>${fs.esc(r.pessoa.nome)}</strong> cadastrado como ${PAPEL[r.pessoa.papel].toLowerCase()}${r.pessoa.rota ? " da " + fs.esc(r.pessoa.rota) : ""}. Já pode entrar escolhendo o nome${papel === "motorista" ? "" : ` e a senha ${window.Dominio.Acesso.SENHA_PADRAO}`}.</p>`);
        fs.$("#aviso").focus();
      } catch (ex) { erro.textContent = ex.message; erro.hidden = false; }
    });
    fs.conteudo.querySelectorAll(".form-mudar").forEach((f) => f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const erro = f.querySelector(".erro"); erro.hidden = true;
      const corpo = { ativo: f.elements.ativo.checked ? 1 : 0 };
      if (f.elements.rota_id) corpo.rota_id = f.elements.rota_id.value;
      try {
        const r = await fs.api("POST", `api/pessoas/${f.dataset.id}`, corpo);
        await pessoas(fs, `<p class="cartao sucesso">${fs.esc(r.pessoa.nome)}: ${r.pessoa.ativo ? "com acesso" : "sem acesso ao sistema"}.</p>`);
        fs.$("#aviso").focus();
      } catch (ex) { erro.textContent = ex.message; erro.hidden = false; }
    }));
  }

  window.TelasEntrada = { entrar, inicio, pessoas, conectar, casa, PAPEL };
})();
