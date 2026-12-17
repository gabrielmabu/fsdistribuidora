// As despesas do dono e do financeiro: o "A pagar" (as vencidas, as desta semana e as dos próximos 30 dias, com o
// total de cada faixa e a baixa "Pagar" em cada linha) e o "Lançar despesa" (um formulário curto: descrição,
// categoria, valor, vencimento, de quem é e se repete todo mês). As regras moram em public/shared/despesas.js.
// Usa os ajudantes do app.js (fs).
(function () {
  "use strict";
  const GRUPOS = [["fixa", "Fixas"], ["mercadoria", "Custo da mercadoria"], ["variavel", "Variáveis"]];
  const raizDe = (papel) => (papel === "dono" ? "#/despesas" : "#/financeiro/despesas");
  const curta = (rota) => rota.split(" — ")[0];
  const dataCurta = (fs, d) => fs.dataBR(d).slice(0, 5);
  // quando vence, em palavras: "venceu há 3 dias", "vence hoje", "vence amanhã", "vence em 12 dias (29/03)"
  function quando(fs, x) {
    if (x.dias < 0) return `venceu há ${-x.dias} dia${x.dias === -1 ? "" : "s"} (${dataCurta(fs, x.vencimento)})`;
    if (x.dias === 0) return "vence hoje";
    if (x.dias === 1) return "vence amanhã";
    return `vence em ${x.dias} dias (${dataCurta(fs, x.vencimento)})`;
  }
  const VAZIO = { vencidas: "Nenhuma conta vencida.", semana: "Nada vence nesta semana.", mes: "Nada mais vence nos próximos 30 dias." };

  async function aPagar(fs, papel, aviso) {
    fs.sub(papel === "dono" ? "dono · a pagar" : "financeiro · a pagar");
    const p = await fs.api("GET", "api/despesas?hoje=" + window.Dominio.hojeLocal());
    const [vencidas, semana, mes] = p.faixas;
    // a faixa do resumo (o padrão comum do Quem cobrar): o total que vence até o fim dos 30 dias, grande; as faixas numa linha
    fs.conteudo.innerHTML = `
      ${fs.cabecalho("A pagar", `Empresa e as 7 rotas · hoje, ${dataCurta(fs, p.hoje)}`)}
      <section class="faixa" aria-label="Total a pagar">
        <p class="faixa-total"><span>${fs.ic("recibo")}A pagar até ${dataCurta(fs, mes.ate)}</span> <strong id="ap-total">${fs.reais(p.total_centavos)}</strong></p>
        <p>${vencidas.despesas.length ? `<strong>${vencidas.despesas.length} vencida${vencidas.despesas.length === 1 ? "" : "s"}</strong> · ` : ""}semana ${fs.reais(semana.total_centavos)} · 30 dias ${fs.reais(mes.total_centavos)}</p>
        ${p.depois.quantas ? `<p id="ap-depois">Depois disso: ${p.depois.quantas} programada${p.depois.quantas === 1 ? "" : "s"}, ${fs.reais(p.depois.total_centavos)}</p>` : ""}
      </section>
      <p><a class="botao primario" id="ir-lancar" href="${raizDe(papel)}/nova">${fs.ic("recibo")}Lançar despesa</a></p>
      <div id="aviso" role="status" tabindex="-1">${aviso || ""}</div>
      ${p.faixas.map((f) => `
      <section aria-labelledby="t-${f.id}" id="faixa-${f.id}">
        <h2 id="t-${f.id}" class="t-lista t-faixa"><span>${f.nome}${f.ate ? `<span class="ajuda"> · até ${dataCurta(fs, f.ate)}</span>` : ""}</span> <strong>${fs.reais(f.total_centavos)}</strong></h2>
        ${f.despesas.length ? `<ul class="lista despesas com-valor" aria-labelledby="t-${f.id}">${f.despesas.map((x) => linha(fs, x, p.hoje)).join("")}</ul>`
          : `<p class="vazio">${VAZIO[f.id]}</p>`}
      </section>`).join("")}
      <p><a class="botao" href="${papel === "dono" ? "#/pendencias" : "#/financeiro"}">${papel === "dono" ? "Quem cobrar" : "Caixa das rotas"}</a></p>`;
    fs.conteudo.querySelectorAll(".form-pagar").forEach((f) => f.addEventListener("submit", (e) => { e.preventDefault(); pagar(fs, papel, f); }));
  }

  // uma linha por despesa (a lista em linhas do padrão comum): a descrição e o valor; embaixo a categoria e de quem é,
  // e quando vence; a ação "Pagar" pequena à direita, que só abre a data do pagamento quando tocada
  function linha(fs, x, hoje) {
    const id = x.id;
    return `<li class="despesa${x.dias < 0 ? " vencida" : ""}" id="desp-${id}"><div>
      <strong class="nome">${fs.esc(x.descricao)}</strong>
      <span class="valor"><strong>${fs.reais(x.valor_centavos)}</strong></span>
      <span class="de" title="${fs.esc(x.categoria_nome)}">${fs.esc(curta(x.rota))} · ${fs.esc(x.tipo_nome)}</span>
      <span class="detalhe"><span class="selo${x.dias < 0 ? " selo-diferenca" : ""}">${fs.ic(x.dias < 0 ? "alerta" : "relogio")}${quando(fs, x)}</span>${x.recorrente ? ` · <span class="sem-quebra">todo mês</span>` : ""}</span>
      <details class="receber pagar"><summary>${fs.ic("dinheiro")}Pagar<span class="so-leitor"> ${fs.esc(x.descricao)}</span></summary>
        <form class="form-pagar" data-id="${id}" data-descricao="${fs.esc(x.descricao)}" data-valor="${x.valor_centavos}" novalidate>
          <div class="campo"><label for="pago-${id}">Pago em</label>
            <input id="pago-${id}" name="data" type="date" value="${hoje}" required></div>
          <p class="erro" role="alert" hidden></p>
          <button type="submit" class="botao primario">Confirmar pagamento</button>
        </form></details>
    </div></li>`;
  }

  async function pagar(fs, papel, form) {
    const erro = form.querySelector(".erro"); erro.hidden = true;
    const data = form.elements.data.value;
    const falhar = (msg) => { erro.textContent = msg; erro.hidden = false; form.elements.data.focus(); };
    if (!data) return falhar("Informe o dia em que a despesa foi paga.");
    const botao = form.querySelector("button[type=submit]"); botao.disabled = true;
    try {
      await fs.api("POST", `api/despesas/${form.dataset.id}/pagamento`, { data });
      await aPagar(fs, papel, `<p class="cartao sucesso">${fs.ic("certo")}Paga: <strong>${fs.esc(form.dataset.descricao)}</strong>, ${fs.reais(Number(form.dataset.valor))} em ${fs.dataBR(data)}. Saiu do a pagar.</p>`);
      fs.$("#aviso").focus();
    } catch (ex) { falhar(ex.message); botao.disabled = false; }
  }

  // "Lançar despesa": o formulário curto. A categoria fixa já marca "repete todo mês" (dá pra desmarcar)
  async function lancar(fs, papel) {
    fs.sub(papel === "dono" ? "dono · lançar despesa" : "financeiro · lançar despesa");
    const [{ rotas }, p] = await Promise.all([fs.api("GET", "api/rotas"), fs.api("GET", "api/despesas?hoje=" + window.Dominio.hojeLocal())]);
    const cats = p.categorias;
    fs.conteudo.innerHTML = `
      ${fs.cabecalho("Lançar despesa", "Conta da empresa ou de uma rota, paga agora ou programada")}
      <form id="form-despesa" class="cartao" novalidate aria-label="Lançar despesa">
        <div class="campo"><label for="d-descricao">Descrição <span aria-hidden="true">*</span></label>
          <input id="d-descricao" name="descricao" maxlength="80" autocomplete="off" required placeholder="Ex.: Aluguel do galpão"></div>
        <div class="campo"><label for="d-categoria">Categoria <span aria-hidden="true">*</span></label>
          <select id="d-categoria" name="categoria" required><option value="">Escolha a categoria</option>
            ${GRUPOS.map(([tipo, nome]) => `<optgroup label="${nome}">${cats.filter((c) => c.tipo === tipo).map((c) => `<option value="${c.id}" data-tipo="${c.tipo}">${fs.esc(c.nome)}</option>`).join("")}</optgroup>`).join("")}
          </select></div>
        <div class="campo"><label for="d-valor">${fs.ic("dinheiro")}Valor (R$) <span aria-hidden="true">*</span></label>
          <input id="d-valor" name="valor" type="text" inputmode="decimal" autocomplete="off" required placeholder="0,00"></div>
        <div class="campo"><label for="d-vencimento">${fs.ic("relogio")}Vencimento <span aria-hidden="true">*</span></label>
          <input id="d-vencimento" name="vencimento" type="date" required value="${p.hoje}"></div>
        <div class="campo"><label for="d-rota">De quem é</label>
          <select id="d-rota" name="rota_id"><option value="empresa">Empresa (todas as rotas)</option>
            ${rotas.map((r) => `<option value="${r.id}">${fs.esc(r.nome)}</option>`).join("")}</select></div>
        <label class="marcar"><input type="checkbox" id="d-recorrente" name="recorrente" value="1"> Repete todo mês, no mesmo dia</label>
        <p id="erro-despesa" class="erro" role="alert" hidden></p>
        <button type="submit" class="botao primario">${fs.ic("certo")}Lançar despesa</button>
        <a class="botao" href="${raizDe(papel)}">Cancelar</a>
      </form>`;
    const form = fs.$("#form-despesa"), erro = fs.$("#erro-despesa"), repete = form.elements.recorrente;
    let mexeu = false;
    repete.addEventListener("change", () => { mexeu = true; });
    form.elements.categoria.addEventListener("change", (e) => {
      const op = e.target.selectedOptions[0];
      if (!mexeu) repete.checked = !!op && op.dataset.tipo === "fixa";
    });
    form.addEventListener("input", () => { erro.hidden = true; });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const el = form.elements, valor = fs.centavos(el.valor.value);
      const falhar = (msg, campo) => { erro.textContent = msg; erro.hidden = false; (campo || el.descricao).focus(); };
      if (el.descricao.value.trim().length < 2) return falhar("Escreva a descrição da despesa (pelo menos 2 letras).", el.descricao);
      if (!el.categoria.value) return falhar("Escolha a categoria da despesa.", el.categoria);
      if (!(valor > 0)) return falhar("Informe o valor da despesa em reais, maior que zero.", el.valor);
      if (!el.vencimento.value) return falhar("Informe o dia do vencimento.", el.vencimento);
      const botao = form.querySelector("button[type=submit]"); botao.disabled = true;
      try {
        const r = await fs.api("POST", "api/despesas", { descricao: el.descricao.value, categoria: el.categoria.value, valor,
          vencimento: el.vencimento.value, rota_id: el.rota_id.value, recorrente: repete.checked });
        const d = r.despesa, prox = r.serie[1];
        history.replaceState(null, "", raizDe(papel)); // sem disparar o roteador: a tela de baixo já vem com o aviso
        await aPagar(fs, papel, `<p class="cartao sucesso">${fs.ic("certo")}Lançada: <strong>${fs.esc(d.descricao)}</strong>, ${fs.reais(d.valor_centavos)}, vence ${fs.dataBR(d.vencimento)} (${fs.esc(curta(d.rota))}).${prox ? ` Repete todo mês: a de ${fs.dataBR(prox.vencimento)} já está programada.` : ""}</p>`);
        fs.$("#aviso").focus();
      } catch (ex) { falhar(ex.message); botao.disabled = false; }
    });
  }

  window.TelasDespesas = { aPagar, lancar };
})();
