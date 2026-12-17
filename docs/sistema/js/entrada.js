// A entrada com o PIN, o início de cada papel e o cadastro das pessoas (só o dono). Usa os ajudantes do app.js (fs).
(function () {
  "use strict";
  const PAPEL = { dono: "Dono", financeiro: "Financeiro", conferente: "Conferente de carga", motorista: "Motorista" };
  // onde cada papel começa: o dono no início com os 4 papéis; os outros direto na tela deles
  const casa = (p) => p.papel === "motorista" ? `#/motorista/${p.rota_id}` : p.papel === "conferente" ? "#/conferente"
    : p.papel === "financeiro" ? "#/financeiro" : "#/";

  const FRASE = "O sistema da F.S. Distribuidora pra quem toca as 7 rotas de água Crystal e Iaiá 20L: motorista, conferente de carga, financeiro e dono acompanham vendas, garrafões em comodato, vales e o caixa de cada rota.";

  // a tela de entrada: o que é no topo e o PIN como a única ação, sem rolar a 327px
  async function entrar(fs, destino) {
    fs.sub("entrar");
    let primeiro = false;
    try { primeiro = (await fs.api("GET", "api/acesso")).primeiro_acesso; } catch (e) { /* sem rede: a tela de PIN avisa ao tentar */ }
    const demo = window.MODO_DEMO && window.Dominio.Acesso ? window.Dominio.Acesso.PINS_DEMO : null;
    fs.conteudo.innerHTML = `
      <section class="capa capa-entrada" aria-label="F.S. Distribuidora">
        <img src="logo.svg" alt="F.S. Distribuidora" width="360" height="266">
        <p id="o-que-e">${FRASE}</p>
      </section>
      <form id="form-entrar" class="cartao" novalidate aria-labelledby="t-entrar">
        <h1 id="t-entrar">${primeiro ? "Primeiro acesso: crie o PIN do dono" : "Entre com o seu PIN"}</h1>
        ${primeiro ? `<p class="apoio">Ninguém foi cadastrado ainda. Quem criar agora é o dono: depois ele cadastra o financeiro, o conferente e os motoristas, cada um com o seu PIN.</p>
        <div class="campo"><label for="nome-dono">Seu nome</label><input id="nome-dono" name="nome" maxlength="60" autocomplete="name" required></div>` : ""}
        <div class="campo">
          <label for="pin">${primeiro ? "PIN novo (4 a 6 números)" : "PIN (4 a 6 números)"}</label>
          <input id="pin" name="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="${primeiro ? "new-password" : "current-password"}" enterkeyhint="go" required>
        </div>
        <p id="erro-entrar" class="erro" role="alert" hidden></p>
        <button type="submit" class="botao primario">${fs.ic("certo")}${primeiro ? "Criar e entrar" : "Entrar"}</button>
      </form>
      ${demo ? `<details class="pins-demo" id="pins-demo"><summary>PINs da demonstração</summary>
        <p>Dono <strong>${demo.dono}</strong> · Financeiro <strong>${demo.financeiro}</strong> · Conferente <strong>${demo.conferente}</strong> · Motorista da Rota 1 <strong>${demo.motorista(1)}</strong> (da Rota 2, ${demo.motorista(2)}; e assim até a 7)</p></details>` : ""}`;
    const form = fs.$("#form-entrar");
    const pin = form.elements.pin;
    pin.addEventListener("input", () => { pin.value = pin.value.replace(/\D/g, ""); fs.$("#erro-entrar").hidden = true; });
    if (!primeiro) pin.focus({ preventScroll: true });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const erro = fs.$("#erro-entrar"); erro.hidden = true;
      const botao = form.querySelector("button[type=submit]"); botao.disabled = true;
      try {
        const p = await window.api.entrar(pin.value, primeiro ? { nome: form.elements.nome.value } : null);
        const quer = destino && destino !== "#/" && destino !== "#/entrar" ? destino : casa(p);
        if (location.hash === quer) window.dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = quer;
      } catch (ex) { erro.textContent = ex.message; erro.hidden = false; botao.disabled = false; pin.select(); }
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
        <a class="botao pequeno" id="ir-pessoas" href="#/pessoas">${fs.ic("dono")}Pessoas e PINs</a></nav>`;
    return true;
  }

  // ── pessoas e PINs (só o dono) ──────────────────────────────────────────────
  async function pessoas(fs, aviso) {
    fs.sub("dono · pessoas");
    const [{ pessoas: lista }, { rotas }] = await Promise.all([fs.api("GET", "api/pessoas"), fs.api("GET", "api/rotas")]);
    const ativos = lista.filter((x) => x.ativo);
    const opcaoRota = (sel) => rotas.map((r) => `<option value="${r.id}"${r.id === sel ? " selected" : ""}>${fs.esc(r.nome)}</option>`).join("");
    fs.conteudo.innerHTML = `
      ${fs.cabecalho("Pessoas e PINs", `${ativos.length} pessoa${ativos.length === 1 ? "" : "s"} com acesso. Cada uma entra com o seu PIN e vê só o que é do papel dela.`)}
      <div id="aviso" role="status" tabindex="-1">${aviso || ""}</div>
      <ul class="lista com-valor pessoas" aria-label="Pessoas">${lista.map((x) => `
        <li class="pessoa${x.ativo ? "" : " inativa"}"><div>
          <strong class="nome">${fs.esc(x.nome)}</strong>
          <span class="valor">${PAPEL[x.papel]}</span>
          <span>${x.papel === "motorista" ? fs.esc(x.rota || "") + " · " : ""}${x.ativo ? "com acesso" : "sem acesso"}</span>
          <details class="mudar"><summary>Mudar<span class="so-leitor"> ${fs.esc(x.nome)}</span></summary>
            <form class="form-mudar" data-id="${x.id}" novalidate>
              <div class="campo"><label for="pin-${x.id}">PIN novo (deixe vazio pra manter)</label>
                <input id="pin-${x.id}" name="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="new-password"></div>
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
        <div class="campo"><label for="p-pin">PIN (4 a 6 números)</label>
          <input id="p-pin" name="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="new-password" required>
          <span class="ajuda">Combine o PIN com a pessoa. Ele não aparece de novo: se esquecer, crie outro aqui.</span></div>
        <p id="erro-pessoa" class="erro" role="alert" hidden></p>
        <button type="submit" class="botao primario">Cadastrar</button>
      </form>
      ${window.MODO === "planilha" ? `<section class="cartao" aria-labelledby="t-link"><h2 id="t-link">Link pra mandar à equipe</h2>
        <p class="apoio">Quem abrir este link no celular já fica ligado à planilha e só precisa do PIN.</p>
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
        const r = await fs.api("POST", "api/pessoas", { nome: form.elements.nome.value, papel, rota_id: papel === "motorista" ? form.elements.rota_id.value : null, pin: form.elements.pin.value });
        await pessoas(fs, `<p class="cartao sucesso"><strong>${fs.esc(r.pessoa.nome)}</strong> cadastrado como ${PAPEL[r.pessoa.papel].toLowerCase()}${r.pessoa.rota ? " da " + fs.esc(r.pessoa.rota) : ""}. Já pode entrar com o PIN combinado.</p>`);
        fs.$("#aviso").focus();
      } catch (ex) { erro.textContent = ex.message; erro.hidden = false; }
    });
    fs.conteudo.querySelectorAll(".form-mudar").forEach((f) => f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const erro = f.querySelector(".erro"); erro.hidden = true;
      const corpo = { ativo: f.elements.ativo.checked ? 1 : 0 };
      if (f.elements.pin.value) corpo.pin = f.elements.pin.value;
      if (f.elements.rota_id) corpo.rota_id = f.elements.rota_id.value;
      try {
        const r = await fs.api("POST", `api/pessoas/${f.dataset.id}`, corpo);
        await pessoas(fs, `<p class="cartao sucesso">${fs.esc(r.pessoa.nome)}: ${r.pessoa.ativo ? "com acesso" : "sem acesso ao sistema"}${corpo.pin ? ", com o PIN novo" : ""}.</p>`);
        fs.$("#aviso").focus();
      } catch (ex) { erro.textContent = ex.message; erro.hidden = false; }
    }));
  }

  window.TelasEntrada = { entrar, inicio, pessoas, conectar, casa, PAPEL };
})();
