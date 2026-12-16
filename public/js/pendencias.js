// A tela de cobrança do dono e do financeiro: fiado, pago em parte e pix a confirmar de todas as rotas, do mais antigo
// pro mais novo, com o filtro por rota e por tipo; em cada pedido, "Registrar recebimento" (tudo ou uma parte, dinheiro
// ou pix) ou "Confirmar pix". Usa os ajudantes do app.js (fs).
(function () {
  "use strict";
  const filtro = { rota: "", tipo: "" };
  const TIPOS = [["", "Todos os tipos"], ["fiado", "Fiado"], ["parcial", "Pago em parte"], ["pix", "Pix a confirmar"]];
  const haQuanto = (d) => (d === 0 ? "hoje" : d === 1 ? "há 1 dia" : `há ${d} dias`);

  async function tela(fs, papel, aviso) {
    fs.sub(papel === "dono" ? "dono · cobrança" : "financeiro · pendências");
    const busca = new URLSearchParams(Object.entries(filtro).filter(([, v]) => v)).toString();
    const [p, { rotas }] = await Promise.all([fs.api("GET", "api/pendencias" + (busca ? "?" + busca : "")), fs.api("GET", "api/rotas")]);
    const opcao = (v, nome, atual) => `<option value="${v}"${String(v) === atual ? " selected" : ""}>${fs.esc(nome)}</option>`;
    fs.conteudo.innerHTML = `
      <h1>Quem cobrar</h1>
      <p class="apoio">Fiado, pago em parte e pix a confirmar de todas as rotas, do mais antigo pro mais novo.</p>
      <section class="resumo" aria-label="Total das pendências">
        <div class="largo destaque"><span>${fs.ic("relogio")}A receber${filtro.rota || filtro.tipo ? " (no filtro)" : ""}</span><strong id="p-total">${fs.reais(p.a_receber_centavos)}</strong></div>
        <div><span>${fs.ic("pix")}Pix a confirmar</span><strong id="p-pix">${fs.reais(p.a_confirmar_centavos)}</strong></div>
        <div><span>${fs.ic("cliente")}Clientes</span><strong>${p.clientes}</strong></div>
        <div><span>${fs.ic("alerta")}Fiado</span><strong>${p.quantos.fiado}</strong></div>
        <div><span>${fs.ic("relogio")}Pago em parte</span><strong>${p.quantos.parcial}</strong></div>
      </section>
      <form id="filtro-pend" class="filtros" aria-label="Filtrar pendências">
        <div class="campo"><label for="f-rota">Rota</label>
          <select id="f-rota" name="rota">${opcao("", "Todas as rotas", filtro.rota)}${rotas.map((r) => opcao(r.id, r.nome, filtro.rota)).join("")}</select></div>
        <div class="campo"><label for="f-tipo">Tipo</label>
          <select id="f-tipo" name="tipo">${TIPOS.map(([v, n]) => opcao(v, n, filtro.tipo)).join("")}</select></div>
      </form>
      <div id="aviso" role="status" tabindex="-1">${aviso || ""}</div>
      <h2 id="t-pend">${p.pendencias.length} pendência${p.pendencias.length === 1 ? "" : "s"}</h2>
      ${p.pendencias.length ? `<ul class="lista pendencias com-ic com-valor" aria-labelledby="t-pend">${p.pendencias.map((x) => linha(fs, x)).join("")}</ul>`
        : fs.vazio(`Nenhuma pendência${filtro.rota || filtro.tipo ? " neste filtro" : ""}: ninguém pra cobrar.`)}
      <p><a class="botao" href="${papel === "dono" ? "#/" : "#/financeiro"}">${papel === "dono" ? "Voltar ao início" : "Caixa das rotas"}</a></p>`;
    fs.$("#filtro-pend").addEventListener("change", (e) => { filtro[e.target.name] = e.target.value; tela(fs, papel).catch(() => {}); });
    fs.conteudo.querySelectorAll(".confirmar-pix").forEach((b) => b.addEventListener("click", () => confirmar(fs, papel, b)));
    fs.conteudo.querySelectorAll(".form-receber").forEach((f) => f.addEventListener("submit", (e) => { e.preventDefault(); receber(fs, papel, f); }));
  }

  function linha(fs, x) {
    const pix = x.situacao === "a_confirmar";
    // o valor à direita: o que importa em cima, o resto embaixo em letra menor
    const valor = pix ? `Pix de <strong>${fs.reais(x.recebido_centavos)}</strong><small> a confirmar</small>`
      : `Deve <strong>${fs.reais(x.saldo_centavos)}</strong><small> de ${fs.reais(x.total_centavos)}</small>`;
    const id = x.pedido_id;
    return `<li class="pendencia" id="pend-${id}"><div>
      ${fs.bola(fs.SIT_IC[x.situacao])}<a class="cliente nome" href="#/cliente/${x.cliente_id}"><strong>${fs.esc(x.cliente)}</strong></a>
      <span class="valor">${valor}</span>
      <span>${fs.ic("caminhao")}${fs.esc(x.rota)} · desde ${fs.dataBR(x.data)} (${haQuanto(x.dias)})</span>
      <span><span class="selo selo-${x.situacao}">${fs.SITUACAO[x.situacao]}</span></span>
      ${pix ? `<button type="button" class="botao confirmar-pix" data-pedido="${id}" data-cliente="${fs.esc(x.cliente)}">${fs.ic("pix")}Confirmar pix</button>`
        : `<details class="receber"><summary>${fs.ic("dinheiro")}Registrar recebimento</summary>
        <form class="form-receber" data-pedido="${id}" data-cliente="${fs.esc(x.cliente)}" novalidate>
          <div class="campo"><label for="valor-${id}">Quanto pagou (R$)</label>
            <input id="valor-${id}" name="valor" type="text" inputmode="decimal" autocomplete="off" value="${(x.saldo_centavos / 100).toFixed(2).replace(".", ",")}"></div>
          <fieldset><legend>Como pagou</legend><div class="opcoes">
            <label><input type="radio" name="forma" value="dinheiro" checked> ${fs.ic("dinheiro")}Dinheiro</label>
            <label><input type="radio" name="forma" value="pix"> ${fs.ic("pix")}Pix</label>
          </div></fieldset>
          <p class="erro" role="alert" hidden></p>
          <button type="submit" class="botao primario">Registrar recebimento</button>
        </form></details>`}
    </div></li>`;
  }

  async function receber(fs, papel, form) {
    const erro = form.querySelector(".erro"); erro.hidden = true;
    const valor = fs.centavos(form.elements.valor.value);
    const falhar = (msg) => { erro.textContent = msg; erro.hidden = false; form.elements.valor.focus(); };
    if (!(valor > 0)) return falhar("Informe quanto o cliente pagou, em reais, maior que zero.");
    const botao = form.querySelector("button[type=submit]"); botao.disabled = true;
    try {
      const r = await fs.api("POST", `api/pedidos/${form.dataset.pedido}/recebimento`, { valor, forma: form.elements.forma.value, quem: papel, data: window.Dominio.hojeLocal() });
      const resto = r.saldo_centavos ? `Ainda deve ${fs.reais(r.saldo_centavos)} nesse pedido.` : "Pedido quitado: saiu da lista.";
      await tela(fs, papel, `<p class="cartao sucesso">Recebido <strong>${fs.reais(valor)}</strong> de <strong>${fs.esc(form.dataset.cliente)}</strong>. ${resto}</p>`);
      fs.$("#aviso").focus();
    } catch (ex) { falhar(ex.message); botao.disabled = false; }
  }

  async function confirmar(fs, papel, b) {
    b.disabled = true;
    try {
      await fs.api("POST", `api/pedidos/${b.dataset.pedido}/confirmar-pix`, { quem: papel, data: window.Dominio.hojeLocal() });
      await tela(fs, papel, `<p class="cartao sucesso">Pix de <strong>${fs.esc(b.dataset.cliente)}</strong> confirmado: saiu da lista.</p>`);
    } catch (ex) { await tela(fs, papel, `<p class="cartao aviso">${fs.esc(ex.message)}</p>`); }
    fs.$("#aviso").focus();
  }

  window.TelasPendencias = { tela };
})();
