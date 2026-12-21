// As telas da F.S. Distribuidora. Rotas por "#/…" pra abrir igual no servidor e na demonstração do Pages.
(function () {
  "use strict";
  const $ = (s, el) => (el || document).querySelector(s);
  const conteudo = $("#conteudo");
  const MARCAS = [{ id: "crystal", nome: "Crystal 20L" }, { id: "iaia", nome: "Iaiá 20L" }];
  const reais = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const SITUACAO = { pago: "Pago", parcial: "Pago em parte", pendente: "Fiado — a receber", a_confirmar: "Pix a confirmar" };
  const ETAPA = { sem_carga: "Sem carga lançada", na_rua: "Na rua", conferida: "Volta conferida", fechada: "Caixa fechado" };
  // os ícones do conjunto da F.S. (public/icones.svg): decorativos, sempre ao lado de um texto que já diz tudo.
  // Caminho relativo: o sprite é da mesma origem no servidor e na demonstração em /fsdistribuidora/app/.
  const ic = (id, classe) => `<svg class="ic${classe ? " " + classe : ""}" aria-hidden="true" focusable="false" width="24" height="24"><use href="icones.svg#ic-${id}"/></svg>`;
  const bola = (id) => `<span class="ic-bola">${ic(id)}</span>`;
  const ETAPA_IC = { sem_carga: "relogio", na_rua: "caminhao", conferida: "prancheta", fechada: "certo" };
  const SIT_IC = { pago: "certo", parcial: "relogio", pendente: "alerta", a_confirmar: "pix" };
  // a ilustração do ramo (public/ramo.svg, feita no projeto): o caminhão com os garrafões, decorativa, nos respiros
  const ramo = (classe) => `<img class="ramo${classe ? " " + classe : ""}" src="ramo.svg" alt="" aria-hidden="true" width="320" height="140">`;
  // lista vazia: a ilustração pequena e a frase do que falta
  const vazio = (texto) => `<div class="vazio-ramo">${ramo("pequeno")}<p class="vazio">${texto}</p></div>`;
  // o cabeçalho comum de toda tela: o título e a linha de quem/quando à esquerda, o caminhão do ramo pequeno à direita
  // (o título já vem escapado por quem chama)
  const cabecalho = (titulo, apoio) => `<header class="cab-tela"><div><h1>${titulo}</h1>${apoio ? `<p class="apoio">${apoio}</p>` : ""}</div>${ramo("mini")}</header>`;
  const seloEtapa = (e, extra) => `<span class="selo selo-${e}">${ic(ETAPA_IC[e])}${ETAPA[e]}${extra || ""}</span>`;
  // a troca de água avariada no cliente: baixa ou verde, por marca (os mesmos nomes da API)
  const TROCAS = [["troca_baixa_crystal", "Crystal baixa"], ["troca_verde_crystal", "Crystal verde"],
    ["troca_baixa_iaia", "Iaiá baixa"], ["troca_verde_iaia", "Iaiá verde"]];
  const textoTroca = (p) => TROCAS.filter(([k]) => p[k]).map(([k, nome]) => `${p[k]} ${nome}`).join(" + ");
  let clienteEscolhido = null; // o cliente recém-cadastrado já vem escolhido no pedido
  const dataBR = (d) => d ? d.split("-").reverse().join("/") : "";
  const TIPOS_VALE = [{ id: "combustivel", nome: "Combustível" }, { id: "diaria", nome: "Diária" },
    { id: "almoco", nome: "Almoço" }, { id: "reparo", nome: "Reparo mecânico" }]; // o id é também o do ícone
  const nomeVale = (id) => (TIPOS_VALE.find((t) => t.id === id) || { nome: "Vale" }).nome;
  // "12,50" ou "1.250,00" → centavos; vazio ou inválido → NaN (a API responde com a frase)
  const centavos = (txt) => Math.round(parseFloat(String(txt || "").replace(/\s|R\$/g, "").replace(/\./g, "").replace(",", ".")) * 100);

  function sub(t) { $("#topo-sub").textContent = t; }
  function erroNaTela(e) {
    conteudo.innerHTML = `<section class="cartao aviso" role="alert"><h1>Não deu pra abrir</h1><p>${esc(e.message)}</p><p><a class="botao" href="#/">Voltar ao início</a></p></section>`;
    document.body.dataset.pronto = location.hash || "#/";
  }

  // os tetos por campo (os mesmos da API): o caminhão leva ~700 águas, até 1.500; um pedido é a porta de um cliente
  const MAX = { caminhao: 1500, pedido: 300, comodato: 999 };
  const milhar = (n) => n.toLocaleString("pt-BR");
  // um campo de quantidade: digita-se o número direto (teclado numérico; o toque seleciona o que está lá, então
  // "700" substitui o 0) e o − e + ficam pro ajuste fino
  function contador(nome, rotulo, valor, max, icone) {
    const id = "c-" + nome, teto = max || MAX.pedido;
    return `<div class="contador">
      <label for="${id}">${icone ? ic(icone) : ""}${esc(rotulo)}</label>
      <div class="contador-linha">
        <button type="button" class="menos" data-alvo="${id}" aria-label="Diminuir ${esc(rotulo)}">−</button>
        <input id="${id}" name="${nome}" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="${String(teto).length}"
          autocomplete="off" enterkeyhint="next" data-max="${teto}" value="${valor || 0}">
        <button type="button" class="mais" data-alvo="${id}" aria-label="Aumentar ${esc(rotulo)}">+</button>
      </div>
    </div>`;
  }
  function ligarContadores(raiz, aoMudar) {
    raiz.querySelectorAll(".menos, .mais").forEach((b) => b.addEventListener("click", () => {
      const i = document.getElementById(b.dataset.alvo);
      const n = Math.max(0, Math.min(Number(i.dataset.max), (parseInt(i.value, 10) || 0) + (b.classList.contains("mais") ? 1 : -1)));
      i.value = n; i.dispatchEvent(new Event("input", { bubbles: true }));
    }));
    raiz.querySelectorAll(".contador input").forEach((i) => {
      i.addEventListener("focus", () => i.select());
      i.addEventListener("input", () => { const so = i.value.replace(/\D/g, ""); if (so !== i.value) i.value = so; });
    });
    if (aoMudar) raiz.addEventListener("input", aoMudar);
  }
  const num = (form, nome) => parseInt(form.elements[nome] && form.elements[nome].value, 10) || 0;

  async function escolherRota(papel) {
    sub(papel === "motorista" ? "motorista" : "conferente de carga");
    const { rotas } = await api("GET", "api/rotas");
    // o padrão comum: a faixa com quantas rotas há em cada etapa no topo; uma linha por rota com UMA ação à direita
    const quantas = (e) => rotas.filter((r) => e.includes(r.etapa)).length;
    const ACAO = papel === "motorista" ? { sem_carga: "Abrir", na_rua: "Pedidos", conferida: "Abrir", fechada: "Abrir" }
      : { sem_carga: "Lançar carga", na_rua: "Conferir", conferida: "Ver", fechada: "Ver" };
    conteudo.innerHTML = `
      ${cabecalho(papel === "motorista" ? "Qual é a sua rota hoje?" : "Rotas de hoje")}
      <section class="faixa" aria-label="Rotas em cada etapa" id="faixa-rotas">
        <p class="faixa-total"><span>${ic("caminhao")}Na rua agora</span> <strong>${quantas(["na_rua"])} de ${rotas.length}</strong></p>
        <p>${quantas(["sem_carga"])} sem carga · ${quantas(["conferida", "fechada"])} com a volta conferida${quantas(["fechada"]) ? ` (${quantas(["fechada"])} com o caixa fechado)` : ""}</p>
      </section>
      <ul class="lista rotas com-ic com-valor com-acao">${rotas.map((r) => `
        <li><a href="#/${papel}/${r.id}">
          ${bola("caminhao")}<strong class="nome">${esc(r.nome)}</strong>
          <span class="acao">${ACAO[r.etapa]}</span>
          <span>${esc(r.motorista)} · <span class="sem-quebra">${esc(r.placa)}</span></span>
          <span>${seloEtapa(r.etapa, r.pedidos ? ` · ${r.pedidos} pedido${r.pedidos > 1 ? "s" : ""}` : "")}</span>
        </a></li>`).join("")}</ul>`;
  }

  // ── motorista: o dia da rota e o pedido ─────────────────────────────────────────
  async function diaMotorista(rotaId, aviso) {
    const d = await api("GET", `api/rotas/${rotaId}/dia`);
    sub(d.rota.nome);
    const r = d.resumo;
    const conferida = d.viagem && d.viagem.conferida_em;
    conteudo.innerHTML = `
      ${cabecalho(esc(d.rota.nome), `${esc(d.rota.motorista)} · placa ${esc(d.viagem ? d.viagem.placa : d.rota.placa)} · ${dataBR(d.data)}`)}
      ${!d.viagem || !d.viagem.carga_conferida ? `<p class="cartao aviso">A carga da manhã ainda não foi lançada pelo conferente. Você já pode lançar pedidos.</p>` : ""}
      <section class="resumo" aria-label="Resumo do dia">
        <div><span>${ic("garrafao")}No caminhão</span><strong>${r ? `${r.na_carga_crystal} Crystal · ${r.na_carga_iaia} Iaiá` : "—"}</strong></div>
        <div><span>${ic("dinheiro")}Dinheiro recebido</span><strong>${reais(r ? r.dinheiro_centavos : 0)}</strong></div>
        <div><span>${ic("pix")}Pix recebido</span><strong>${reais(r ? r.pix_centavos : 0)}</strong></div>
        <div><span>${ic("relogio")}A receber</span><strong>${reais(r ? r.a_receber_centavos : 0)}</strong></div>
        <div><span>${ic("recibo")}Vales do dia</span><strong id="r-vales">${reais(r ? r.vales_centavos : 0)}</strong></div>
        <div class="largo destaque"><span>${ic("dinheiro")}Dinheiro a entregar (dinheiro − vales)</span><strong id="r-entregar">${reais(r ? r.dinheiro_a_entregar_centavos : 0)}</strong></div>
      </section>
      <div id="aviso" role="status" tabindex="-1">${aviso || ""}</div>
      ${cartaoGuardados(rotaId)}
      ${conferida ? `<p class="cartao">A volta desta rota já foi conferida: os pedidos de hoje estão fechados.</p>` : formPedido(d)}
      <section aria-labelledby="t-pedidos">
        <h2 id="t-pedidos">Pedidos de hoje${d.pedidos.length ? ` (${d.pedidos.length})` : ""}</h2>
        ${listaPedidos(d.pedidos, !conferida && !d.fechamento)}
      </section>
      <section aria-labelledby="t-vales">
        <h2 id="t-vales">${ic("recibo")}Vales do dia</h2>
        <p class="apoio">Gasto da rota pago com o dinheiro recebido. Sai do dinheiro a entregar, com a foto do comprovante.</p>
        ${d.vales.length ? `<ul class="lista vales">${d.vales.map(linhaVale).join("")}</ul>` : vazio("Nenhum vale lançado hoje.")}
        ${d.fechamento ? `<div class="cartao respiro" id="caixa-fechado">${ramo("pequeno")}<p>O financeiro já fechou o caixa desta rota: não entra mais vale hoje. Bom descanso!</p></div>`
          : `<details class="lancar-vale" id="lancar-vale"><summary class="botao" id="abrir-vale">${ic("recibo")}Novo vale</summary>${formVale()}</details>`}
      </section>`;
    if (!conferida) ligarPedido(d);
    conteudo.querySelectorAll(".descartar-guardado").forEach((b) => b.addEventListener("click", () => {
      window.Planilha.descartarGuardado(b.dataset.guardado);
      diaMotorista(rotaId, `<p class="cartao">Pedido guardado descartado. Se ainda vale, lance de novo.</p>`).then(() => $("#aviso").focus());
    }));
    conteudo.querySelectorAll(".cancelar-pedido").forEach((b) => b.addEventListener("click", () => cancelarPedido(rotaId, b)));
    if (!d.fechamento) ligarVale(d);
    clienteEscolhido = null;
  }

  // sem sinal na rua (modo planilha): os pedidos que estão só neste aparelho, esperando a internet
  function cartaoGuardados(rotaId) {
    const l = window.MODO === "planilha" && window.Planilha ? window.Planilha.guardados(rotaId) : [];
    if (!l.length) return "";
    const esperando = l.filter((g) => !g.recusa), recusados = l.filter((g) => g.recusa);
    const qtd = (g) => [g.corpo.crystal && `${g.corpo.crystal} Crystal`, g.corpo.iaia && `${g.corpo.iaia} Iaiá`].filter(Boolean).join(" + ") || "só vazios";
    return `<section class="cartao aviso guardados" id="guardados" aria-labelledby="t-guardados">
      ${esperando.length ? `<h2 id="t-guardados">${esperando.length === 1 ? "1 pedido guardado" : `${esperando.length} pedidos guardados`} no aparelho</h2>
        <p>Feito${esperando.length > 1 ? "s" : ""} sem sinal. Vai${esperando.length > 1 ? "o" : ""} pra planilha sozinho${esperando.length > 1 ? "s" : ""} quando a internet voltar: não lance de novo.</p>
        <ul>${esperando.map((g) => `<li><strong>${esc(g.cliente)}</strong>: ${qtd(g)}</li>`).join("")}</ul>` : `<h2 id="t-guardados">Pedido que a planilha não aceitou</h2>`}
      ${recusados.map((g) => `<div class="recusado"><p><strong>${esc(g.cliente)}</strong> (${qtd(g)}): ${esc(g.recusa)}</p>
        <button type="button" class="botao descartar-guardado" data-guardado="${esc(g.guardado_em)}">Entendi, descartar</button></div>`).join("")}
    </section>`;
  }

  // um dia de rota tem dezenas de pedidos: os mais recentes à vista, o resto a um toque
  const A_VISTA = 8;
  function listaPedidos(pedidos, podeCancelar) {
    if (!pedidos.length) return vazio("Nenhum pedido lançado ainda hoje. O primeiro entra no formulário acima.");
    const resto = pedidos.slice(A_VISTA);
    const linha = (p) => linhaPedido(p, podeCancelar);
    return `<ul class="lista pedidos com-ic com-valor">${pedidos.slice(0, A_VISTA).map(linha).join("")}</ul>
      ${resto.length ? `<details class="mais-pedidos"><summary>Ver os outros ${resto.length} pedidos</summary>
        <ul class="lista pedidos com-ic com-valor">${resto.map(linha).join("")}</ul></details>` : ""}`;
  }

  // pedido lançado errado: some inteiro (o garrafão e o dinheiro voltam) e o motorista lança de novo, certo
  async function cancelarPedido(rotaId, b) {
    b.disabled = true;
    let aviso;
    try {
      await api("POST", `api/pedidos/${b.dataset.pedido}/cancelar`, {});
      aviso = `<p class="cartao sucesso">O pedido de <strong>${esc(b.dataset.cliente)}</strong> foi cancelado. Se era pra corrigir, lance de novo, certo.</p>`;
    } catch (ex) { aviso = `<p class="cartao aviso">${esc(ex.message)}</p>`; }
    await diaMotorista(rotaId, aviso);
    $("#aviso").focus();
  }

  // um pedido por linha: o nome, a quantidade e o valor à direita; embaixo, numa linha só, a situação (e a troca, se houve)
  function linhaPedido(p, podeCancelar) {
    const ent = [p.crystal && `${p.crystal} Crystal`, p.iaia && `${p.iaia} Iaiá`].filter(Boolean).join(" + ") || "Só vazios";
    const vaz = p.vazios_crystal + p.vazios_iaia;
    return `<li><a href="#/cliente/${p.cliente_id}">
      ${bola(SIT_IC[p.situacao] || "relogio")}<strong class="nome">${esc(p.cliente)}</strong>
      <span class="valor">${reais(p.total_centavos)}</span>
      <span>${ent}${vaz ? ` · ${vaz} vazio${vaz > 1 ? "s" : ""}` : ""} · <span class="selo selo-${p.situacao}">${SITUACAO[p.situacao] || "Sem cobrança"}${p.situacao === "parcial" ? ` (${reais(p.recebido_centavos)})` : ""}</span></span>
      ${textoTroca(p) ? `<span>Trocou avariada: ${textoTroca(p)}</span>` : ""}
    </a>${podeCancelar ? `<details class="cancelar"><summary>Lançou errado?<span class="so-leitor"> Pedido de ${esc(p.cliente)}</span></summary>
      <p>Cancelar apaga o pedido de ${esc(p.cliente)}: os garrafões e o valor saem da conta. Depois é só lançar de novo, certo.</p>
      <button type="button" class="botao cancelar-pedido" data-pedido="${p.id}" data-cliente="${esc(p.cliente)}">Cancelar este pedido</button></details>` : ""}</li>`;
  }

  function linhaVale(v) {
    const nome = nomeVale(v.tipo);
    return `<li><details class="vale">
      <summary><img class="miniatura" src="${esc(v.foto)}" alt="" width="48" height="64">
        <span><strong>${esc(nome)} · ${reais(v.valor_centavos)}</strong>${v.observacao ? `<span>${esc(v.observacao)}</span>` : ""}<span class="link-pequeno">Ver comprovante</span></span>
      </summary>
      <img class="foto-grande" src="${esc(v.foto)}" alt="Comprovante do vale de ${esc(nome)}, ${reais(v.valor_centavos)}">
    </details></li>`;
  }

  function formVale() {
    return `
    <form id="form-vale" class="cartao" aria-labelledby="t-novo-vale" novalidate>
      <h3 id="t-novo-vale" class="so-leitor">Lançar vale</h3>
      <fieldset><legend>Tipo do vale</legend>
        <div class="opcoes">${TIPOS_VALE.map((t) => `<label><input type="radio" name="tipo_vale" value="${t.id}"> ${ic(t.id)}${t.nome}</label>`).join("")}</div>
      </fieldset>
      <div class="campo">
        <label for="valor-vale">Valor (R$) <span aria-hidden="true">*</span></label>
        <input id="valor-vale" name="valor_vale" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00" required>
      </div>
      <div class="campo">
        <span class="rotulo" id="r-foto">Foto do comprovante <span aria-hidden="true">*</span></span>
        <input id="foto-vale" class="arquivo-oculto" name="foto_vale" type="file" accept="image/*" capture="environment" required aria-labelledby="r-foto rf-acao" aria-describedby="ajuda-foto">
        <label for="foto-vale" class="botao foto" id="rf-acao">${ic("camera")}<span id="foto-texto">Tirar foto do comprovante</span></label>
        <span id="ajuda-foto" class="ajuda">Tire a foto do cupom ou da nota. O app diminui a foto antes de enviar.</span>
        <img id="previa-vale" class="previa" alt="Prévia da foto do comprovante" hidden>
      </div>
      <div class="campo">
        <label for="obs-vale">Observação</label>
        <input id="obs-vale" name="obs_vale" maxlength="140" autocomplete="off" placeholder="Ex.: posto da saída da cidade">
      </div>
      <p id="erro-vale" class="erro" role="alert" hidden></p>
      <button type="submit" class="botao secundario">${ic("recibo")}Lançar vale</button>
    </form>`;
  }

  // a foto do celular tem vários MB: reduz num canvas pra um JPEG pequeno (lado maior 800px) antes de guardar
  function reduzirFoto(arquivo) {
    return new Promise((ok, falha) => {
      const url = URL.createObjectURL(arquivo);
      const img = new Image();
      img.onload = () => {
        const escala = Math.min(1, 800 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.naturalWidth * escala));
        c.height = Math.max(1, Math.round(img.naturalHeight * escala));
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c.toDataURL("image/jpeg", 0.6));
      };
      img.onerror = () => { URL.revokeObjectURL(url); falha(new Error("Não deu pra abrir essa foto: tire a foto de novo.")); };
      img.src = url;
    });
  }

  function ligarVale(d) {
    const form = $("#form-vale");
    const erro = $("#erro-vale"), previa = $("#previa-vale"), campoFoto = form.elements.foto_vale;
    let foto = null;
    const mostrar = (msg, campo) => { erro.textContent = msg; erro.hidden = false; if (campo) campo.focus(); };
    form.addEventListener("input", () => { erro.hidden = true; });
    campoFoto.addEventListener("change", async () => {
      foto = null; previa.hidden = true;
      const arq = campoFoto.files && campoFoto.files[0];
      if (!arq) return;
      try { foto = await reduzirFoto(arq); previa.src = foto; previa.hidden = false; $("#foto-texto").textContent = "Tirar outra foto"; }
      catch (ex) { mostrar(ex.message, campoFoto); }
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      erro.hidden = true;
      const tipo = form.elements.tipo_vale.value;
      const valor = centavos(form.elements.valor_vale.value);
      if (!tipo) return mostrar("Escolha o tipo do vale: combustível, diária, almoço ou reparo mecânico.", form.querySelector("input[name=tipo_vale]"));
      if (!(valor > 0)) return mostrar("Informe o valor do vale em reais, maior que zero.", form.elements.valor_vale);
      if (!foto) return mostrar("Anexe a foto do comprovante: sem ela o vale não pode ser descontado.", campoFoto);
      const botao = form.querySelector("button[type=submit]"); botao.disabled = true;
      try {
        const r = await api("POST", `api/rotas/${d.rota.id}/vales`, { tipo, valor, foto, observacao: form.elements.obs_vale.value });
        await diaMotorista(d.rota.id, `<p class="cartao sucesso">Vale de <strong>${esc(nomeVale(r.vale.tipo))}</strong> de <strong>${reais(r.vale.valor_centavos)}</strong> lançado. Dinheiro a entregar agora: <strong>${reais(r.dia.resumo.dinheiro_a_entregar_centavos)}</strong>.</p>`);
        $("#aviso").focus();
      } catch (ex) { mostrar(ex.message); botao.disabled = false; }
    });
  }

  function formPedido(d) {
    return `
    <form id="form-pedido" class="cartao" aria-labelledby="t-novo" novalidate>
      <h2 id="t-novo">Novo pedido</h2>
      <p class="apoio etapa" id="etapa-pedido" aria-live="polite"></p>
      <div class="campo">
        <label for="cliente">${ic("cliente")}Cliente <span aria-hidden="true">*</span></label>
        <select id="cliente" name="cliente_id" required>
          <option value="">Escolha o cliente</option>
          ${d.clientes.map((c) => `<option value="${c.id}"${c.id === clienteEscolhido ? " selected" : ""}>${esc(c.nome)}</option>`).join("")}
        </select>
        <a class="link-pequeno" href="#/motorista/${d.rota.id}/cliente-novo">Cliente novo nesta rota</a>
      </div>
      <fieldset><legend>Águas cheias entregues</legend>
        ${MARCAS.map((m) => contador(m.id, m.nome, 0, MAX.pedido, "garrafao")).join("")}
      </fieldset>
      <fieldset><legend>Garrafões vazios que subiram no caminhão</legend>
        <p class="apoio" id="ajuda-vazios">Repete o que foi entregue: mude só se voltou diferente.</p>
        ${MARCAS.map((m) => contador("vazios_" + m.id, "Vazios " + m.nome.replace(" 20L", ""), 0, MAX.pedido, "garrafao")).join("")}
      </fieldset>
      <details class="troca" id="troca">
        <summary>${ic("alerta")}Troca de água avariada (baixa ou verde)</summary>
        <fieldset><legend>Avariadas que o cliente devolveu e trocou por uma boa da carga</legend>
          <p class="apoio">Não cobra e não muda os garrafões do cliente. A boa sai da carga e a avariada volta no caminhão pra conferência.</p>
          ${TROCAS.map(([k, nome]) => contador(k, nome, 0, MAX.pedido, "alerta")).join("")}
        </fieldset>
      </details>
      <p class="total">Total do pedido: <strong id="total">${reais(0)}</strong><span class="ajuda" id="preco-cliente"></span></p>
      <fieldset><legend>Pagamento</legend>
        <div class="opcoes">
          <label><input type="radio" name="tipo" value="total" checked> Pagou tudo</label>
          <label><input type="radio" name="tipo" value="parcial"> Pagou uma parte</label>
          <label><input type="radio" name="tipo" value="fiado"> Fiado (paga depois)</label>
        </div>
        <div class="opcoes" id="formas">
          <label><input type="radio" name="forma" value="dinheiro" checked> ${ic("dinheiro")}Dinheiro</label>
          <label><input type="radio" name="forma" value="pix"> ${ic("pix")}Pix</label>
        </div>
        <div class="campo" id="campo-valor" hidden>
          <label for="valor">Quanto pagou agora (R$)</label>
          <input id="valor" name="valor" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00">
        </div>
      </fieldset>
      <p id="erro-pedido" class="erro" role="alert" hidden></p>
      <button type="submit" class="botao primario">${ic("garrafao")}Lançar pedido</button>
    </form>`;
  }

  function ligarPedido(d) {
    const form = $("#form-pedido");
    // quase sempre volta um vazio pra cada cheia entregue: o vazio acompanha a entrega até o motorista mexer nele
    MARCAS.forEach((m) => { form.elements["vazios_" + m.id].dataset.auto = "1"; });
    form.addEventListener("input", (e) => {
      const nome = e.target.name || "";
      if (nome.startsWith("vazios_")) { e.target.dataset.auto = "0"; return; }
      const vaz = form.elements["vazios_" + nome];
      if (vaz && vaz.dataset.auto === "1") vaz.value = num(form, nome);
    });
    // o preço de cada cliente (o combinado com ele ou o da tabela) vem junto da lista de clientes da rota
    const precoDe = () => { const c = d.clientes.find((x) => String(x.id) === form.elements.cliente_id.value); return c ? c.precos : null; };
    const atualizar = () => {
      const p = precoDe();
      $("#total").textContent = p ? reais(num(form, "crystal") * p.crystal + num(form, "iaia") * p.iaia) : reais(0);
      $("#preco-cliente").textContent = p ? `Preço deste cliente: Crystal ${reais(p.crystal)} · Iaiá ${reais(p.iaia)}` : "";
      const tipo = form.elements.tipo.value;
      $("#formas").hidden = tipo === "fiado";
      $("#campo-valor").hidden = tipo !== "parcial";
    };
    ligarContadores(form, atualizar);
    form.addEventListener("change", atualizar);
    // o cabeçalho do pedido diz de quem é e em que etapa está: escolher o cliente, as águas, o pagamento
    const titulo = () => {
      const op = form.elements.cliente_id.selectedOptions[0];
      $("#t-novo").innerHTML = form.elements.cliente_id.value ? `Pedido de ${esc(op.textContent)}` : "Novo pedido";
      $("#etapa-pedido").textContent = form.elements.cliente_id.value ? "Agora: as águas, os vazios e o pagamento" : "Primeiro: escolha o cliente";
    };
    form.elements.cliente_id.addEventListener("change", titulo); titulo();
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const erro = $("#erro-pedido"); erro.hidden = true;
      const tipo = form.elements.tipo.value;
      const corpo = {
        cliente_id: form.elements.cliente_id.value, crystal: num(form, "crystal"), iaia: num(form, "iaia"),
        vazios_crystal: num(form, "vazios_crystal"), vazios_iaia: num(form, "vazios_iaia"),
        ...Object.fromEntries(TROCAS.map(([k]) => [k, num(form, k)])),
        pagamento: { tipo, forma: form.elements.forma.value },
      };
      if (tipo === "parcial") corpo.pagamento.valor = centavos(form.elements.valor.value);
      if (!corpo.cliente_id) { erro.textContent = "Escolha o cliente do pedido."; erro.hidden = false; form.elements.cliente_id.focus(); return; }
      const botao = form.querySelector("button[type=submit]"); botao.disabled = true;
      try {
        const r = await api("POST", `api/rotas/${d.rota.id}/pedidos`, corpo);
        const c = r.cliente, troca = textoTroca(r.pedido);
        await diaMotorista(d.rota.id, `<p class="cartao sucesso">Pedido lançado para <strong>${esc(c.nome)}</strong>. Garrafões com ele agora: <strong>${c.comodato.crystal} Crystal</strong> e <strong>${c.comodato.iaia} Iaiá</strong>.${troca ? ` Troca de avariada: <strong>${troca}</strong>, sem cobrar; a avariada volta no caminhão.` : ""} <a href="#/cliente/${c.id}">Ver conta do cliente</a></p>`);
        $("#aviso").focus();
      } catch (ex) {
        if (ex.guardado) { await diaMotorista(d.rota.id, `<p class="cartao aviso">${esc(ex.message)}</p>`); $("#aviso").focus(); return; }
        erro.textContent = ex.message; erro.hidden = false; botao.disabled = false;
      }
    });
    atualizar();
  }

  function clienteNovo(rotaId) {
    sub("cliente novo");
    conteudo.innerHTML = `
      ${cabecalho("Cliente novo")}
      <form id="form-cliente" class="cartao" novalidate>
        <div class="campo"><label for="nome">Nome do cliente <span aria-hidden="true">*</span></label>
          <input id="nome" name="nome" required maxlength="80" autocomplete="off"></div>
        <div class="campo"><label for="endereco">Endereço</label>
          <input id="endereco" name="endereco" maxlength="160" autocomplete="off"></div>
        <div class="campo"><label for="telefone">Telefone</label>
          <input id="telefone" name="telefone" type="tel" inputmode="tel" maxlength="30" autocomplete="off"></div>
        <fieldset><legend>Preço combinado com ele</legend>
          <p class="apoio">Deixe vazio pra cobrar o preço da tabela. O financeiro confere depois.</p>
          <div class="campo"><label for="preco-crystal">Crystal (R$)</label>
            <input id="preco-crystal" name="preco_crystal" inputmode="decimal" autocomplete="off" placeholder="preço da tabela"></div>
          <div class="campo"><label for="preco-iaia">Iaiá (R$)</label>
            <input id="preco-iaia" name="preco_iaia" inputmode="decimal" autocomplete="off" placeholder="preço da tabela"></div>
        </fieldset>
        <fieldset><legend>Garrafões que já estão com ele</legend>
          ${contador("comodato_crystal", "Crystal", 0, MAX.comodato)}${contador("comodato_iaia", "Iaiá", 0, MAX.comodato)}
        </fieldset>
        <p id="erro-cliente" class="erro" role="alert" hidden></p>
        <button class="botao primario" type="submit">Cadastrar cliente</button>
        <a class="botao" href="#/motorista/${rotaId}">Cancelar</a>
      </form>`;
    const form = $("#form-cliente");
    ligarContadores(form);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const pr = (v) => (String(v).trim() ? centavos(v) : null);
        const c = await api("POST", "api/clientes", { nome: form.elements.nome.value, endereco: form.elements.endereco.value, rota_id: rotaId,
          telefone: form.elements.telefone.value, preco_crystal: pr(form.elements.preco_crystal.value), preco_iaia: pr(form.elements.preco_iaia.value),
          comodato_crystal: num(form, "comodato_crystal"), comodato_iaia: num(form, "comodato_iaia") });
        clienteEscolhido = c.id;
        location.hash = `#/motorista/${rotaId}`;
      } catch (ex) { const er = $("#erro-cliente"); er.textContent = ex.message; er.hidden = false; }
    });
  }

  // ── conta corrente de garrafões do cliente ──────────────────────────────────────
  async function contaCliente(id) {
    const c = await api("GET", `api/clientes/${id}`);
    sub("conta do cliente");
    const primeiro = (c.extrato.find((m) => m.data) || {}).data;
    conteudo.innerHTML = `
      ${cabecalho(esc(c.nome), esc(c.rota) + (c.endereco ? " · " + esc(c.endereco) : ""))}
      <section class="faixa" aria-label="Garrafões em comodato e o que deve">
        <p class="faixa-total"><span>${ic("garrafao")}Com o cliente</span> <strong><span id="saldo-crystal">${c.comodato.crystal}</span> Crystal · <span id="saldo-iaia">${c.comodato.iaia}</span> Iaiá</strong></p>
        <p>${ic("relogio")}${c.devendo_centavos ? `Devendo <strong>${reais(c.devendo_centavos)}</strong>` : "Não deve nada"}</p>
        <p id="cli-pedidos">${(() => { const p = c.extrato.filter((m) => m.data); return p.length ? `${p.length} pedido${p.length > 1 ? "s" : ""} · o último em ${dataBR(p[p.length - 1].data)}` : "Nenhum pedido ainda"; })()}</p>
      </section>
      <h2 id="t-extrato" class="t-lista">Movimento dos garrafões<span class="ajuda">, o mais novo primeiro</span></h2>
      <ul class="lista extrato com-ic com-valor" aria-labelledby="t-extrato">${c.extrato.toReversed().map((m) => `
        <li><div>
          ${bola(m.data ? "garrafao" : "cliente")}<strong class="nome">${m.data ? dataBR(m.data) + " — pedido" : `${esc(m.descricao)}${primeiro ? ` (antes de ${dataBR(primeiro)})` : " (no cadastro)"}`}</strong>
          <span class="valor"><small>ficou com</small>${m.saldo_crystal} Crystal<br>${m.saldo_iaia} Iaiá</span>
          ${m.data ? `<span>Entregou ${m.entregue_crystal} Crystal e ${m.entregue_iaia} Iaiá · voltaram ${m.vazios_crystal} e ${m.vazios_iaia} vazios</span>` : ""}
        </div></li>`).join("")}</ul>
      <p><a class="botao" href="#/motorista/${c.rota_id}">Voltar à rota</a></p>`;
  }

  // ── conferente: carga da manhã e volta ──────────────────────────────────────────
  async function diaConferente(rotaId, aviso) {
    const d = await api("GET", `api/rotas/${rotaId}/dia`);
    sub("conferência · " + d.rota.nome);
    const v = d.viagem;
    let corpo;
    if (!v || !v.carga_conferida) corpo = formCarga(d);
    else if (!v.conferida_em) corpo = formVolta(d);
    else corpo = telaConfronto(d);
    conteudo.innerHTML = `
      ${cabecalho(esc(d.rota.nome), `${esc(d.rota.motorista)} · ${dataBR(d.data)}`)}
      <div id="aviso" role="status">${aviso || ""}</div>
      ${corpo}
      <p><a class="botao" href="#/conferente">Outras rotas</a></p>`;
    const fc = $("#form-carga"), fv = $("#form-volta");
    if (fc) {
      const somar = () => { $("#total-carga").textContent = `${milhar(num(fc, "crystal") + num(fc, "iaia"))} águas`; };
      ligarContadores(fc, somar);
      fc.addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
          await api("POST", `api/rotas/${rotaId}/carga`, { placa: fc.elements.placa.value, crystal: num(fc, "crystal"), iaia: num(fc, "iaia") });
          await diaConferente(rotaId, `<p class="cartao sucesso">Carga da manhã registrada.</p>`);
        } catch (ex) { mostrarErro("#erro-carga", ex); }
      });
    }
    if (fv) {
      const somar = () => {
        let t = 0;
        ["cheias", "baixa", "verde", "vazios"].forEach((k) => MARCAS.forEach((m) => { t += num(fv, `${k}_${m.id}`); }));
        $("#total-volta").textContent = `${milhar(t)} garrafões`;
        const campos = [...fv.querySelectorAll(".contador input")];
        $("#progresso-volta").textContent = `· ${campos.filter((c) => c.dataset.contado).length} de ${campos.length} campos contados`;
      };
      // o que já foi contado e o que falta: o campo conta como contado quando a pessoa mexe nele (o zero também vale)
      fv.addEventListener("change", (e) => { if (e.target.matches(".contador input")) { e.target.dataset.contado = "1"; somar(); } });
      fv.addEventListener("click", (e) => { const b = e.target.closest(".menos, .mais"); if (b) { $("#" + b.dataset.alvo).dataset.contado = "1"; somar(); } });
      ligarContadores(fv, somar);
      fv.addEventListener("submit", async (e) => {
        e.preventDefault();
        const c = {};
        ["cheias", "baixa", "verde", "vazios"].forEach((t) => MARCAS.forEach((m) => { c[`${t}_${m.id}`] = num(fv, `${t}_${m.id}`); }));
        try { await api("POST", `api/rotas/${rotaId}/conferencia`, c); await diaConferente(rotaId); }
        catch (ex) { mostrarErro("#erro-volta", ex); }
      });
    }
  }
  function mostrarErro(sel, ex) { const er = $(sel); er.textContent = ex.message; er.hidden = false; }

  function formCarga(d) {
    return `
    <form id="form-carga" class="cartao" novalidate aria-labelledby="t-carga">
      <h2 id="t-carga">${ic("caminhao")}Carga da manhã</h2>
      <div class="campo"><label for="placa">${ic("caminhao")}Placa do caminhão</label>
        <input id="placa" name="placa" value="${esc(d.rota.placa)}" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="8"></div>
      <fieldset><legend>Águas cheias que saíram</legend>
        ${MARCAS.map((m) => contador(m.id, m.nome, 0, MAX.caminhao, "garrafao")).join("")}
      </fieldset>
      <p class="total" aria-live="polite">Total no caminhão: <strong id="total-carga">0 águas</strong></p>
      <p id="erro-carga" class="erro" role="alert" hidden></p>
      <button class="botao primario" type="submit">${ic("prancheta")}Registrar carga</button>
    </form>`;
  }

  function formVolta(d) {
    const v = d.viagem, r = d.resumo;
    return `
    <section class="resumo" aria-label="Carga e vendas">
      <div><span>${ic("caminhao")}Saiu de manhã (${esc(v.placa)})</span><strong>${v.saida_crystal} Crystal · ${v.saida_iaia} Iaiá</strong></div>
      <div><span>${ic("dinheiro")}Vendido nos pedidos</span><strong>${r.crystal} Crystal · ${r.iaia} Iaiá</strong></div>
      ${r.trocadas_crystal + r.trocadas_iaia ? `<div class="largo"><span>${ic("alerta")}Avariadas trocadas nos clientes (voltam no caminhão)</span><strong>${r.trocadas_crystal} Crystal · ${r.trocadas_iaia} Iaiá</strong></div>` : ""}
    </section>
    <form id="form-volta" class="cartao" novalidate aria-labelledby="t-volta">
      <h2 id="t-volta">${ic("prancheta")}Conferência da volta</h2>
      <p class="apoio">Conte o que está no caminhão agora. Avariada: água baixa ou verde.</p>
      ${MARCAS.map((m) => `<fieldset><legend>${m.nome}</legend>
        ${contador("cheias_" + m.id, "Cheias boas", 0, MAX.caminhao, "garrafao")}
        ${contador("baixa_" + m.id, "Avariadas — baixa", 0, MAX.caminhao, "alerta")}
        ${contador("verde_" + m.id, "Avariadas — verde", 0, MAX.caminhao, "alerta")}
        ${contador("vazios_" + m.id, "Vazios", 0, MAX.caminhao, "garrafao")}
      </fieldset>`).join("")}
      <p class="total" aria-live="polite">Contados no caminhão: <strong id="total-volta">0 garrafões</strong>
        <span class="ajuda" id="progresso-volta">· 0 de ${MARCAS.length * 4} campos contados</span></p>
      <p id="erro-volta" class="erro" role="alert" hidden></p>
      <button class="botao primario" type="submit">${ic("prancheta")}Conferir com as vendas</button>
    </form>`;
  }

  // o confronto no padrão comum: o resultado numa faixa no topo; esperado | contado | diferença lado a lado, as linhas
  // que não batem primeiro, a diferença em palavra e ícone; embaixo, de onde vem o esperado (a carga e os pedidos)
  function telaConfronto(d) {
    const c = d.confronto;
    const dif = (n) => n === 0 ? `<span class="selo selo-pago">${ic("certo")}Bate</span>` : `<span class="selo selo-diferenca">${ic("alerta")}${n > 0 ? "Sobrando " + n : "Faltando " + -n}</span>`;
    const curta = (n) => n === 0 ? `<span class="selo selo-pago">${ic("certo")}Bate</span>` : `<span class="selo selo-diferenca">${ic("alerta")}${n > 0 ? "Sobra " + n : "Falta " + -n}</span>`;
    const marca = (l) => l.nome.split(" ")[0];
    const linhas = [];
    c.linhas.forEach((l) => {
      linhas.push({ nome: `${marca(l)} cheias`, esp: l.esperado_cheias, cont: l.contado_cheias, dif: l.diferenca_cheias, falta: "cheia" });
      if (l.trocadas + l.avariadas) linhas.push({ nome: `${marca(l)} avariadas`, esp: l.trocadas, cont: l.avariadas, dif: l.diferenca_avariadas, falta: "avariada",
        carga: l.diferenca_avariadas ? 0 : l.achadas_na_carga });
      linhas.push({ nome: `${marca(l)} vazios`, esp: l.esperado_vazios, cont: l.contado_vazios, dif: l.diferenca_vazios, falta: "vazio" });
    });
    const erradas = linhas.filter((x) => x.dif !== 0);
    const ordem = erradas.concat(linhas.filter((x) => x.dif === 0)); // as que não batem primeiro
    const resumo = erradas.length
      ? `${erradas.length} linha${erradas.length > 1 ? "s" : ""} não bate${erradas.length > 1 ? "m" : ""}: ${erradas.map((x) => `${x.dif > 0 ? "sobrando" : "faltando"} ${Math.abs(x.dif)} ${x.nome.split(" ")[0]} ${x.falta}${Math.abs(x.dif) > 1 ? "s" : ""}`).join(", ")}.`
      : `Tudo bate: as ${linhas.length} linhas (cheias, vazios${linhas.length > 4 ? " e avariadas" : ""} das duas marcas).`;
    const pedidos = d.pedidos.length;
    return `
    <section class="faixa${c.bate ? " bate" : " nao-bate"}" aria-labelledby="t-conf">
      <h2 id="t-conf" class="faixa-total">${ic(c.bate ? "certo" : "alerta")}${c.bate ? "A volta bate com as vendas" : "A volta não bate com as vendas"}</h2>
      <p id="conf-resumo">${resumo}</p>
    </section>
    <table class="lado-a-lado" aria-describedby="conf-resumo">
      <caption class="so-leitor">Esperado, contado e diferença de cada linha, as que não batem primeiro</caption>
      <thead><tr><th scope="col">Linha</th><th scope="col">Esperado</th><th scope="col">Contado</th><th scope="col">Diferença</th></tr></thead>
      <tbody>${ordem.map((x) => `<tr class="${x.dif ? "nao-bate" : "bate"}"><th scope="row">${x.nome}</th><td>${x.esp}</td><td>${x.cont}</td><td>${curta(x.dif)}${x.carga ? `<small>+${x.carga} achada${x.carga > 1 ? "s" : ""} na carga</small>` : ""}</td></tr>`).join("")}</tbody>
    </table>
    <section class="de-onde" aria-labelledby="t-de-onde">
      <h3 id="t-de-onde" class="t-lista">De onde vem o esperado</h3>
      <p class="ajuda">A carga da manhã (${d.viagem.saida_crystal} Crystal · ${d.viagem.saida_iaia} Iaiá) menos o que foi vendido nos
        <a href="#/motorista/${d.rota.id}">${pedidos} pedido${pedidos === 1 ? "" : "s"} do dia</a>.</p>
      ${c.linhas.map((l) => `
        <table class="confronto">
          <caption>${ic("garrafao")}${esc(l.nome)}</caption>
          <tbody>
            <tr><th scope="row">Saiu cheia de manhã</th><td>${l.saiu}</td></tr>
            <tr><th scope="row">Vendida nos pedidos</th><td>${l.vendido}</td></tr>
            <tr><th scope="row">Devia voltar cheia</th><td>${l.esperado_cheias}</td></tr>
            <tr><th scope="row">Voltou cheia (${l.boas} boas, ${l.baixa} baixa, ${l.verde} verde)</th><td>${l.contado_cheias} ${dif(l.diferenca_cheias)}</td></tr>
            ${l.trocadas + l.avariadas ? `<tr><th scope="row">Avariadas trocadas nos clientes (lançadas nos pedidos)</th><td>${l.trocadas}</td></tr>
            <tr><th scope="row">Avariadas achadas na carga (contadas − trocadas)</th><td>${l.diferenca_avariadas ? `${l.achadas_na_carga} ${dif(l.diferenca_avariadas)}` : l.achadas_na_carga}</td></tr>` : ""}
            <tr><th scope="row">Vazios lançados nos pedidos</th><td>${l.esperado_vazios}</td></tr>
            <tr><th scope="row">Vazios no caminhão</th><td>${l.contado_vazios} ${dif(l.diferenca_vazios)}</td></tr>
          </tbody>
        </table>`).join("")}
    </section>`;
  }

  // os ajudantes que as telas do financeiro (js/financeiro.js) usam
  const FS = { $, conteudo, esc, reais, dataBR, sub, centavos, ETAPA, ETAPA_IC, SITUACAO, linhaVale, ic, bola, seloEtapa, SIT_IC, ramo, vazio, cabecalho, api: (...a) => api(...a) };

  // quem abre cada tela (a API confere de novo: public/shared/acesso.js); o motorista só a própria rota
  const GESTAO = ["dono", "financeiro"];
  const PODE = { clientes: GESTAO, financeiro: GESTAO, pendencias: GESTAO, despesas: GESTAO, dre: GESTAO, desempenho: GESTAO, pessoas: ["dono"],
    conferente: ["dono", "financeiro", "conferente"], motorista: ["dono", "motorista"] };

  // ── roteador ────────────────────────────────────────────────────────────────────
  async function rotear() {
    const partes = (location.hash.replace(/^#\/?/, "") || "").split("/").filter(Boolean);
    try {
      if (window.MODO === "planilha" && (partes[0] === "conectar" || !window.Planilha.url())) {
        mostrarQuem(null); window.TelasEntrada.conectar(FS, partes[0] === "conectar" ? partes.slice(1).join("/") : ""); document.body.dataset.pronto = "#/conectar"; return;
      }
      const eu = window.sessao.pessoa();
      mostrarQuem(eu);
      if (!eu || partes[0] === "entrar") { await window.TelasEntrada.entrar(FS, partes[0] === "entrar" ? "#/" : location.hash || "#/"); document.body.dataset.pronto = "#/entrar"; return; }
      const pode = PODE[partes[0]];
      if (pode && !pode.includes(eu.papel)) {
        const nomes = pode.map((x) => window.TelasEntrada.PAPEL[x].toLowerCase());
        throw new Error(`Essa parte do sistema é só do ${nomes.length > 1 ? nomes.slice(0, -1).join(", do ") + " e do " + nomes[nomes.length - 1] : nomes[0]}: você entrou como ${window.TelasEntrada.PAPEL[eu.papel].toLowerCase()} (${eu.nome}).`);
      }
      if (!partes.length) { if (!window.TelasEntrada.inicio(FS)) return; }
      else if (partes[0] === "pessoas") await window.TelasEntrada.pessoas(FS);
      else if (partes[0] === "clientes") await window.TelasClientes.lista(FS, "", eu.papel);
      else if (eu.papel === "motorista" && partes[0] === "motorista" && !partes[1]) { location.replace(`#/motorista/${eu.rota_id}`); return; }
      else if (partes[0] === "motorista" && !partes[1]) await escolherRota("motorista");
      else if (partes[0] === "motorista" && partes[2] === "cliente-novo") clienteNovo(Number(partes[1]));
      else if (partes[0] === "motorista") await diaMotorista(Number(partes[1]));
      else if (partes[0] === "conferente" && !partes[1]) await escolherRota("conferente");
      else if (partes[0] === "conferente") await diaConferente(Number(partes[1]));
      else if (partes[0] === "cliente") await contaCliente(Number(partes[1]));
      else if (partes[0] === "financeiro" && !partes[1]) await window.TelasFinanceiro.lista(FS);
      else if (partes[0] === "despesas") await (partes[1] === "nova" ? window.TelasDespesas.lancar(FS, "dono") : window.TelasDespesas.aPagar(FS, "dono"));
      else if (partes[0] === "financeiro" && partes[1] === "despesas") await (partes[2] === "nova" ? window.TelasDespesas.lancar(FS, "financeiro") : window.TelasDespesas.aPagar(FS, "financeiro"));
      else if (partes[0] === "dre") await window.TelasResultado.tela(FS, "dono");
      else if (partes[0] === "financeiro" && partes[1] === "dre") await window.TelasResultado.tela(FS, "financeiro");
      else if (partes[0] === "desempenho") await window.TelasDesempenho[partes[1] === "clientes" ? "clientes" : "rotas"](FS, "dono");
      else if (partes[0] === "financeiro" && partes[1] === "desempenho") await window.TelasDesempenho[partes[2] === "clientes" ? "clientes" : "rotas"](FS, "financeiro");
      else if (partes[0] === "pendencias") await window.TelasPendencias.tela(FS, "dono");
      else if (partes[0] === "financeiro" && partes[1] === "pendencias") await window.TelasPendencias.tela(FS, "financeiro");
      else if (partes[0] === "financeiro") await window.TelasFinanceiro.rota(FS, Number(partes[1]));
      else throw new Error("Essa tela não existe.");
      document.body.dataset.pronto = location.hash || "#/";
    } catch (e) {
      if (e.entrar) { mostrarQuem(null); await window.TelasEntrada.entrar(FS, location.hash); }
      else erroNaTela(e);
    }
    window.scrollTo(0, 0);
  }
  // no topo: quem está no sistema e o "Sair" (o aparelho pode passar de mão em mão)
  function mostrarQuem(eu) {
    const el = $("#quem");
    el.hidden = !eu;
    if (!eu) return;
    const papel = window.TelasEntrada.PAPEL[eu.papel].toLowerCase();
    $("#quem-nome").textContent = eu.nome.toLowerCase().includes(eu.papel) ? eu.nome : `${eu.nome} · ${papel}`;
  }
  $("#sair").addEventListener("click", async () => {
    await window.api.sair();
    if (location.hash === "#/entrar") rotear(); else location.hash = "#/entrar";
  });
  window.addEventListener("hashchange", rotear);
  // o sinal voltou e os pedidos guardados subiram: a tela do motorista mostra que chegaram
  window.addEventListener("fs-guardados-enviados", (e) => {
    const m = location.hash.match(/^#\/motorista\/(\d+)$/);
    if (!m) return;
    const n = e.detail.foram;
    diaMotorista(m[1], `<p class="cartao sucesso">O sinal voltou: ${n === 1 ? "o pedido guardado foi" : `os ${n} pedidos guardados foram`} pra planilha.</p>`).catch(() => {});
  });
  rotear();
})();
