// O resultado da F.S. Distribuidora: a DRE do mês (receita por marca − compra de água = margem; − despesas variáveis e
// vales das rotas; − despesas fixas = lucro ou prejuízo) com o mês anterior ao lado, e embaixo o caixa do mês (o que
// entrou de fato e o que foi pago). Módulo do domínio (public/shared/dominio.js): roda igual no servidor e na
// demonstração do navegador, sem build. Serve também à próxima entrega (o desempenho das rotas): `doPeriodo` recebe
// qualquer intervalo de datas e uma rota.
//
// Competência: a venda conta no dia do pedido (a data da viagem), a despesa no vencimento e o vale no dia dele, como
// despesa variável da rota. Caixa: o dinheiro e o pix recebidos na hora (o pix "a confirmar" só quando confirmado),
// os recebimentos depois (dinheiro, pix ou a confirmação do pix, na data em que chegaram; o pix que não caiu não entra), as despesas pagas (paga_em)
// e os vales (saíram do dinheiro da rota no dia). Filtro por rota: só as vendas, os vales e as despesas DELA; as da
// empresa (aluguel, folha, compra de água) ficam só no total.
(function (raiz) {
  "use strict";
  const Dominio = typeof module !== "undefined" && module.exports ? require("./dominio.js") : raiz.Dominio;
  const { Recusa, dataValida, rotaOuRecusa } = Dominio.interno;
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

  // ── meses em texto "ano-mês" ──────────────────────────────────────────────────────
  const diasNoMes = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();
  function intervalo(mes) {
    const [a, m] = mes.split("-").map(Number);
    return { de: `${mes}-01`, ate: `${mes}-${String(diasNoMes(a, m)).padStart(2, "0")}`, nome: MESES[m - 1], ano: a };
  }
  function mesAnterior(mes) {
    let [a, m] = mes.split("-").map(Number);
    m -= 1; if (m < 1) { m = 12; a -= 1; }
    return `${a}-${String(m).padStart(2, "0")}`;
  }

  // ── o resultado de um período (competência) e o caixa dele ──────────────────────────
  // rotaId: o id de uma rota (só as coisas dela) ou vazio (a empresa toda)
  function doPeriodo(db, de, ate, rotaId) {
    const rv = rotaId ? " AND v.rota_id = ?" : "", p = rotaId ? [de, ate, rotaId] : [de, ate];
    const vendas = db.get(`SELECT COALESCE(SUM(p.crystal),0) AS crystal, COALESCE(SUM(p.iaia),0) AS iaia, COALESCE(SUM(p.total_centavos),0) AS total,
      COUNT(p.id) AS pedidos FROM pedidos p JOIN viagens v ON v.id = p.viagem_id WHERE v.data BETWEEN ? AND ?${rv}`, p);
    // a receita por marca sai do preço de tabela; a soma das duas é o total dos pedidos (o que foi cobrado de fato)
    const preco = db.get("SELECT preco_centavos AS c FROM produtos WHERE id = 'crystal'").c;
    const receitaCrystal = Math.min(vendas.total, vendas.crystal * preco);
    const vales = db.get(`SELECT COALESCE(SUM(x.valor_centavos),0) AS t FROM vales x JOIN viagens v ON v.id = x.viagem_id
      WHERE v.data BETWEEN ? AND ?${rv}`, p).t;
    const despesas = Dominio.Despesas.doPeriodo(db, de, ate, rotaId ? String(rotaId) : "");
    const soma = (f) => despesas.filter(f).reduce((t, d) => t + d.valor_centavos, 0);
    const cmvCrystal = soma((d) => d.categoria === "agua_crystal");
    const cmv = soma((d) => d.tipo === "mercadoria");
    const variaveis = soma((d) => d.tipo === "variavel"), fixas = soma((d) => d.tipo === "fixa");
    const margem = vendas.total - cmv;
    const r = {
      aguas_crystal: vendas.crystal, aguas_iaia: vendas.iaia, pedidos: vendas.pedidos,
      receita_crystal: receitaCrystal, receita_iaia: vendas.total - receitaCrystal, receita: vendas.total,
      cmv_crystal: cmvCrystal, cmv_iaia: cmv - cmvCrystal, cmv, margem,
      variaveis, vales, fixas, lucro: margem - variaveis - vales - fixas,
    };
    // o caixa: o que entrou de fato e o que saiu (despesa paga e vale)
    const naHora = db.get(`SELECT COALESCE(SUM(p.recebido_centavos),0) AS t FROM pedidos p JOIN viagens v ON v.id = p.viagem_id
      WHERE v.data BETWEEN ? AND ?${rv} AND (p.forma = 'dinheiro' OR (p.forma = 'pix' AND p.situacao <> 'a_confirmar'
        AND NOT EXISTS (SELECT 1 FROM recebimentos c WHERE c.pedido_id = p.id AND c.forma IN ('pix_confirmado','pix_nao_caiu'))))`, p).t;
    const depois = db.get(`SELECT COALESCE(SUM(x.valor_centavos),0) AS t FROM recebimentos x JOIN pedidos p ON p.id = x.pedido_id
      JOIN viagens v ON v.id = p.viagem_id WHERE x.forma <> 'pix_nao_caiu' AND x.data BETWEEN ? AND ?${rv}`, p).t;
    const pagas = db.get(`SELECT COALESCE(SUM(valor_centavos),0) AS t FROM despesas WHERE paga_em BETWEEN ? AND ?${rotaId ? " AND rota_id = ?" : ""}`, p).t;
    r.caixa = { entrou: naHora + depois, recebido_na_hora: naHora, recebido_depois: depois, pago: pagas + vales,
      despesas_pagas: pagas, vales_pagos: vales, saldo: naHora + depois - pagas - vales };
    return r;
  }

  // as linhas da DRE, na ordem do dono: receita por marca, custo da mercadoria, margem, variáveis e vales, fixas
  const LINHAS = [
    ["receita_crystal", "Vendas Crystal 20L", "conta", 1], ["receita_iaia", "Vendas Iaiá 20L", "conta", 1],
    ["receita", "Receita de vendas", "subtotal", 1],
    ["cmv", "Compra de água (custo da mercadoria)", "conta", -1],
    ["margem", "Margem", "subtotal", 1],
    ["variaveis", "Despesas variáveis", "conta", -1], ["vales", "Vales dos motoristas", "conta", -1],
    ["fixas", "Despesas fixas", "conta", -1],
    ["lucro", "Lucro do mês", "resultado", 1],
  ];

  function dre(db, q) {
    const hoje = q.hoje ? dataValida(q.hoje) : Dominio.hojeLocal();
    const mes = q.mes || hoje.slice(0, 7);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) throw new Recusa("Escolha o mês no formato ano-mês (por exemplo, 2026-12).");
    const rota = q.rota && q.rota !== "empresa" ? rotaOuRecusa(db, q.rota) : null;
    const ant = mesAnterior(mes), i = intervalo(mes), j = intervalo(ant);
    const atual = doPeriodo(db, i.de, i.ate, rota && rota.id), anterior = doPeriodo(db, j.de, j.ate, rota && rota.id);
    return {
      mes, mes_nome: i.nome, ano: i.ano, de: i.de, ate: i.ate, em_andamento: hoje >= i.de && hoje <= i.ate, hoje,
      anterior_mes: ant, anterior_nome: j.nome,
      rota: rota ? { id: rota.id, nome: rota.nome } : null,
      rotas: db.all("SELECT id, nome FROM rotas ORDER BY id"),
      linhas: LINHAS.map(([id, nome, nivel, sinal]) => ({ id, nome, nivel, sinal, atual: atual[id], anterior: anterior[id] })),
      atual, anterior,
    };
  }

  // ── a demonstração: dois meses de rota (o anterior inteiro e o atual até ontem) na escala do dono ────────────────
  // ~700 águas saem em cada um dos 7 caminhões, de segunda a sábado; o motorista vende ~630 e volta com o resto.
  // Os dias já fechados: volta conferida, caixa fechado batendo, um vale de combustível por rota, quatro pedidos
  // grandes (um por revenda) em dinheiro e um no pix já confirmado — nada fica pendente pra não encher o Quem cobrar.
  // Por semana, a compra de água do fornecedor e o imposto sobre as vendas; por mês, a folha e as fixas do anterior.
  // Tudo pago: o "A pagar" de hoje continua o da demonstração das despesas. Nada de sorteio: os números saem do dia.
  const FOTO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAB4AAAAoCAAAAADMeBXOAAAAMklEQVR42mM4ceIXTnDiBAPtpaOwAHrZTUWXDy6njYb5aJiTI62BADhcjilNQPfAeAwAicgeYS6OX9kAAAAASUVORK5CYII=";
  const CUSTO = { crystal: 900, iaia: 780 }; // o garrafão comprado do fornecedor, em centavos
  const IMPOSTO = 0.06; // Simples Nacional sobre as vendas
  const REVENDAS = ["Água Boa", "Fonte Viva", "Gota Pura", "Poço Fundo"];
  const DIAS_DE_HISTORICO = 60;
  function semear(db, data) {
    const somar = Dominio.Despesas.somarDias;
    const preco = {}; db.all("SELECT id, preco_centavos FROM produtos").forEach((x) => { preco[x.id] = x.preco_centavos; });
    const rotas = db.all("SELECT * FROM rotas ORDER BY id");
    // o grosso das águas de cada rota vai pras revendas (depósitos de bairro que levam dezenas por dia): quatro por
    // rota, só com o histórico — os clientes da porta continuam com o extrato da demonstração deles
    const clientes = {};
    rotas.forEach((r) => {
      clientes[r.id] = REVENDAS.map((nome, i) => {
        db.run("INSERT INTO clientes (rota_id, nome, endereco) VALUES (?, ?, ?)", [r.id, `Revenda ${nome} ${r.id}`, `Galpão ${i + 1}, ${r.nome.split(" — ")[1]}`]);
        return db.get("SELECT MAX(id) AS id FROM clientes").id;
      });
    });
    const agora = new Date().toISOString();
    const despesa = (descricao, categoria, tipo, valor, dia, rotaId) => db.run(`INSERT INTO despesas (descricao, categoria, tipo, valor_centavos,
      vencimento, paga_em, rota_id, recorrente, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`, [descricao, categoria, tipo, valor, dia, dia, rotaId || null, agora]);
    const semanas = {}; // o 1º dia da semana do mês (1, 8, 15, 22, 29) → águas e vendas
    // cada rota ganha sempre os mesmos 60 dias de rota antes de hoje (uns 70 dias corridos: cobre o mês anterior
    // inteiro), seja que dia for, pulando o domingo e o dia que outro módulo já semeou pra ela (o fiado da cobrança).
    // Assim a demonstração tem o mesmo tamanho todo dia e os casos congelados não mudam com a data.
    const diasDeRota = [], feitos = {};
    for (let d = somar(data, -1); diasDeRota.length < DIAS_DE_HISTORICO + 10; d = somar(d, -1)) {
      if (new Date(d + "T12:00:00Z").getUTCDay() !== 0) diasDeRota.push(d); // domingo o caminhão não sai
    }
    diasDeRota.forEach((d, n) => {
      const bloco = d.slice(0, 8) + String(Math.floor((Number(d.slice(8)) - 1) / 7) * 7 + 1).padStart(2, "0");
      const s = semanas[bloco] || (semanas[bloco] = { crystal: 0, iaia: 0, total: 0 });
      rotas.forEach((r) => {
        if ((feitos[r.id] || 0) >= DIAS_DE_HISTORICO) return;
        if (db.get("SELECT id FROM viagens WHERE rota_id = ? AND data = ?", [r.id, d])) return; // dia que outro módulo já semeou
        feitos[r.id] = (feitos[r.id] || 0) + 1;
        const k = n * 7 + r.id;
        const crystal = 330 + (k * 37) % 41, iaia = 270 + (k * 53) % 41;
        const sobra = { crystal: 15 + (k % 10), iaia: 15 + (k % 7) };
        db.run(`INSERT INTO viagens (rota_id, data, placa, saida_crystal, saida_iaia, carga_conferida, volta_cheias_crystal, volta_cheias_iaia,
          volta_baixa_crystal, volta_baixa_iaia, volta_verde_crystal, volta_verde_iaia, volta_vazios_crystal, volta_vazios_iaia, conferida_em)
          VALUES (?, ?, ?, ?, ?, 1, ?, ?, 0, 0, 0, 0, ?, ?, ?)`,
          [r.id, d, r.placa, crystal + sobra.crystal, iaia + sobra.iaia, sobra.crystal, sobra.iaia, crystal, iaia, d + "T21:00:00.000Z"]);
        const v = db.get("SELECT id FROM viagens WHERE rota_id = ? AND data = ?", [r.id, d]).id;
        let dinheiro = 0;
        for (let j = 0; j < 4; j++) {
          const c = Math.floor(crystal / 4) + (j < crystal % 4 ? 1 : 0), i = Math.floor(iaia / 4) + (j < iaia % 4 ? 1 : 0);
          const total = c * preco.crystal + i * preco.iaia, pix = j === 3 && k % 3 === 0;
          db.run(`INSERT INTO pedidos (viagem_id, cliente_id, crystal, iaia, vazios_crystal, vazios_iaia, total_centavos, recebido_centavos, forma,
            situacao, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pago', ?)`,
            [v, clientes[r.id][j], c, i, c, i, total, total, pix ? "pix" : "dinheiro", d + "T15:00:00.000Z"]);
          if (pix) {
            const p = db.get("SELECT MAX(id) AS id FROM pedidos").id;
            db.run("INSERT INTO recebimentos (pedido_id, valor_centavos, forma, quem, observacao, data, criado_em) VALUES (?, ?, 'pix_confirmado', 'financeiro', '', ?, ?)",
              [p, total, d, agora]);
          } else dinheiro += total;
          s.total += total;
        }
        s.crystal += crystal; s.iaia += iaia;
        const vale = 18000 + (k * 29) % 9000; // o diesel do dia
        db.run("INSERT INTO vales (viagem_id, tipo, valor_centavos, foto, observacao, criado_em) VALUES (?, 'combustivel', ?, ?, 'Posto da saída', ?)",
          [v, vale, FOTO, d + "T07:00:00.000Z"]);
        db.run(`INSERT INTO fechamentos (viagem_id, dinheiro_centavos, vales_centavos, esperado_centavos, contado_centavos, diferenca_centavos, observacao, fechado_em)
          VALUES (?, ?, ?, ?, ?, 0, '', ?)`, [v, dinheiro, vale, dinheiro - vale, dinheiro - vale, d + "T22:00:00.000Z"]);
      });
    });
    // a compra de água e o imposto de cada semana, no primeiro dia dela
    Object.keys(semanas).sort().forEach((dia) => {
      const s = semanas[dia];
      if (!s.total) return;
      despesa(`Compra de água Crystal — ${s.crystal} garrafões`, "agua_crystal", "mercadoria", s.crystal * CUSTO.crystal, dia);
      despesa(`Compra de água Iaiá — ${s.iaia} garrafões`, "agua_iaia", "mercadoria", s.iaia * CUSTO.iaia, dia);
      despesa("Impostos sobre as vendas (Simples) — semana", "impostos", "variavel", Math.round(s.total * IMPOSTO), dia);
    });
    // a folha dos motoristas e ajudantes (dia 5) nos dois meses; as fixas do mês anterior (as deste mês já vêm do
    // módulo das despesas, que repete todo mês a partir de agora), e uma revisão da Rota 2 no anterior
    const ant = mesAnterior(data.slice(0, 7));
    [ant, data.slice(0, 7)].forEach((m) => { if (`${m}-05` < data) despesa("Folha dos motoristas e ajudantes (14 pessoas)", "salarios", "fixa", 4620000, `${m}-05`); });
    [["Aluguel do galpão", "aluguel", 650000, "10"], ["Salários da equipe", "salarios", 2430000, "20"], ["Conta de energia do galpão", "energia", 118437, "12"],
      ["Internet e telefone", "internet", 28990, "15"], ["Contador", "contador", 95000, "08"]]
      .forEach(([nome, cat, valor, dia]) => despesa(nome, cat, "fixa", valor, `${ant}-${dia}`));
    despesa("Revisão do caminhão", "manutencao", "variavel", 184000, `${ant}-18`, 2);
  }

  Dominio.Resultado = { doPeriodo, intervalo, mesAnterior, MESES };
  Dominio.estender({
    semear,
    rotas: [["GET", /^\/api\/resultado$/, (db, m, q) => dre(db, q)]],
  });
  if (typeof module !== "undefined" && module.exports) module.exports = Dominio;
})(typeof self !== "undefined" ? self : this);
