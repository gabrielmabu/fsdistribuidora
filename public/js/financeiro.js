// As telas do financeiro: as rotas do dia com quanto cada uma entrega, e o fechamento do caixa de uma rota
// (dinheiro recebido − vales = dinheiro a entregar; o financeiro conta e vê a diferença). Usa os ajudantes do app.js.
(function () {
  "use strict";

  // a diferença em palavras: o financeiro lê "Faltando R$ 20,00", não "-2000"
  function diferenca(fs, c) {
    if (c === 0) return { texto: "Bate", classe: "selo-pago", icone: "certo" };
    return { texto: `${c > 0 ? "Sobrando" : "Faltando"} ${fs.reais(Math.abs(c))}`, classe: "selo-diferenca", icone: "alerta" };
  }

  async function lista(fs) {
    fs.sub("financeiro");
    const { rotas } = await fs.api("GET", "api/rotas");
    const prontas = rotas.filter((r) => r.etapa === "conferida").length;
    const fechadas = rotas.filter((r) => r.etapa === "fechada").length;
    const aEntregar = rotas.filter((r) => r.etapa !== "sem_carga").reduce((t, r) => t + r.a_entregar_centavos, 0);
    // o financeiro fecha qualquer rota, conferida ou não (decisão do dono: o fechamento não trava no conferente)
    const ACAO = { sem_carga: "Fechar caixa", na_rua: "Fechar caixa", conferida: "Fechar caixa", fechada: "Ver" };
    fs.conteudo.innerHTML = `
      ${fs.cabecalho("Caixa das rotas de hoje", rotas.length - fechadas ? `${rotas.length - fechadas} rota${rotas.length - fechadas > 1 ? "s" : ""} com o caixa aberto${prontas ? ` (${prontas} com a volta conferida)` : ""}.` : "Todas as rotas de hoje estão com o caixa fechado.")}
      <p><a class="botao" id="ir-clientes-fin" href="#/clientes">${fs.ic("cliente")}Clientes e preços</a></p>
      <p><a class="botao" id="ir-pendencias" href="#/financeiro/pendencias">${fs.ic("relogio")}Pendências a receber de todas as rotas</a></p>
      <nav class="atalhos" aria-label="Outras telas do financeiro"><a class="botao pequeno" id="ir-dre" href="#/financeiro/dre">${fs.ic("resultado")}DRE do mês</a>
        <a class="botao pequeno" id="ir-despesas" href="#/financeiro/despesas">${fs.ic("recibo")}Despesas a pagar</a>
        <a class="botao pequeno" id="ir-desempenho" href="#/financeiro/desempenho">${fs.ic("resultado")}Desempenho</a></nav>
      <section class="faixa" aria-label="Caixa do dia" id="faixa-caixa">
        <p class="faixa-total"><span>${fs.ic("dinheiro")}A entregar hoje</span> <strong>${fs.reais(aEntregar)}</strong></p>
        <p>${rotas.length - fechadas} com o caixa aberto · ${fechadas} fechada${fechadas === 1 ? "" : "s"}</p>
      </section>
      <ul class="lista rotas com-ic com-valor com-acao fin">${rotas.map((r) => {
        const d = r.etapa === "fechada" ? diferenca(fs, r.diferenca_centavos) : null;
        // o ícone da etapa na frente e o dinheiro a entregar à direita, alinhado com as outras rotas
        return `<li><a href="#/financeiro/${r.id}">
          ${fs.bola(fs.ETAPA_IC[r.etapa])}<strong class="nome">${fs.esc(r.nome)}</strong>
          <span class="valor">${r.etapa === "sem_carga" ? "<small>não saiu hoje</small>" : `<small>a entregar </small>${fs.reais(r.a_entregar_centavos)}`}</span>
          <span class="acao${r.etapa === "conferida" ? " principal" : ""}">${ACAO[r.etapa]}</span>
          <span>${fs.esc(r.motorista)}</span>
          <span>${fs.seloEtapa(r.etapa)}${d ? ` <span class="selo ${d.classe}">${fs.ic(d.icone)}${d.texto}</span>` : ""}</span>
        </a></li>`;
      }).join("")}</ul>`;
  }

  async function rota(fs, rotaId, aviso) {
    const d = await fs.api("GET", `api/rotas/${rotaId}/dia`);
    fs.sub("caixa · " + d.rota.nome);
    const r = d.resumo, v = d.viagem, f = d.fechamento;
    let corpo;
    if (f) corpo = telaFechada(fs, f, d.rota.motorista);
    else {
      // fecha conferida ou não: o aviso só diz o que muda (depois de fechado, não entra mais pedido nem vale)
      const nota = !d.pedidos.length && !d.vales.length ? `<p class="cartao aviso" id="nota-fechar">Essa rota não lançou nada hoje. Se não saiu, feche com R$ 0,00.</p>`
        : v && !v.conferida_em ? `<p class="cartao aviso" id="nota-fechar">A volta desta rota ainda não foi conferida. Dá pra fechar o caixa agora: a conferência do caminhão fica pra depois, e a rota não aceita mais pedido nem vale.</p>` : "";
      corpo = nota + formFechar(fs, r || { dinheiro_a_entregar_centavos: 0 });
    }
    fs.conteudo.innerHTML = `
      ${fs.cabecalho(`Caixa da ${fs.esc(d.rota.nome)}`, `${fs.esc(d.rota.motorista)} · placa ${fs.esc(v ? v.placa : d.rota.placa)} · ${fs.dataBR(d.data)}`)}
      ${f ? corpo : ""}
      <section class="resumo" aria-label="Resumo do caixa">
        <div><span>${fs.ic("dinheiro")}Dinheiro recebido</span><strong>${fs.reais(r ? r.dinheiro_centavos : 0)}</strong></div>
        <div><span>${fs.ic("pix")}Pix recebido</span><strong>${fs.reais(r ? r.pix_centavos : 0)}</strong></div>
        <div><span>${fs.ic("recibo")}Vales (${d.vales.length})</span><strong>− ${fs.reais(r ? r.vales_centavos : 0)}</strong></div>
        <div><span>${fs.ic("relogio")}A receber</span><strong>${fs.reais(r ? r.a_receber_centavos : 0)}</strong></div>
        <div class="largo destaque"><span>${fs.ic("dinheiro")}Dinheiro a entregar (dinheiro − vales)</span><strong id="f-esperado">${fs.reais(r ? r.dinheiro_a_entregar_centavos : 0)}</strong></div>
      </section>
      <div id="aviso" role="status" tabindex="-1">${aviso || ""}</div>
      ${f ? "" : corpo}
      ${resumoClientes(fs, d.por_cliente || [])}
      <section aria-labelledby="t-vales-f">
        <h2 id="t-vales-f">${fs.ic("recibo")}Vales do motorista</h2>
        ${d.vales.length ? `<ul class="lista vales">${d.vales.map(fs.linhaVale).join("")}</ul>` : fs.vazio("Nenhum vale lançado hoje.")}
      </section>
      <p><a class="botao" href="#/financeiro">Outras rotas</a></p>`;
    const form = fs.$("#form-fechar");
    if (form) ligarFechar(fs, d, form);
  }

  // o resumo dos clientes do dia: quanto de cada marca, o valor e como pagou (o financeiro confere o caixa por ele)
  function resumoClientes(fs, l) {
    const qtd = (x) => [x.crystal && `${x.crystal} Crystal`, x.iaia && `${x.iaia} Iaiá`].filter(Boolean).join(" + ") || "Só vazios";
    const soma = (k) => l.reduce((t, x) => t + x[k], 0);
    return `<section aria-labelledby="t-por-cliente">
      <h2 id="t-por-cliente">${fs.ic("cliente")}Clientes do dia${l.length ? ` (${l.length})` : ""}</h2>
      ${l.length ? `<p class="apoio" id="total-por-cliente">${qtd({ crystal: soma("crystal"), iaia: soma("iaia") })} · vendido ${fs.reais(soma("total_centavos"))}</p>
      <ul class="lista com-valor por-cliente">${l.map((x) => `<li><div>
        <strong class="nome">${fs.esc(x.cliente)}</strong>
        <span class="valor">${fs.reais(x.total_centavos)}</span>
        <span>${qtd(x)} · ${fs.esc(x.pagamento)}</span>
      </div></li>`).join("")}</ul>` : fs.vazio("Nenhum pedido lançado hoje nesta rota.")}
    </section>`;
  }

  function telaFechada(fs, f, motorista) {
    const dif = diferenca(fs, f.diferenca_centavos);
    const hora = new Date(f.fechado_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    return `
    <section class="cartao fechado" aria-labelledby="t-fechado">
      ${fs.ramo("pequeno")}
      <h2 id="t-fechado">${fs.ic(dif.icone)}Caixa fechado${f.diferenca_centavos === 0 ? ": bate" : ""}</h2>
      <table class="confronto">
        <tbody>
          <tr><th scope="row">Dinheiro a entregar</th><td>${fs.reais(f.esperado_centavos)}</td></tr>
          <tr><th scope="row">Dinheiro contado</th><td id="f-contado">${fs.reais(f.contado_centavos)}</td></tr>
          <tr><th scope="row">Diferença</th><td><span class="selo ${dif.classe}" id="f-diferenca">${fs.ic(dif.icone)}${dif.texto}</span></td></tr>
        </tbody>
      </table>
      ${f.observacao ? `<p><strong>Observação:</strong> ${fs.esc(f.observacao)}</p>` : ""}
      <p id="proximo-passo"><strong>${f.diferenca_centavos === 0 ? "Nada a fazer: o caixa bateu." : `Agora: acertar ${f.diferenca_centavos < 0 ? "a falta" : "a sobra"} de ${fs.reais(Math.abs(f.diferenca_centavos))} com ${fs.esc(motorista)} antes da rota de amanhã.`}</strong></p>
      <p>Fechado às ${hora}${f.quem ? ` por ${fs.esc(f.quem)}` : ""}. A rota não aceita mais pedido nem vale hoje.</p>
    </section>`;
  }

  function formFechar(fs, r) {
    return `
    <form id="form-fechar" class="cartao" novalidate aria-labelledby="t-fechar">
      <h2 id="t-fechar">${fs.ic("dinheiro")}Fechar o caixa</h2>
      <p class="apoio">Conte o dinheiro que o motorista entregou. Depois de fechado, a rota não aceita mais pedido nem vale.</p>
      <div class="campo">
        <label for="contado">${fs.ic("dinheiro")}Dinheiro contado (R$) <span aria-hidden="true">*</span></label>
        <input id="contado" name="contado" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00" required aria-describedby="previa-dif">
        <output id="previa-dif" for="contado" class="ajuda" aria-live="polite">A entregar: ${fs.reais(r.dinheiro_a_entregar_centavos)}</output>
      </div>
      <div class="campo">
        <label for="obs-fechar">Observação <span class="ajuda">(opcional)</span></label>
        <input id="obs-fechar" name="observacao" maxlength="140" autocomplete="off" placeholder="Ex.: faltou o troco de um cliente">
      </div>
      <p id="erro-fechar" class="erro" role="alert" hidden></p>
      <button type="submit" class="botao primario">${fs.ic("certo")}Fechar caixa</button>
    </form>`;
  }

  function ligarFechar(fs, d, form) {
    const erro = fs.$("#erro-fechar"), previa = fs.$("#previa-dif"), esperado = d.resumo.dinheiro_a_entregar_centavos;
    const campo = form.elements.contado;
    campo.addEventListener("input", () => {
      erro.hidden = true;
      const c = fs.centavos(campo.value);
      previa.textContent = Number.isFinite(c) && c >= 0 ? `Diferença: ${diferenca(fs, c - esperado).texto}` : `A entregar: ${fs.reais(esperado)}`;
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      erro.hidden = true;
      const contado = fs.centavos(campo.value);
      const falhar = (msg) => { erro.textContent = msg; erro.hidden = false; campo.focus(); };
      if (!campo.value.trim()) return falhar("Informe quanto dinheiro foi contado, em reais.");
      if (!(contado >= 0)) return falhar("O dinheiro contado precisa ser um valor em reais, de zero pra cima.");
      const botao = form.querySelector("button[type=submit]"); botao.disabled = true;
      try {
        const r = await fs.api("POST", `api/rotas/${d.rota.id}/fechamento`, { contado, observacao: form.elements.observacao.value });
        const dif = diferenca(fs, r.fechamento.diferenca_centavos);
        await rota(fs, d.rota.id, `<p class="cartao sucesso">Caixa da ${fs.esc(d.rota.nome)} fechado. Diferença: <strong>${dif.texto}</strong>.</p>`);
        fs.$("#aviso").focus();
      } catch (ex) { falhar(ex.message); botao.disabled = false; }
    });
  }

  window.TelasFinanceiro = { lista, rota };
})();
