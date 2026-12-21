// O desempenho das rotas e dos clientes, pro dono (pedido dele: "uma visão de performance pra entender os indicadores
// de desempenho de cada rota" e "tem que ser das rotas mas também tem que ser dos clientes"). Módulo do domínio
// (public/shared/dominio.js, pelo Dominio.estender): roda igual no servidor e na demonstração do navegador.
//
// Rotas: as 7 lado a lado num período (de, ate), ordenadas pelo resultado (vendas − vales − despesas da rota, o mesmo
// da DRE da rota em public/shared/resultado.js), com águas vendidas e por dia de rota, faturamento, ticket médio,
// clientes atendidos, recebido na hora × fiado em aberto, vales sobre o faturamento, avariadas trocadas, as cheias que
// faltaram na volta e a diferença do caixa. A rota que destoa da média ganha um aviso em frase.
// Clientes: o ranking do período (geral ou de uma rota) e os avisos em frase — quem parou de comprar (os dias desde o
// último pedido contra o intervalo médio entre os pedidos dele), fiado que cresce e comodato alto pra pouca compra.
(function (raiz) {
  "use strict";
  const Dominio = typeof module !== "undefined" && module.exports ? require("./dominio.js") : raiz.Dominio;
  const { Recusa, dataValida, rotaOuRecusa } = Dominio.interno;

  const DIA = 86400000;
  const dias = (de, ate) => Math.round((Date.parse(ate) - Date.parse(de)) / DIA);
  const somar = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * DIA).toISOString().slice(0, 10);
  const reais = (c) => "R$ " + (c / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pct = (v, de) => (de ? Math.round((v / de) * 1000) / 10 : 0); // uma casa: 12,3%
  const pctTexto = (p) => String(p).replace(".", ",") + "%";
  // o que o cliente ainda deve num pedido (o mesmo de public/shared/cobranca.js), olhando só o que foi pago até "ate"
  const SALDO = `p.total_centavos - p.recebido_centavos - (SELECT COALESCE(SUM(r.valor_centavos),0) FROM recebimentos r
    WHERE r.pedido_id = p.id AND r.forma IN ('dinheiro','pix','pix_nao_caiu') AND r.data <= ?)`;

  // o período: "de" e "ate" (ano-mês-dia); sem eles, os últimos 30 dias até hoje
  function periodo(q) {
    const ate = q.ate ? dataValida(q.ate) : (q.hoje ? dataValida(q.hoje) : Dominio.hojeLocal());
    const de = q.de ? dataValida(q.de) : somar(ate, -29);
    if (de > ate) throw new Recusa("O começo do período ficou depois do fim: confira as datas.");
    if (dias(de, ate) > 366) throw new Recusa("Escolha um período de até um ano.");
    return { de, ate, dias: dias(de, ate) + 1 };
  }

  // ── as rotas ──────────────────────────────────────────────────────────────────────
  function daRota(db, r, de, ate) {
    const p = [de, ate, r.id];
    const v = db.get(`SELECT COALESCE(SUM(p.crystal + p.iaia),0) AS aguas, COALESCE(SUM(p.total_centavos),0) AS faturamento,
      COUNT(p.id) AS pedidos, COUNT(DISTINCT p.cliente_id) AS clientes, COUNT(DISTINCT p.viagem_id) AS dias,
      COALESCE(SUM(CASE WHEN p.forma IN ('dinheiro','pix') THEN p.recebido_centavos ELSE 0 END),0) AS na_hora,
      COALESCE(SUM(p.troca_baixa_crystal + p.troca_baixa_iaia + p.troca_verde_crystal + p.troca_verde_iaia),0) AS trocadas
      FROM pedidos p JOIN viagens v ON v.id = p.viagem_id WHERE v.data BETWEEN ? AND ? AND v.rota_id = ?`, p);
    const fiado = db.get(`SELECT COALESCE(SUM(${SALDO}),0) AS t FROM pedidos p JOIN viagens v ON v.id = p.viagem_id
      WHERE v.data BETWEEN ? AND ? AND v.rota_id = ?`, [ate, de, ate, r.id]).t;
    // as cheias que faltaram na volta: por marca, o que devia voltar (saída − vendida) menos o que voltou (boas + avariadas)
    const faltaram = db.all(`SELECT v.saida_crystal - COALESCE(SUM(p.crystal),0) - (v.volta_cheias_crystal + v.volta_baixa_crystal + v.volta_verde_crystal) AS c,
        v.saida_iaia - COALESCE(SUM(p.iaia),0) - (v.volta_cheias_iaia + v.volta_baixa_iaia + v.volta_verde_iaia) AS i
      FROM viagens v LEFT JOIN pedidos p ON p.viagem_id = v.id WHERE v.data BETWEEN ? AND ? AND v.rota_id = ? AND v.conferida_em IS NOT NULL
      GROUP BY v.id`, p).reduce((t, x) => t + Math.max(0, x.c) + Math.max(0, x.i), 0);
    const caixa = db.get(`SELECT COALESCE(SUM(f.diferenca_centavos),0) AS t FROM fechamentos f JOIN viagens v ON v.id = f.viagem_id
      WHERE v.data BETWEEN ? AND ? AND v.rota_id = ?`, p).t;
    const res = Dominio.Resultado.doPeriodo(db, de, ate, r.id);
    const despesas = res.cmv + res.variaveis + res.fixas;
    return {
      id: r.id, nome: r.nome, motorista: r.motorista,
      aguas: v.aguas, dias: v.dias, aguas_por_dia: v.dias ? Math.round(v.aguas / v.dias) : 0,
      faturamento_centavos: v.faturamento, pedidos: v.pedidos, ticket_medio_centavos: v.pedidos ? Math.round(v.faturamento / v.pedidos) : 0,
      clientes: v.clientes, recebido_na_hora_centavos: v.na_hora, pct_na_hora: pct(v.na_hora, v.faturamento),
      fiado_aberto_centavos: fiado, pct_fiado: pct(fiado, v.faturamento),
      vales_centavos: res.vales, pct_vales: pct(res.vales, v.faturamento), despesas_centavos: despesas, pct_despesas: pct(despesas, v.faturamento),
      resultado_centavos: v.faturamento - res.vales - despesas,
      avariadas_trocadas: v.trocadas, cheias_faltaram: faltaram, diferenca_caixa_centavos: caixa,
    };
  }

  // o aviso da rota que destoa: o fiado em aberto, os vales ou as despesas da rota bem acima da média das rotas que venderam, e as faltas
  function avisosDasRotas(rotas) {
    const com = rotas.filter((r) => r.faturamento_centavos > 0), avisos = [];
    const media = (k) => (com.length ? Math.round((com.reduce((t, r) => t + r[k], 0) / com.length) * 10) / 10 : 0);
    [["pct_fiado", "de fiado em aberto"], ["pct_vales", "do faturamento em vales"], ["pct_despesas", "do faturamento em despesas da rota"]].forEach(([k, oQue]) => {
      const m = media(k);
      com.filter((r) => r[k] >= 2 * m && r[k] - m >= 1).forEach((r) => avisos.push({ rota_id: r.id, tipo: k,
        frase: `${r.nome}: ${pctTexto(r[k])} ${oQue}, a média das rotas é ${pctTexto(m)}.` }));
    });
    rotas.filter((r) => r.cheias_faltaram > 0).forEach((r) => avisos.push({ rota_id: r.id, tipo: "carga",
      frase: `${r.nome}: faltaram ${r.cheias_faltaram} água${r.cheias_faltaram === 1 ? "" : "s"} cheia${r.cheias_faltaram === 1 ? "" : "s"} na volta do caminhão.` }));
    rotas.filter((r) => r.diferenca_caixa_centavos < 0).forEach((r) => avisos.push({ rota_id: r.id, tipo: "caixa",
      frase: `${r.nome}: faltaram ${reais(-r.diferenca_caixa_centavos)} no caixa fechado.` }));
    return avisos;
  }

  function desempenhoRotas(db, q) {
    const per = periodo(q);
    const rotas = db.all("SELECT * FROM rotas ORDER BY id").map((r) => daRota(db, r, per.de, per.ate))
      .sort((a, b) => b.resultado_centavos - a.resultado_centavos || a.id - b.id);
    const soma = (k) => rotas.reduce((t, r) => t + r[k], 0);
    const total = { aguas: soma("aguas"), faturamento_centavos: soma("faturamento_centavos"), resultado_centavos: soma("resultado_centavos"),
      fiado_aberto_centavos: soma("fiado_aberto_centavos"), vales_centavos: soma("vales_centavos"), pedidos: soma("pedidos") };
    total.pct_fiado = pct(total.fiado_aberto_centavos, total.faturamento_centavos);
    return Object.assign(per, { rotas, total, avisos: avisosDasRotas(rotas) });
  }

  // ── os clientes ───────────────────────────────────────────────────────────────────
  // "comprava toda semana", "comprava todo dia", "comprava a cada 12 dias"
  function frequencia(intervalo) {
    if (intervalo <= 1.5) return "comprava todo dia";
    if (intervalo >= 6 && intervalo <= 8) return "comprava toda semana";
    if (intervalo >= 13 && intervalo <= 16) return "comprava a cada 15 dias";
    return `comprava a cada ${Math.round(intervalo)} dias`;
  }

  function desempenhoClientes(db, q) {
    const per = periodo(q), { de, ate } = per;
    const rota = q.rota ? rotaOuRecusa(db, q.rota) : null;
    const rf = rota ? " AND c.rota_id = ?" : "", rp = rota ? [rota.id] : [];
    // todo o histórico até "ate": a frequência, o comodato e o fiado em aberto não começam no período
    const hist = db.all(`SELECT c.id, c.nome, c.rota_id, r.nome AS rota,
        c.comodato_inicial_crystal + c.comodato_inicial_iaia + COALESCE(SUM(p.crystal - p.vazios_crystal + p.iaia - p.vazios_iaia),0) AS comodato,
        COUNT(DISTINCT v.data) AS dias_com_pedido, MIN(v.data) AS primeiro, MAX(v.data) AS ultimo
      FROM clientes c JOIN rotas r ON r.id = c.rota_id
      LEFT JOIN pedidos p ON p.cliente_id = c.id AND p.viagem_id IN (SELECT id FROM viagens WHERE data <= ?)
      LEFT JOIN viagens v ON v.id = p.viagem_id
      WHERE 1 = 1${rf} GROUP BY c.id ORDER BY c.id`, [ate, ...rp]);
    const noPeriodo = {};
    db.all(`SELECT p.cliente_id AS id, SUM(p.crystal + p.iaia) AS aguas, SUM(p.total_centavos) AS faturamento, COUNT(p.id) AS pedidos,
        SUM(CASE WHEN p.forma = 'fiado' OR p.situacao IN ('pendente','parcial') THEN 1 ELSE 0 END) AS fiados
      FROM pedidos p JOIN viagens v ON v.id = p.viagem_id JOIN clientes c ON c.id = p.cliente_id
      WHERE v.data BETWEEN ? AND ?${rf} GROUP BY p.cliente_id`, [de, ate, ...rp]).forEach((x) => { noPeriodo[x.id] = x; });
    // o fiado em aberto no fim do período, desde quando, e o que estava aberto no começo dele (pra ver se cresce)
    const aberto = {}, antes = {};
    db.all(`SELECT p.cliente_id AS id, SUM(${SALDO}) AS saldo, MIN(v.data) AS desde FROM pedidos p JOIN viagens v ON v.id = p.viagem_id
      JOIN clientes c ON c.id = p.cliente_id WHERE v.data <= ? AND ${SALDO} > 0${rf} GROUP BY p.cliente_id`, [ate, ate, ate, ...rp])
      .forEach((x) => { aberto[x.id] = x; });
    const vespera = somar(de, -1);
    db.all(`SELECT p.cliente_id AS id, SUM(${SALDO}) AS saldo FROM pedidos p JOIN viagens v ON v.id = p.viagem_id
      JOIN clientes c ON c.id = p.cliente_id WHERE v.data <= ? AND ${SALDO} > 0${rf} GROUP BY p.cliente_id`, [vespera, vespera, vespera, ...rp])
      .forEach((x) => { antes[x.id] = x.saldo; });

    const clientes = hist.map((h) => {
      const n = noPeriodo[h.id] || { aguas: 0, faturamento: 0, pedidos: 0, fiados: 0 }, a = aberto[h.id];
      const intervalo = h.dias_com_pedido >= 3 ? dias(h.primeiro, h.ultimo) / (h.dias_com_pedido - 1) : null;
      return {
        id: h.id, nome: h.nome, rota_id: h.rota_id, rota: h.rota,
        aguas: n.aguas, faturamento_centavos: n.faturamento, pedidos: n.pedidos,
        ticket_medio_centavos: n.pedidos ? Math.round(n.faturamento / n.pedidos) : 0,
        ultimo_pedido: h.ultimo, dias_sem_pedido: h.ultimo ? dias(h.ultimo, ate) : null,
        intervalo_medio_dias: intervalo == null ? null : Math.round(intervalo * 10) / 10,
        fiado_aberto_centavos: a ? a.saldo : 0, fiado_desde: a ? a.desde : null, fiado_dias: a ? dias(a.desde, ate) : null,
        fiado_inicio_centavos: antes[h.id] || 0, pedidos_fiado: n.fiados, comodato: h.comodato,
      };
    });
    const avisos = [];
    // parou de comprar: comprava com frequência (3 dias de pedido ou mais) e já passou do dobro do intervalo dele
    clientes.filter((c) => c.intervalo_medio_dias && c.dias_sem_pedido >= 10 && c.dias_sem_pedido > 2 * c.intervalo_medio_dias)
      .sort((a, b) => b.dias_sem_pedido - a.dias_sem_pedido)
      .forEach((c) => avisos.push({ cliente_id: c.id, tipo: "parou", frase: `${c.nome}: sem pedido há ${c.dias_sem_pedido} dias, ${frequencia(c.intervalo_medio_dias)}.` }));
    // fiado que cresce: mais em aberto no fim do período que no começo, com 2 pedidos sem pagar ou mais no período
    clientes.filter((c) => c.pedidos_fiado >= 2 && c.fiado_aberto_centavos > c.fiado_inicio_centavos)
      .sort((a, b) => (b.fiado_aberto_centavos - b.fiado_inicio_centavos) - (a.fiado_aberto_centavos - a.fiado_inicio_centavos))
      .forEach((c) => avisos.push({ cliente_id: c.id, tipo: "fiado", frase: `${c.nome}: o fiado subiu de ${reais(c.fiado_inicio_centavos)} pra ${reais(c.fiado_aberto_centavos)} no período, ${c.pedidos_fiado} pedidos sem pagar.` }));
    // comodato alto pra pouca compra: 10 garrafões ou mais na casa dele e menos da metade disso em águas no período
    clientes.filter((c) => c.comodato >= 10 && c.aguas * 2 < c.comodato)
      .sort((a, b) => b.comodato - a.comodato)
      .forEach((c) => avisos.push({ cliente_id: c.id, tipo: "comodato", frase: `${c.nome}: ${c.comodato} garrafões em comodato e ${c.aguas ? `só ${c.aguas} águas compradas` : "nenhuma água comprada"} no período.` }));
    const ranking = clientes.filter((c) => c.pedidos > 0).sort((a, b) => b.faturamento_centavos - a.faturamento_centavos || a.id - b.id);
    ranking.forEach((c, i) => { c.posicao = i + 1; });
    return Object.assign(per, { rota: rota ? { id: rota.id, nome: rota.nome } : null, rotas: db.all("SELECT id, nome FROM rotas ORDER BY id"),
      clientes: ranking, sem_compra: clientes.length - ranking.length, avisos });
  }

  // ── a demonstração: um cliente que parou e uma rota que destoa (sem pendência nova: o Quem cobrar fica igual) ───────────────────────────
  // O Mercado Bom Preço compra no pix confirmado: nada novo no Quem cobrar. Os dias da demonstração já foram conferidos e fechados: o pedido novo entra direto no banco, a carga daquele dia
  // sobe o mesmo tanto (o confronto continua batendo) e nada mexe no dinheiro do dia (o fechamento continua certo).
  function pedidoNoDia(db, rotaId, data, clienteId, crystal, iaia, pix) {
    let v = db.get("SELECT id FROM viagens WHERE rota_id = ? AND data = ?", [rotaId, data]);
    if (!v) { // antes do histórico da demonstração: um dia só com esse pedido, conferido
      db.run(`INSERT INTO viagens (rota_id, data, placa, carga_conferida, volta_cheias_crystal, volta_cheias_iaia, volta_baixa_crystal, volta_baixa_iaia,
        volta_verde_crystal, volta_verde_iaia, volta_vazios_crystal, volta_vazios_iaia, conferida_em)
        SELECT id, ?, placa, 1, 0, 0, 0, 0, 0, 0, 0, 0, ? FROM rotas WHERE id = ?`, [data, data + "T21:00:00.000Z", rotaId]);
      v = db.get("SELECT id FROM viagens WHERE rota_id = ? AND data = ?", [rotaId, data]);
    }
    const precos = {}; db.all("SELECT id, preco_centavos FROM produtos").forEach((x) => { precos[x.id] = x.preco_centavos; });
    const total = crystal * precos.crystal + iaia * precos.iaia;
    db.run(`INSERT INTO pedidos (viagem_id, cliente_id, crystal, iaia, vazios_crystal, vazios_iaia, total_centavos, recebido_centavos, forma,
      situacao, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [v.id, clienteId, crystal, iaia, pix ? crystal : 0, pix ? iaia : 0, total,
      pix ? total : 0, pix ? "pix" : "fiado", pix ? "pago" : "pendente", data + "T10:00:00.000Z"]);
    if (pix) {
      const p = db.get("SELECT MAX(id) AS id FROM pedidos").id;
      db.run("INSERT INTO recebimentos (pedido_id, valor_centavos, forma, quem, observacao, data, criado_em) VALUES (?, ?, 'pix_confirmado', 'financeiro', '', ?, ?)",
        [p, total, data, data + "T18:00:00.000Z"]);
      // os vazios que ele devolveu voltaram no caminhão
      db.run("UPDATE viagens SET volta_vazios_crystal = volta_vazios_crystal + ?, volta_vazios_iaia = volta_vazios_iaia + ? WHERE id = ? AND conferida_em IS NOT NULL",
        [crystal, iaia, v.id]);
    }
    db.run("UPDATE viagens SET saida_crystal = saida_crystal + ?, saida_iaia = saida_iaia + ? WHERE id = ?", [crystal, iaia, v.id]);
    return true;
  }
  function novo(db, rotaId, nome, endereco) {
    db.run("INSERT INTO clientes (rota_id, nome, endereco) VALUES (?, ?, ?)", [rotaId, nome, endereco]);
    return db.get("SELECT MAX(id) AS id FROM clientes").id;
  }
  function semear(db, data) {
    // o Mercado Bom Preço (Rota 2) comprava toda semana, no pix, e sumiu há uns 24 dias
    const bom = novo(db, 2, "Mercado Bom Preço", "Rua B, 412");
    for (let n = 66; n >= 24; n -= 7) {
      const dia = somar(data, -n);
      pedidoNoDia(db, 2, new Date(dia + "T12:00:00Z").getUTCDay() === 0 ? somar(dia, -1) : dia, bom, 12, 6, true); // domingo, o sábado
    }
    // a Rota 5 (zona rural, estrada de terra) trocou a embreagem do caminhão: destoa nas despesas da rota nos 30 dias.
    // Cai no último dia do mês anterior (ou 25 dias atrás, no fim do mês): o mês atual, ainda curto, segue com lucro na DRE
    const dia = Number(data.slice(8)) >= 26 ? somar(data, -25) : somar(data.slice(0, 8) + "01", -1);
    db.run(`INSERT INTO despesas (descricao, categoria, tipo, valor_centavos, vencimento, paga_em, rota_id, recorrente, criado_em)
      VALUES ('Troca da embreagem do caminhão', 'manutencao', 'variavel', 650000, ?, ?, 5, 0, ?)`, [dia, dia, dia + "T12:00:00.000Z"]);
  }

  Dominio.Desempenho = { periodo, desempenhoRotas, desempenhoClientes };
  Dominio.estender({
    semear,
    rotas: [
      ["GET", /^\/api\/desempenho\/rotas$/, (db, m, q) => desempenhoRotas(db, q)],
      ["GET", /^\/api\/desempenho\/clientes$/, (db, m, q) => desempenhoClientes(db, q)],
    ],
  });
  if (typeof module !== "undefined" && module.exports) module.exports = Dominio;
})(typeof self !== "undefined" ? self : this);
