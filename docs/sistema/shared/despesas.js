// As despesas da empresa e de cada rota: fixas (aluguel, salários…), variáveis (combustível, manutenção, impostos…)
// e o custo da mercadoria (a compra de água do fornecedor, por marca), com o vencimento, a baixa (paga em) e a fixa que
// repete todo mês. A lista "A pagar" separa as vencidas, as desta semana e as dos próximos 30 dias, com o total de cada
// faixa — a previsibilidade que o dono pediu. Módulo do domínio (public/shared/dominio.js): roda igual no servidor e na
// demonstração do navegador, sem build.
//
// Pensado já pra DRE do mês e pro desempenho das rotas (as próximas entregas): cada despesa guarda o TIPO (fixa,
// variável ou mercadoria, pela categoria), o vencimento (a competência) e a data em que foi paga (o caixa), e é da
// empresa (rota_id nulo) ou de uma rota. Os vales do motorista continuam no caixa da rota (public/shared/caixa.js) e
// entram no resultado da rota junto com estas. Datas são texto "ano-mês-dia", sem fuso: um vencimento é um dia do
// calendário, não um instante (guia web: capture-location-agnostic-data; o Temporal ainda não é Baseline).
(function (raiz) {
  "use strict";
  const Dominio = typeof module !== "undefined" && module.exports ? require("./dominio.js") : raiz.Dominio;
  const { Recusa, autor, dataValida, rotaOuRecusa } = Dominio.interno;

  // a categoria decide o tipo: é o tipo que a DRE separa (mercadoria → margem; variável; fixa)
  const CATEGORIAS = [
    { id: "aluguel", nome: "Aluguel", tipo: "fixa" },
    { id: "salarios", nome: "Salários e encargos", tipo: "fixa" },
    { id: "energia", nome: "Energia e água do galpão", tipo: "fixa" },
    { id: "internet", nome: "Internet e telefone", tipo: "fixa" },
    { id: "contador", nome: "Contador", tipo: "fixa" },
    { id: "agua_crystal", nome: "Compra de água Crystal", tipo: "mercadoria", marca: "crystal" },
    { id: "agua_iaia", nome: "Compra de água Iaiá", tipo: "mercadoria", marca: "iaia" },
    { id: "combustivel", nome: "Combustível da frota", tipo: "variavel" },
    { id: "manutencao", nome: "Manutenção dos caminhões", tipo: "variavel" },
    { id: "impostos", nome: "Impostos e taxas (IPVA…)", tipo: "variavel" },
    { id: "outras", nome: "Outras despesas", tipo: "variavel" },
  ];
  const TIPOS = { fixa: "Fixa", variavel: "Variável", mercadoria: "Custo da mercadoria" };
  // a maior conta do mês de uma distribuidora de 7 caminhões (a folha, a compra de água) fica bem abaixo disso
  const MAX_CENTAVOS = 50000000; // R$ 500.000,00
  const SEMANA = 7, HORIZONTE = 30; // esta semana: hoje e os 6 dias seguintes; os próximos 30 dias: do 7º ao 30º

  const ESQUEMA = `
  CREATE TABLE IF NOT EXISTS despesas (
    id INTEGER PRIMARY KEY, descricao TEXT NOT NULL, categoria TEXT NOT NULL, tipo TEXT NOT NULL,
    valor_centavos INTEGER NOT NULL, vencimento TEXT NOT NULL, paga_em TEXT,
    rota_id INTEGER REFERENCES rotas(id), recorrente INTEGER NOT NULL DEFAULT 0, origem_id INTEGER REFERENCES despesas(id),
    criado_em TEXT NOT NULL, UNIQUE (origem_id, vencimento));
  CREATE INDEX IF NOT EXISTS despesas_vencimento ON despesas (vencimento);`;

  // ── datas do calendário, em texto ─────────────────────────────────────────────────
  const somarDias = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
  const diasEntre = (de, ate) => Math.round((Date.parse(ate + "T00:00:00Z") - Date.parse(de + "T00:00:00Z")) / 86400000);
  const diasNoMes = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate(); // m de 1 a 12
  // o mesmo dia no mês seguinte; dia 31 (ou 29, 30) num mês mais curto cai no último dia dele
  function mesSeguinte(d, dia) {
    let [a, m] = d.split("-").map(Number);
    m += 1; if (m > 12) { m = 1; a += 1; }
    const dd = Math.min(dia, diasNoMes(a, m));
    return `${a}-${String(m).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
  }
  const dataReal = (s) => { const [a, m, d] = s.split("-").map(Number); return m >= 1 && m <= 12 && d >= 1 && d <= diasNoMes(a, m); };

  // ── a fixa que repete: a série gera as próximas até a data pedida ───────────────────
  // A primeira despesa da série é a origem (origem_id = o próprio id); as do mês seguinte copiam a descrição, a
  // categoria, o valor e a rota dela, no mesmo dia do mês. Gera-se ao lançar (a do mês seguinte já fica programada) e
  // ao abrir o "A pagar" (até o fim dos próximos 30 dias): uma fixa lançada há meses continua aparecendo, sem tarefa
  // agendada. UNIQUE (origem_id, vencimento) impede repetir a mesma.
  function gerarRecorrentes(db, ate) {
    const series = db.all("SELECT * FROM despesas WHERE recorrente = 1 AND origem_id = id");
    series.forEach((o) => {
      const dia = Number(o.vencimento.slice(8, 10));
      let ultimo = db.get("SELECT MAX(vencimento) AS v FROM despesas WHERE origem_id = ?", [o.id]).v;
      for (let n = 0; n < 60; n++) { // 5 anos de uma vez é o teto: ninguém abre o app depois de tanto tempo
        const prox = mesSeguinte(ultimo, dia);
        if (prox > ate) break;
        db.run(`INSERT INTO despesas (descricao, categoria, tipo, valor_centavos, vencimento, rota_id, recorrente, origem_id, criado_em)
          VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`, [o.descricao, o.categoria, o.tipo, o.valor_centavos, prox, o.rota_id, o.id, new Date().toISOString()]);
        ultimo = prox;
      }
    });
  }

  // a linha que a tela e a DRE leem: o nome da categoria, de quem é (empresa ou a rota) e quantos dias faltam
  const SELECAO = `SELECT d.*, r.nome AS rota FROM despesas d LEFT JOIN rotas r ON r.id = d.rota_id`;
  function vestir(l, hoje) {
    const c = CATEGORIAS.find((x) => x.id === l.categoria) || { nome: l.categoria };
    return Object.assign(l, { categoria_nome: c.nome, tipo_nome: TIPOS[l.tipo], rota: l.rota || "Empresa",
      recorrente: !!l.recorrente, dias: hoje ? diasEntre(hoje, l.vencimento) : null });
  }
  function despesaPorId(db, id) { return db.get(SELECAO + " WHERE d.id = ?", [Number(id)]); }

  function lancar(db, c) {
    const descricao = String(c.descricao || "").trim();
    if (descricao.length < 2) throw new Recusa("Escreva a descrição da despesa (pelo menos 2 letras).");
    if (descricao.length > 80) throw new Recusa("A descrição passou de 80 letras: abrevie.");
    const cat = CATEGORIAS.find((x) => x.id === c.categoria);
    if (!cat) throw new Recusa("Escolha a categoria da despesa.");
    const valor = Number(c.valor);
    if (!Number.isInteger(valor) || valor <= 0) throw new Recusa("Informe o valor da despesa em reais, maior que zero.");
    if (valor > MAX_CENTAVOS) throw new Recusa("O valor passou de R$ 500.000,00: confira o valor digitado.");
    if (!c.vencimento) throw new Recusa("Informe o dia do vencimento.");
    const vencimento = dataValida(c.vencimento);
    if (!dataReal(vencimento)) throw new Recusa("Esse dia de vencimento não existe no calendário: confira.");
    // de quem é: da empresa (vazio ou "empresa") ou de uma das rotas
    const daEmpresa = c.rota_id === undefined || c.rota_id === null || c.rota_id === "" || c.rota_id === "empresa";
    const rotaId = daEmpresa ? null : rotaOuRecusa(db, c.rota_id).id;
    const recorrente = c.recorrente === true || c.recorrente === "1" || c.recorrente === 1 || c.recorrente === "sim";
    db.run(`INSERT INTO despesas (descricao, categoria, tipo, valor_centavos, vencimento, rota_id, recorrente, criado_em, quem_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [descricao, cat.id, cat.tipo, valor, vencimento, rotaId, recorrente ? 1 : 0, new Date().toISOString(), autor()]);
    const id = db.get("SELECT MAX(id) AS id FROM despesas").id;
    if (recorrente) {
      db.run("UPDATE despesas SET origem_id = id WHERE id = ?", [id]);
      gerarRecorrentes(db, mesSeguinte(vencimento, Number(vencimento.slice(8, 10)))); // a do mês seguinte já fica programada
    }
    const serie = recorrente ? db.all(SELECAO + " WHERE d.origem_id = ? ORDER BY d.vencimento", [id]).map((l) => vestir(l)) : [];
    return { despesa: vestir(despesaPorId(db, id)), serie };
  }

  // a baixa: a despesa foi paga nesse dia (o caixa da DRE conta por esta data)
  function pagar(db, id, c) {
    const d = despesaPorId(db, id);
    if (!d) throw new Recusa("Essa despesa não existe.", 404);
    if (d.paga_em) throw new Recusa(`Essa despesa já foi paga em ${d.paga_em.split("-").reverse().join("/")}.`, 409);
    const data = dataValida(c.data);
    if (!dataReal(data)) throw new Recusa("Esse dia de pagamento não existe no calendário: confira.");
    db.run("UPDATE despesas SET paga_em = ?, paga_quem_id = ? WHERE id = ?", [data, autor(), d.id]);
    return { despesa: vestir(despesaPorId(db, d.id)) };
  }

  // de quem: "empresa" só as da empresa; o número de uma rota só as dela; vazio todas
  function filtroDeQuem(db, rota) {
    if (!rota) return { sql: "", p: [] };
    if (rota === "empresa") return { sql: " AND d.rota_id IS NULL", p: [] };
    return { sql: " AND d.rota_id = ?", p: [rotaOuRecusa(db, rota).id] };
  }

  // o "A pagar": as em aberto, em três faixas (vencidas, esta semana, os próximos 30 dias) e o que vem depois
  function aPagar(db, q) {
    const hoje = dataValida(q.hoje);
    const semana = somarDias(hoje, SEMANA - 1), mes = somarDias(hoje, HORIZONTE);
    gerarRecorrentes(db, mes);
    const f = filtroDeQuem(db, q.rota);
    const abertas = db.all(SELECAO + " WHERE d.paga_em IS NULL" + f.sql + " ORDER BY d.vencimento, d.id", f.p).map((l) => vestir(l, hoje));
    const faixa = (id, nome, ate, filtro) => {
      const despesas = abertas.filter(filtro);
      return { id, nome, ate, despesas, total_centavos: despesas.reduce((t, x) => t + x.valor_centavos, 0) };
    };
    const faixas = [
      faixa("vencidas", "Vencidas", null, (x) => x.vencimento < hoje),
      faixa("semana", "Esta semana", semana, (x) => x.vencimento >= hoje && x.vencimento <= semana),
      faixa("mes", "Próximos 30 dias", mes, (x) => x.vencimento > semana && x.vencimento <= mes),
    ];
    const depois = abertas.filter((x) => x.vencimento > mes);
    return {
      hoje, categorias: CATEGORIAS, faixas,
      total_centavos: faixas.reduce((t, x) => t + x.total_centavos, 0),
      depois: { quantas: depois.length, total_centavos: depois.reduce((t, x) => t + x.valor_centavos, 0), primeira: depois[0] ? depois[0].vencimento : null },
    };
  }

  // as despesas de um período pelo vencimento (a competência), pagas ou não — o que a DRE do mês vai somar
  function doPeriodo(db, de, ate, rota) {
    gerarRecorrentes(db, ate);
    const f = filtroDeQuem(db, rota);
    return db.all(SELECAO + " WHERE d.vencimento BETWEEN ? AND ?" + f.sql + " ORDER BY d.vencimento, d.id", [de, ate, ...f.p]).map((l) => vestir(l));
  }

  // a demonstração, pra uma distribuidora de 7 caminhões: o galpão, a folha, a água das duas marcas, o combustível da
  // frota, a manutenção e o IPVA de uma rota, uma conta vencida e o contador já pago
  function semear(db, data) {
    const d = (n) => somarDias(data, n);
    const l = (descricao, categoria, reais, n, extra) => lancar(db, Object.assign({ descricao, categoria, valor: Math.round(reais * 100), vencimento: d(n) }, extra)).despesa;
    l("Conta de energia do galpão", "energia", 1184.37, -3, { recorrente: true });
    l("Aluguel do galpão", "aluguel", 6500, 3, { recorrente: true });
    l("Compra de água Crystal — 1.800 garrafões", "agua_crystal", 12600, 5);
    l("Troca de pneu do caminhão", "manutencao", 1250, 1, { rota_id: 3 });
    l("Combustível da frota — quinzena", "combustivel", 8420, 9);
    l("Salários da equipe", "salarios", 24300, 12, { recorrente: true });
    l("Internet e telefone", "internet", 289.9, 16, { recorrente: true });
    l("Compra de água Iaiá — 1.650 garrafões", "agua_iaia", 9900, 19);
    l("IPVA do caminhão — parcela", "impostos", 1380, 24, { rota_id: 5 });
    l("IPVA do caminhão — parcela", "impostos", 1460, 45, { rota_id: 7 });
    const contador = l("Contador", "contador", 950, -6, { recorrente: true });
    pagar(db, contador.id, { data: d(-6) });
  }

  Dominio.Despesas = { CATEGORIAS, TIPOS, gerarRecorrentes, doPeriodo, somarDias, mesSeguinte };
  Dominio.estender({
    esquema: ESQUEMA,
    colunas: [["despesas", "quem_id", "INTEGER"], ["despesas", "paga_quem_id", "INTEGER"]],
    semear,
    rotas: [
      ["GET", /^\/api\/despesas$/, (db, m, q) => aPagar(db, q)],
      ["POST", /^\/api\/despesas$/, (db, m, q, c) => lancar(db, c), 201],
      ["POST", /^\/api\/despesas\/(\d+)\/pagamento$/, (db, m, q, c) => pagar(db, m[1], c)],
    ],
  });
  if (typeof module !== "undefined" && module.exports) module.exports = Dominio;
})(typeof self !== "undefined" ? self : this);
