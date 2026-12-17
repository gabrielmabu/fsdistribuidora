// A DRE do mês, do dono e do financeiro: o lucro (ou prejuízo) em destaque no topo, numa frase inteira; o filtro do
// mês e de quem (empresa toda ou uma rota); uma linha por conta na ordem do dono (receita por marca, compra de água,
// margem, variáveis e vales, fixas) com o valor à direita e o mês anterior embaixo; e o caixa do mês (o que entrou de
// fato e o que foi pago). As regras moram em public/shared/resultado.js. Usa os ajudantes do app.js (fs).
// A 327px a tabela de 3 colunas não cabe: o mês anterior desce pra 2ª linha de cada conta, ainda junto do valor
// (guia web: responsive-table — o rótulo fica colado ao número no formato empilhado).
(function () {
  "use strict";
  const filtro = { mes: "", rota: "" };
  const mesCurto = (nome) => nome.slice(0, 3) + ".";
  const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  // os doze meses até o atual, pro filtro
  function ultimosMeses(hoje) {
    const [a, m] = hoje.split("-").map(Number), lista = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date(Date.UTC(a, m - 1 - i, 1));
      lista.push(d.toISOString().slice(0, 7));
    }
    return lista;
  }
  const NOMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const nomeDoMes = (am) => `${capital(NOMES[Number(am.slice(5)) - 1])} de ${am.slice(0, 4)}`;

  // o resultado em frase: "Lucro de R$ 120.171,10 em dezembro" ou "Prejuízo de R$ 3.000,00 em junho"
  const frase = (fs, valor, mes) => `${valor < 0 ? "Prejuízo" : "Lucro"} de ${fs.reais(Math.abs(valor))} em ${mes}`;
  // o valor da conta com o sinal: a despesa sai ("− R$ 1.000,00"), a receita entra; o resultado leva o sinal dele
  function comSinal(fs, l, v) {
    if (l.nivel === "resultado" || l.id === "margem") return (v < 0 ? "− " : "") + fs.reais(Math.abs(v));
    return (l.sinal < 0 && v ? "− " : "") + fs.reais(v);
  }
  const pct = (v, de) => (de ? `${Math.round((v / de) * 1000) / 10}`.replace(".", ",") + "% da receita" : "");

  async function tela(fs, papel) {
    fs.sub(papel === "dono" ? "dono · DRE do mês" : "financeiro · DRE do mês");
    const hoje = window.Dominio.hojeLocal();
    const busca = new URLSearchParams(Object.assign({ hoje }, Object.fromEntries(Object.entries(filtro).filter(([, v]) => v)))).toString();
    const d = await fs.api("GET", "api/resultado?" + busca);
    const a = d.atual, ant = d.anterior, lucro = a.lucro;
    const deQuem = d.rota ? d.rota.nome : "Empresa toda";
    const ate = d.em_andamento ? ` · até hoje, ${fs.dataBR(d.hoje).slice(0, 5)}` : "";
    const opcao = (v, nome, atual) => `<option value="${v}"${String(v) === String(atual) ? " selected" : ""}>${fs.esc(nome)}</option>`;
    const linhas = d.linhas.map((l) => {
      const extra = l.id === "receita_crystal" ? `${a.aguas_crystal.toLocaleString("pt-BR")} águas · `
        : l.id === "receita_iaia" ? `${a.aguas_iaia.toLocaleString("pt-BR")} águas · `
        : l.id === "margem" && a.receita ? pct(a.margem, a.receita) + " · " : "";
      const nome = l.nivel === "resultado" ? (lucro < 0 ? "Prejuízo do mês" : "Lucro do mês") : l.nome;
      return `<li class="conta ${l.nivel}${l.nivel === "resultado" && lucro < 0 ? " prejuizo" : ""}" id="dre-${l.id}"><div>
        <strong class="nome">${fs.esc(nome)}</strong>
        <span class="valor"><strong>${comSinal(fs, l, l.atual)}</strong></span>
        <span class="de">${extra}${mesCurto(d.anterior_nome)} ${comSinal(fs, l, l.anterior)}</span>
      </div></li>`;
    }).join("");
    const c = a.caixa, ca = ant.caixa;
    fs.conteudo.innerHTML = `
      ${fs.cabecalho("DRE do mês", `${nomeDoMes(d.mes)} · ${fs.esc(deQuem)}${ate}`)}
      <section class="faixa${lucro < 0 ? " prejuizo" : ""}" aria-label="Resultado do mês">
        <p class="faixa-total"><span>${fs.ic(lucro < 0 ? "alerta" : "resultado")}${lucro < 0 ? "Prejuízo" : "Lucro"} de ${d.mes_nome}</span> <strong id="dre-total">${fs.reais(Math.abs(lucro))}</strong></p>
        <p id="dre-frase">${frase(fs, lucro, d.mes_nome)}${d.em_andamento ? " (o mês ainda não fechou)" : ""}. Em ${d.anterior_nome}, ${ant.lucro < 0 ? "prejuízo" : "lucro"} de ${fs.reais(Math.abs(ant.lucro))}.</p>
        <p>Vendas ${fs.reais(a.receita)} · margem ${fs.reais(a.margem)}</p>
      </section>
      <form id="filtro-dre" class="filtros" aria-label="Escolher o mês e de quem">
        <div class="filtro-rota"><label for="f-mes">Mês</label>
          <select id="f-mes" name="mes">${ultimosMeses(hoje).map((m) => opcao(m, nomeDoMes(m), d.mes)).join("")}</select></div>
        <div class="filtro-rota"><label for="f-dre-rota">De quem</label>
          <select id="f-dre-rota" name="rota">${opcao("", "Empresa toda", filtro.rota)}${d.rotas.map((r) => opcao(r.id, r.nome, filtro.rota)).join("")}</select></div>
      </form>
      <h2 id="t-dre" class="t-lista">Contas de ${d.mes_nome}<span class="ajuda"> · embaixo de cada uma, ${d.anterior_nome}</span></h2>
      <ul class="lista com-valor dre" aria-labelledby="t-dre">${linhas}</ul>
      <p class="ajuda">Regime de competência: a venda conta no dia do pedido, a despesa no vencimento (paga ou não) e o vale no dia dele.${d.rota ? " Na rota, só as vendas, os vales e as despesas dela: o aluguel, a folha e a compra de água da empresa ficam no total." : ""}</p>
      <h2 id="t-caixa" class="t-lista">Caixa de ${d.mes_nome}<span class="ajuda">: o dinheiro que entrou e saiu de fato</span></h2>
      <ul class="lista com-valor dre" aria-labelledby="t-caixa">
        <li class="conta" id="caixa-entrou"><div><strong class="nome">Entrou</strong><span class="valor"><strong>${fs.reais(c.entrou)}</strong></span>
          <span class="de">dinheiro e pix confirmado ${fs.reais(c.recebido_na_hora)} · recebido depois ${fs.reais(c.recebido_depois)}</span></div></li>
        <li class="conta" id="caixa-pago"><div><strong class="nome">Saiu</strong><span class="valor"><strong>− ${fs.reais(c.pago)}</strong></span>
          <span class="de">despesas pagas ${fs.reais(c.despesas_pagas)} · vales ${fs.reais(c.vales_pagos)}</span></div></li>
        <li class="conta subtotal" id="caixa-saldo"><div><strong class="nome">Saldo do caixa</strong><span class="valor"><strong>${c.saldo < 0 ? "− " : ""}${fs.reais(Math.abs(c.saldo))}</strong></span>
          <span class="de">${mesCurto(d.anterior_nome)} ${ca.saldo < 0 ? "− " : ""}${fs.reais(Math.abs(ca.saldo))}</span></div></li>
      </ul>
      <p class="botoes"><a class="botao" href="${papel === "dono" ? "#/despesas" : "#/financeiro/despesas"}">${fs.ic("recibo")}Despesas a pagar</a>
        <a class="botao" href="${papel === "dono" ? "#/pendencias" : "#/financeiro"}">${papel === "dono" ? "Quem cobrar" : "Caixa das rotas"}</a></p>`;
    fs.$("#filtro-dre").addEventListener("change", (e) => {
      filtro[e.target.name] = e.target.value; const quem = e.target.id;
      tela(fs, papel).then(() => document.getElementById(quem).focus()).catch(() => {}); // o foco fica no filtro tocado
    });
  }

  window.TelasResultado = { tela };
})();
