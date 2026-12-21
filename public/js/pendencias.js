// A tela de cobrança do dono e do financeiro: fiado, pago em parte e pix a confirmar de todas as rotas, do mais antigo
// pro mais novo, com o filtro por rota e por tipo; em cada pedido, "Registrar recebimento" (tudo ou uma parte, dinheiro
// ou pix) ou "Confirmar pix". Usa os ajudantes do app.js (fs).
(function () {
  "use strict";
  const filtro = { rota: "", tipo: "" };
  const TIPOS = [["", "Todos"], ["fiado", "Fiado"], ["parcial", "Em parte"], ["pix", "Pix"]];
  // a situação curta, pra caber na linha de 327px (o ícone da frente já diz qual é)
  const CURTO = { pendente: "Fiado", parcial: "Em parte", a_confirmar: "Pix" };
  const haQuanto = (d) => (d === 0 ? "hoje" : d === 1 ? "há 1 dia" : `há ${d} dias`);

  async function tela(fs, papel, aviso) {
    fs.sub(papel === "dono" ? "dono · cobrança" : "financeiro · pendências");
    const busca = new URLSearchParams(Object.entries(filtro).filter(([, v]) => v)).toString();
    const [p, { rotas }] = await Promise.all([fs.api("GET", "api/pendencias" + (busca ? "?" + busca : "")), fs.api("GET", "api/rotas")]);
    const opcao = (v, nome, atual) => `<option value="${v}"${String(v) === atual ? " selected" : ""}>${fs.esc(nome)}</option>`;
    const n = p.pendencias.length, filtrado = filtro.rota || filtro.tipo;
    // compacta a 327px: o total numa faixa só, o tipo em pílulas numa fileira, a rota num select; a lista logo abaixo
    fs.conteudo.innerHTML = `
      ${fs.cabecalho("Quem cobrar")}
      <nav class="atalhos" aria-label="Outras telas do ${papel}"><a class="botao pequeno" id="ir-dre" href="${papel === "dono" ? "#/dre" : "#/financeiro/dre"}">${fs.ic("resultado")}DRE do mês</a>
        <a class="botao pequeno" id="ir-a-pagar" href="${papel === "dono" ? "#/despesas" : "#/financeiro/despesas"}">${fs.ic("recibo")}Despesas a pagar</a>
        <a class="botao pequeno" id="ir-desempenho" href="${papel === "dono" ? "#/desempenho" : "#/financeiro/desempenho"}">${fs.ic("resultado")}Desempenho</a></nav>
      <section class="faixa" aria-label="Total das pendências">
        <p class="faixa-total"><span>${fs.ic("relogio")}A receber${filtrado ? " (no filtro)" : ""}</span> <strong id="p-total">${fs.reais(p.a_receber_centavos)}</strong></p>
        <p>${p.quantos.fiado} fiado · ${p.quantos.parcial} em parte · ${p.clientes} cliente${p.clientes === 1 ? "" : "s"}</p>
        <p>${fs.ic("pix")}Pix a confirmar <strong id="p-pix">${fs.reais(p.a_confirmar_centavos)}</strong></p>
      </section>
      <form id="filtro-pend" class="filtros" aria-label="Filtrar pendências">
        <fieldset class="pilulas"><legend class="so-leitor">Tipo de pendência</legend>
          ${TIPOS.map(([v, nome]) => `<input type="radio" name="tipo" id="f-tipo-${v || "todos"}" value="${v}"${v === filtro.tipo ? " checked" : ""}><label for="f-tipo-${v || "todos"}">${nome}</label>`).join("")}
        </fieldset>
        <div class="filtro-rota"><label for="f-rota">Rota</label>
          <select id="f-rota" name="rota">${opcao("", "Todas as rotas", filtro.rota)}${rotas.map((r) => opcao(r.id, r.nome, filtro.rota)).join("")}</select></div>
      </form>
      <div id="aviso" role="status" tabindex="-1">${aviso || ""}</div>
      <h2 id="t-pend" class="t-lista">${n} pendência${n === 1 ? "" : "s"}<span class="ajuda">, a mais antiga primeiro</span></h2>
      ${n ? `<ul class="lista pendencias com-valor" aria-labelledby="t-pend">${p.pendencias.map((x) => linha(fs, x)).join("")}</ul>`
        : fs.vazio(`Nenhuma pendência${filtrado ? " neste filtro" : ""}: ninguém pra cobrar.`)}
      <p class="botoes"><a class="botao" href="${papel === "dono" ? "#/" : "#/financeiro"}">${papel === "dono" ? "Voltar ao início" : "Caixa das rotas"}</a></p>`;
    fs.$("#filtro-pend").addEventListener("change", (e) => { 
      filtro[e.target.name] = e.target.value; const quem = e.target.id;
      tela(fs, papel).then(() => document.getElementById(quem).focus()).catch(() => {}); // o foco fica no filtro tocado
    });
    fs.conteudo.querySelectorAll(".confirmar-pix").forEach((b) => b.addEventListener("click", () => confirmar(fs, papel, b)));
    fs.conteudo.querySelectorAll(".pix-nao-caiu").forEach((b) => b.addEventListener("click", () => naoCaiu(fs, papel, b)));
    fs.conteudo.querySelectorAll(".form-receber").forEach((f) => f.addEventListener("submit", (e) => { e.preventDefault(); receber(fs, papel, f); }));
  }

  // uma linha por pendência (o padrão comum de lista com fio): o nome e o valor à direita; embaixo a situação com o
  // ícone dela, a rota e há quanto tempo, com a ação num botão pequeno que só abre o formulário quando tocado
  function linha(fs, x) {
    const pix = x.situacao === "a_confirmar";
    // o valor em cima à direita e o resto dele ("de R$ …") logo embaixo do nome, pra linha caber em 327px
    const valor = pix ? `<span class="valor">Pix de <strong>${fs.reais(x.recebido_centavos)}</strong></span>
      <small class="de">a confirmar</small>`
      : `<span class="valor">Deve <strong>${fs.reais(x.saldo_centavos)}</strong></span>
      <small class="de">de ${fs.reais(x.total_centavos)}</small>`;
    const id = x.pedido_id;
    return `<li class="pendencia" id="pend-${id}"><div>
      <a class="cliente nome" href="#/cliente/${x.cliente_id}"><strong>${fs.esc(x.cliente)}</strong></a>
      ${valor}
      <span class="detalhe"><span class="selo selo-${x.situacao}">${fs.ic(fs.SIT_IC[x.situacao])}${CURTO[x.situacao]}</span> · ${fs.esc(x.rota.split(" — ")[0])} <span class="sem-quebra" title="desde ${fs.dataBR(x.data)}">(${haQuanto(x.dias)})</span></span>
      ${pix ? `<button type="button" class="botao pequeno confirmar-pix" data-pedido="${id}" data-cliente="${fs.esc(x.cliente)}">${fs.ic("pix")}Confirmar<span class="so-leitor"> o pix de ${fs.esc(x.cliente)}</span></button>
        <details class="nao-caiu"><summary>O pix não caiu?<span class="so-leitor"> ${fs.esc(x.cliente)}</span></summary>
          <p>Se o pix de ${fs.esc(x.cliente)} não entrou na conta, o pedido volta pra cá como fiado, pelo valor todo. O caixa da rota não muda.</p>
          <button type="button" class="botao pix-nao-caiu" data-pedido="${id}" data-cliente="${fs.esc(x.cliente)}">Não caiu: voltar a cobrar</button></details>`
        : `<details class="receber"><summary>${fs.ic("dinheiro")}Receber<span class="so-leitor"> de ${fs.esc(x.cliente)}</span></summary>
        <form class="form-receber" data-pedido="${id}" data-cliente="${fs.esc(x.cliente)}" novalidate>
          <div class="campo"><label for="valor-${id}">Quanto ${fs.esc(x.cliente)} pagou (R$)</label>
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

  // o pix que o motorista anotou não entrou na conta: o pedido volta a ser dívida do cliente (fiado), pelo valor todo
  async function naoCaiu(fs, papel, b) {
    b.disabled = true;
    try {
      const r = await fs.api("POST", `api/pedidos/${b.dataset.pedido}/pix-nao-caiu`, { quem: papel, data: window.Dominio.hojeLocal() });
      await tela(fs, papel, `<p class="cartao aviso">O pix de <strong>${fs.esc(b.dataset.cliente)}</strong> não caiu: o pedido voltou a ser cobrado como fiado (deve <strong>${fs.reais(r.saldo_centavos)}</strong>).</p>`);
    } catch (ex) { await tela(fs, papel, `<p class="cartao aviso">${fs.esc(ex.message)}</p>`); }
    fs.$("#aviso").focus();
  }

  window.TelasPendencias = { tela };
})();
