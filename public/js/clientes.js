// Clientes e preços (dono e financeiro): a busca, os sem rota primeiro (os que vieram das planilhas antigas) e, em
// cada um, a rota e o preço combinado de cada marca. Usa os ajudantes do app.js (fs).
(function () {
  "use strict";
  const filtro = { rota: "", busca: "" };
  let abriuSemRota = false; // na primeira vez, os sem rota primeiro; depois vale o filtro que a pessoa escolheu
  let papelAtual = ""; // o preço da tabela só o dono muda
  const LIMITE = 60; // a 327px, uma tela de busca: o resto aparece ao buscar

  const emReais = (c) => c == null ? "" : (c / 100).toFixed(2).replace(".", ",");

  async function lista(fs, aviso, papel) {
    if (papel) papelAtual = papel;
    fs.sub("clientes e preços");
    const busca = new URLSearchParams(Object.entries(filtro).filter(([, v]) => v)).toString();
    const [r, { rotas }] = await Promise.all([fs.api("GET", "api/clientes" + (busca ? "?" + busca : "")), fs.api("GET", "api/rotas")]);
    if (!abriuSemRota && !filtro.rota && !filtro.busca && r.sem_rota) { abriuSemRota = true; filtro.rota = "sem"; return lista(fs, aviso); }
    abriuSemRota = true;
    const op = (v, nome) => `<option value="${v}"${String(v) === filtro.rota ? " selected" : ""}>${fs.esc(nome)}</option>`;
    const opRota = (sel) => `<option value="sem"${sel == null ? " selected" : ""}>Sem rota</option>` +
      rotas.map((x) => `<option value="${x.id}"${x.id === sel ? " selected" : ""}>${fs.esc(x.nome)}</option>`).join("");
    const mostra = r.clientes.slice(0, LIMITE);
    fs.conteudo.innerHTML = `
      ${fs.cabecalho("Clientes e preços", `${r.total} clientes${r.sem_rota ? ` · <strong>${r.sem_rota} sem rota</strong>` : ""}. Tabela: Crystal ${fs.reais(r.tabela.crystal)} · Iaiá ${fs.reais(r.tabela.iaia)}.`)}
      <form id="filtro-cli" class="filtros" role="search" aria-label="Buscar clientes">
        <div class="campo"><label for="c-busca">Buscar pelo nome</label><input id="c-busca" name="busca" type="search" value="${fs.esc(filtro.busca)}" autocomplete="off" enterkeyhint="search"></div>
        <div class="filtro-rota"><label for="c-rota">Rota</label>
          <select id="c-rota" name="rota">${op("", "Todas as rotas")}${r.sem_rota || filtro.rota === "sem" ? op("sem", `Sem rota (${r.sem_rota})`) : ""}${rotas.map((x) => op(x.id, x.nome)).join("")}</select></div>
      </form>
      ${papelAtual === "dono" ? `<details class="mudar tabela-preco"><summary>Mudar o preço da tabela</summary>
        <form id="form-tabela" class="cartao" novalidate>
          <p class="apoio">Vale para quem não tem preço combinado, só nos pedidos lançados daqui pra frente. Os pedidos já feitos não mudam.</p>
          <div class="campo"><label for="t-crystal">Crystal (R$)</label><input id="t-crystal" name="crystal" inputmode="decimal" autocomplete="off" value="${emReais(r.tabela.crystal)}"></div>
          <div class="campo"><label for="t-iaia">Iaiá (R$)</label><input id="t-iaia" name="iaia" inputmode="decimal" autocomplete="off" value="${emReais(r.tabela.iaia)}"></div>
          <p class="erro" role="alert" hidden></p>
          <button type="submit" class="botao primario">Salvar a tabela</button>
        </form></details>` : ""}
      <div id="aviso" role="status" tabindex="-1">${aviso || ""}</div>
      <h2 class="t-lista" id="t-cli">${r.clientes.length} cliente${r.clientes.length === 1 ? "" : "s"}${r.clientes.length > LIMITE ? `<span class="ajuda">, os ${LIMITE} primeiros: busque pelo nome pra achar os outros</span>` : ""}</h2>
      ${mostra.length ? `<ul class="lista com-valor clientes-lista" aria-labelledby="t-cli">${mostra.map((c) => `
        <li class="cliente-linha"><div>
          <a class="nome" href="#/cliente/${c.id}"><strong>${fs.esc(c.nome)}</strong></a>
          <span class="valor">${fs.reais(c.precos.crystal)} · ${fs.reais(c.precos.iaia)}</span>
          <span>${c.rota ? fs.esc(c.rota.split(" — ")[0]) : "<strong>Sem rota</strong>"}${c.preco_crystal_centavos != null || c.preco_iaia_centavos != null ? " · preço combinado" : " · preço da tabela"}</span>
          <details class="mudar"><summary>Rota e preço<span class="so-leitor"> de ${fs.esc(c.nome)}</span></summary>
            <form class="form-cliente" data-id="${c.id}" novalidate>
              <div class="campo"><label for="cr-${c.id}">Rota</label><select id="cr-${c.id}" name="rota_id">${opRota(c.rota_id)}</select></div>
              <div class="campo"><label for="pc-${c.id}">Preço Crystal (R$)</label><input id="pc-${c.id}" name="preco_crystal" inputmode="decimal" autocomplete="off" value="${emReais(c.preco_crystal_centavos)}" placeholder="${emReais(r.tabela.crystal)} (tabela)"></div>
              <div class="campo"><label for="pi-${c.id}">Preço Iaiá (R$)</label><input id="pi-${c.id}" name="preco_iaia" inputmode="decimal" autocomplete="off" value="${emReais(c.preco_iaia_centavos)}" placeholder="${emReais(r.tabela.iaia)} (tabela)"></div>
              <p class="erro" role="alert" hidden></p>
              <button type="submit" class="botao primario">Salvar ${fs.esc(c.nome)}</button>
            </form></details>
        </div></li>`).join("")}</ul>` : fs.vazio("Nenhum cliente neste filtro.")}
      <p><a class="botao" href="#/">Voltar ao início</a></p>`;
    const f = fs.$("#filtro-cli");
    f.addEventListener("change", (e) => { if (e.target.name === "rota") { filtro.rota = e.target.value; lista(fs).then(() => fs.$("#c-rota").focus()); } });
    f.addEventListener("submit", (e) => { e.preventDefault(); filtro.busca = f.elements.busca.value.trim(); lista(fs).then(() => fs.$("#c-busca").focus()); });
    const ft = fs.$("#form-tabela");
    if (ft) ft.addEventListener("submit", async (e) => {
      e.preventDefault();
      const erro = ft.querySelector(".erro"); erro.hidden = true;
      try {
        for (const m of ["crystal", "iaia"]) {
          const v = fs.centavos(ft.elements[m].value);
          if (v !== r.tabela[m]) await fs.api("POST", `api/produtos/${m}`, { preco_centavos: v });
        }
        await lista(fs, `<p class="cartao sucesso">Tabela salva. Dos próximos pedidos em diante, quem não tem preço combinado paga o preço novo.</p>`);
        fs.$("#aviso").focus();
      } catch (ex) { erro.textContent = ex.message; erro.hidden = false; }
    });
    fs.conteudo.querySelectorAll(".form-cliente").forEach((form) => form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const erro = form.querySelector(".erro"); erro.hidden = true;
      const pr = (v) => (String(v).trim() ? fs.centavos(v) : null);
      try {
        const c = await fs.api("POST", `api/clientes/${form.dataset.id}`, { rota_id: form.elements.rota_id.value,
          preco_crystal: pr(form.elements.preco_crystal.value), preco_iaia: pr(form.elements.preco_iaia.value) });
        await lista(fs, `<p class="cartao sucesso"><strong>${fs.esc(c.nome)}</strong>: ${fs.esc(c.rota)}, Crystal ${fs.reais(c.precos.crystal)} e Iaiá ${fs.reais(c.precos.iaia)}.</p>`);
        fs.$("#aviso").focus();
      } catch (ex) { erro.textContent = ex.message; erro.hidden = false; }
    }));
  }

  window.TelasClientes = { lista };
})();
