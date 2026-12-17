// O desempenho das rotas e dos clientes, do dono (e do financeiro): duas abas, Rotas | Clientes, e o período em pílulas
// (hoje, 7 dias, 30 dias). Rotas: o resultado das 7 numa faixa, os avisos em frase da rota que destoa da média e uma
// linha por rota, ordenada pelo resultado, com 4 números-chave; o toque abre o detalhe com todos os indicadores.
// Clientes: os avisos (quem parou de comprar, fiado que cresce, comodato alto pra pouca compra) e o ranking do período;
// tocar no cliente abre a conta dele. As regras moram em public/shared/desempenho.js. Usa os ajudantes do app.js (fs).
// Guia web: details-summary (o detalhe da rota abre e fecha sem JavaScript, com teclado e leitor de tela).
(function () {
  "use strict";
  const estado = { periodo: "mes", rota: "", todos: false };
  const PERIODOS = [["dia", "Hoje", 0], ["semana", "7 dias", 6], ["mes", "30 dias", 29]];
  const NO_RANKING = 20;
  const somar = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10);
  const pctBR = (p) => String(p).replace(".", ",") + "%";
  const mil = (n) => Number(n).toLocaleString("pt-BR");
  const sinal = (fs, c) => (c < 0 ? "− " : "") + fs.reais(Math.abs(c));
  const diasTexto = (n) => (n === 0 ? "hoje" : n === 1 ? "ontem" : `há ${n} dias`);

  function intervalo() {
    const hoje = window.Dominio.hojeLocal(), p = PERIODOS.find((x) => x[0] === estado.periodo);
    return { de: somar(hoje, -p[2]), ate: hoje, nome: p[0] === "dia" ? "hoje" : `nos últimos ${p[2] + 1} dias` };
  }

  // o topo comum às duas abas: o título, as abas (links: cada aba tem endereço) e o período em pílulas
  function topo(fs, papel, aba, d, it) {
    const base = papel === "dono" ? "#/desempenho" : "#/financeiro/desempenho";
    const quando = d.de === d.ate ? fs.dataBR(d.ate) : `${fs.dataBR(d.de).slice(0, 5)} a ${fs.dataBR(d.ate).slice(0, 5)}`;
    const linkAba = (id, nome, href) => `<a href="${href}" id="aba-${id}"${aba === id ? ' aria-current="page"' : ""}>${nome}</a>`;
    return `${fs.cabecalho("Desempenho", `${aba === "rotas" ? "Das 7 rotas" : "Dos clientes"} ${it.nome} · ${quando}`)}
      <nav class="abas" aria-label="Desempenho de quem">${linkAba("rotas", "Rotas", base)}${linkAba("clientes", "Clientes", base + "/clientes")}</nav>
      <form id="filtro-desempenho" class="filtros" aria-label="Escolher o período">
        <fieldset class="pilulas"><legend class="so-leitor">Período</legend>
          ${PERIODOS.map(([v, nome]) => `<input type="radio" name="periodo" id="f-per-${v}" value="${v}"${v === estado.periodo ? " checked" : ""}><label for="f-per-${v}">${nome}</label>`).join("")}
        </fieldset>
        ${aba === "clientes" ? `<div class="filtro-rota"><label for="f-des-rota">Rota</label>
          <select id="f-des-rota" name="rota"><option value="">Todas as rotas</option>${d.rotas.map((r) => `<option value="${r.id}"${String(r.id) === estado.rota ? " selected" : ""}>${fs.esc(r.nome)}</option>`).join("")}</select></div>` : ""}
      </form>`;
  }

  // os avisos em frase: os 4 primeiros à vista, o resto num "ver mais" que abre no lugar
  function avisos(fs, lista, id, link) {
    if (!lista.length) return `<p class="sem-aviso" id="${id}">${fs.ic("certo")}Nenhuma rota nem cliente fora do comum no período.</p>`;
    const item = (a) => `<li class="aviso-${a.tipo}">${fs.ic("alerta")}${link ? `<a href="${link(a)}">${fs.esc(a.frase)}</a>` : `<span>${fs.esc(a.frase)}</span>`}</li>`;
    const resto = lista.slice(4);
    return `<section class="avisos-desempenho" id="${id}" aria-label="Avisos"><ul>${lista.slice(0, 4).map(item).join("")}</ul>
      ${resto.length ? `<details><summary>Mais ${resto.length} aviso${resto.length > 1 ? "s" : ""}</summary><ul>${resto.map(item).join("")}</ul></details>` : ""}</section>`;
  }

  async function rotas(fs, papel) {
    fs.sub(papel === "dono" ? "dono · desempenho" : "financeiro · desempenho");
    const it = intervalo();
    const d = await fs.api("GET", `api/desempenho/rotas?de=${it.de}&ate=${it.ate}`);
    d.rotas_lista = d.rotas; d.rotas = d.rotas.map((r) => ({ id: r.id, nome: r.nome }));
    const t = d.total;
    const linha = (r, i) => {
      const parado = !r.pedidos;
      const det = [
        ["Águas vendidas", mil(r.aguas)], ["Águas por dia de rota", `${mil(r.aguas_por_dia)} (${r.dias} dia${r.dias === 1 ? "" : "s"})`],
        ["Faturamento", fs.reais(r.faturamento_centavos)], ["Pedidos", mil(r.pedidos)], ["Ticket médio por pedido", fs.reais(r.ticket_medio_centavos)],
        ["Clientes atendidos", mil(r.clientes)], ["Recebido na hora", `${fs.reais(r.recebido_na_hora_centavos)} (${pctBR(r.pct_na_hora)})`],
        ["Fiado em aberto", `${fs.reais(r.fiado_aberto_centavos)} (${pctBR(r.pct_fiado)})`], ["Vales", `${fs.reais(r.vales_centavos)} (${pctBR(r.pct_vales)})`],
        ["Despesas da rota", `${fs.reais(r.despesas_centavos)} (${pctBR(r.pct_despesas)})`], ["Resultado", sinal(fs, r.resultado_centavos)],
        ["Avariadas trocadas no cliente", mil(r.avariadas_trocadas)], ["Cheias que faltaram na volta", mil(r.cheias_faltaram)],
        ["Diferença do caixa", r.diferenca_caixa_centavos ? `${r.diferenca_caixa_centavos < 0 ? "faltando" : "sobrando"} ${fs.reais(Math.abs(r.diferenca_caixa_centavos))}` : "bateu"],
      ];
      const destoa = d.avisos.some((a) => a.rota_id === r.id);
      return `<li id="rota-${r.id}"${destoa ? ' class="destoa"' : ""}><details><summary>
        <span class="pos">${i + 1}º</span><strong class="nome">${fs.esc(r.nome)}</strong>
        <span class="valor"><strong>${sinal(fs, r.resultado_centavos)}</strong></span>
        <span class="chaves">${parado ? "Sem venda no período" : `${mil(r.aguas_por_dia)} águas/dia · ticket ${fs.reais(Math.round(r.ticket_medio_centavos / 100) * 100).replace(",00", "")} · fiado ${pctBR(r.pct_fiado)} · vales ${pctBR(r.pct_vales)}`}${destoa ? ` ${fs.ic("alerta")}<span class="so-leitor">com aviso</span>` : ""}</span>
      </summary><dl>${det.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl></details></li>`;
    };
    fs.conteudo.innerHTML = `${topo(fs, papel, "rotas", d, it)}
      <section class="faixa${t.resultado_centavos < 0 ? " prejuizo" : ""}" aria-label="Resultado das rotas" id="faixa-desempenho">
        <p class="faixa-total"><span>${fs.ic("resultado")}Resultado das 7 rotas</span> <strong id="des-total">${sinal(fs, t.resultado_centavos)}</strong></p>
        <p>Vendas ${fs.reais(t.faturamento_centavos)} · ${mil(t.aguas)} águas · fiado ${pctBR(t.pct_fiado)}</p>
      </section>
      ${avisos(fs, d.avisos, "avisos-rotas")}
      <h2 id="t-des-rotas" class="t-lista">As 7 rotas<span class="ajuda">, da que mais deu resultado pra menos · toque pra ver tudo</span></h2>
      <ol class="lista ranking" aria-labelledby="t-des-rotas">${d.rotas_lista.map(linha).join("")}</ol>
      <p class="ajuda">Resultado da rota = vendas − vales − despesas lançadas pra ela (o aluguel, a folha e a compra de água da empresa ficam na DRE). Fiado em aberto: o que os pedidos do período ainda devem.</p>`;
    ligar(fs, papel, "rotas");
  }

  async function clientes(fs, papel) {
    fs.sub(papel === "dono" ? "dono · desempenho" : "financeiro · desempenho");
    const it = intervalo();
    const d = await fs.api("GET", `api/desempenho/clientes?de=${it.de}&ate=${it.ate}${estado.rota ? "&rota=" + estado.rota : ""}`);
    const lista = estado.todos ? d.clientes : d.clientes.slice(0, NO_RANKING);
    const linha = (c) => {
      const fiado = c.fiado_aberto_centavos ? ` · fiado ${fs.reais(c.fiado_aberto_centavos)} ${diasTexto(c.fiado_dias)}` : "";
      return `<li id="cli-${c.id}"><a href="#/cliente/${c.id}">
        <span class="pos">${c.posicao}º</span><strong class="nome">${fs.esc(c.nome)}</strong>
        <span class="valor"><strong>${fs.reais(c.faturamento_centavos)}</strong></span>
        <span class="chaves">${mil(c.aguas)} águas · ${c.pedidos} pedido${c.pedidos === 1 ? "" : "s"} · ticket ${fs.reais(c.ticket_medio_centavos)} · último ${diasTexto(c.dias_sem_pedido)}${fiado} · ${c.comodato} em comodato</span>
      </a></li>`;
    };
    const n = d.clientes.length, pararam = d.avisos.filter((a) => a.tipo === "parou").length;
    fs.conteudo.innerHTML = `${topo(fs, papel, "clientes", d, it)}
      <section class="faixa" aria-label="Clientes no período" id="faixa-clientes">
        <p class="faixa-total"><span>${fs.ic("cliente")}Compraram ${it.nome}</span> <strong id="des-clientes">${mil(n)}</strong></p>
        <p>${d.sem_compra} sem compra no período · ${pararam === 1 ? "1 parou" : `${pararam} pararam`} de comprar</p>
      </section>
      ${avisos(fs, d.avisos, "avisos-clientes", (a) => "#/cliente/" + a.cliente_id)}
      <h2 id="t-des-cli" class="t-lista">Ranking dos clientes<span class="ajuda">, pelo faturamento ${it.nome} · toque pra abrir a conta</span></h2>
      ${n ? `<ol class="lista ranking clientes" aria-labelledby="t-des-cli">${lista.map(linha).join("")}</ol>
        ${n > lista.length ? `<p class="botoes"><button type="button" id="ver-todos" class="botao">Ver os outros ${n - lista.length} clientes</button></p>` : ""}`
        : fs.vazio(`Nenhum cliente comprou ${it.nome}${estado.rota ? " nessa rota" : ""}.`)}`;
    ligar(fs, papel, "clientes");
    const todos = fs.$("#ver-todos");
    if (todos) todos.addEventListener("click", () => { estado.todos = true; clientes(fs, papel).then(() => document.getElementById("cli-" + lista[lista.length - 1].id).querySelector("a").focus()).catch(() => {}); });
  }

  function ligar(fs, papel, aba) {
    fs.$("#filtro-desempenho").addEventListener("change", (e) => {
      estado[e.target.name] = e.target.value; estado.todos = false; const quem = e.target.id;
      (aba === "rotas" ? rotas : clientes)(fs, papel).then(() => document.getElementById(quem).focus()).catch(() => {}); // o foco fica no filtro tocado
    });
  }

  window.TelasDesempenho = { rotas, clientes };
})();
