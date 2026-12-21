// O coração da F.S. Distribuidora: o banco, as regras e a API — as MESMAS funções no servidor (node:sqlite) e na
// demonstração do navegador (sql.js). Quem chama passa um "banco" com exec/run/all/get e recebe { status, corpo }.
(function (raiz) {
  "use strict";

  const MARCAS = [
    { id: "crystal", nome: "Crystal 20L" },
    { id: "iaia", nome: "Iaiá 20L" },
  ];
  const FORMAS = ["dinheiro", "pix"];
  // a escala do dono: ~700 águas por caminhão. Um garrafão cheio pesa ~21 kg: 700 são ~15 t (um caminhão truck);
  // 1.500 são ~31 t, mais do que qualquer caminhão de entrega carrega — acima disso é engano de digitação.
  const MAX_CAMINHAO = 1500;
  // um pedido é a porta de UM cliente: 300 garrafões já é um condomínio grande ou um evento
  const MAX_PEDIDO = 300;
  const MAX_COMODATO = 999; // garrafões que já estavam com o cliente antes do sistema

  const ESQUEMA = `
  CREATE TABLE IF NOT EXISTS produtos (id TEXT PRIMARY KEY, nome TEXT NOT NULL, preco_centavos INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS rotas (id INTEGER PRIMARY KEY, nome TEXT NOT NULL, placa TEXT NOT NULL, motorista TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS clientes (
    id INTEGER PRIMARY KEY, nome TEXT NOT NULL, rota_id INTEGER REFERENCES rotas(id),
    endereco TEXT NOT NULL DEFAULT '', telefone TEXT NOT NULL DEFAULT '',
    comodato_inicial_crystal INTEGER NOT NULL DEFAULT 0, comodato_inicial_iaia INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS viagens (
    id INTEGER PRIMARY KEY, rota_id INTEGER NOT NULL REFERENCES rotas(id), data TEXT NOT NULL, placa TEXT NOT NULL,
    saida_crystal INTEGER NOT NULL DEFAULT 0, saida_iaia INTEGER NOT NULL DEFAULT 0, carga_conferida INTEGER NOT NULL DEFAULT 0,
    volta_cheias_crystal INTEGER, volta_cheias_iaia INTEGER,
    volta_baixa_crystal INTEGER, volta_baixa_iaia INTEGER, volta_verde_crystal INTEGER, volta_verde_iaia INTEGER,
    volta_vazios_crystal INTEGER, volta_vazios_iaia INTEGER, conferida_em TEXT,
    UNIQUE (rota_id, data));
  CREATE TABLE IF NOT EXISTS pedidos (
    id INTEGER PRIMARY KEY, viagem_id INTEGER NOT NULL REFERENCES viagens(id), cliente_id INTEGER NOT NULL REFERENCES clientes(id),
    crystal INTEGER NOT NULL DEFAULT 0, iaia INTEGER NOT NULL DEFAULT 0,
    vazios_crystal INTEGER NOT NULL DEFAULT 0, vazios_iaia INTEGER NOT NULL DEFAULT 0,
    troca_baixa_crystal INTEGER NOT NULL DEFAULT 0, troca_baixa_iaia INTEGER NOT NULL DEFAULT 0,
    troca_verde_crystal INTEGER NOT NULL DEFAULT 0, troca_verde_iaia INTEGER NOT NULL DEFAULT 0,
    total_centavos INTEGER NOT NULL, recebido_centavos INTEGER NOT NULL DEFAULT 0,
    forma TEXT NOT NULL, situacao TEXT NOT NULL, criado_em TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS vales (
    id INTEGER PRIMARY KEY, viagem_id INTEGER NOT NULL REFERENCES viagens(id), tipo TEXT NOT NULL,
    valor_centavos INTEGER NOT NULL, foto TEXT NOT NULL, observacao TEXT NOT NULL DEFAULT '', criado_em TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS fechamentos (
    id INTEGER PRIMARY KEY, viagem_id INTEGER NOT NULL UNIQUE REFERENCES viagens(id),
    dinheiro_centavos INTEGER NOT NULL, vales_centavos INTEGER NOT NULL, esperado_centavos INTEGER NOT NULL,
    contado_centavos INTEGER NOT NULL, diferenca_centavos INTEGER NOT NULL, observacao TEXT NOT NULL DEFAULT '', fechado_em TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS recebimentos (
    id INTEGER PRIMARY KEY, pedido_id INTEGER NOT NULL REFERENCES pedidos(id), valor_centavos INTEGER NOT NULL,
    forma TEXT NOT NULL, quem TEXT NOT NULL, observacao TEXT NOT NULL DEFAULT '', data TEXT NOT NULL, criado_em TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS pessoas (
    id INTEGER PRIMARY KEY, nome TEXT NOT NULL, papel TEXT NOT NULL, rota_id INTEGER REFERENCES rotas(id),
    pin_hash TEXT NOT NULL DEFAULT '', ativo INTEGER NOT NULL DEFAULT 1, criado_em TEXT NOT NULL DEFAULT '');
  `;

  // ── dados ──────────────────────────────────────────────────────────────────────────
  // a troca de água avariada no cliente (baixa ou verde, por marca) entrou depois: o banco que já existia num arquivo
  // ganha as colunas novas aqui (o CREATE TABLE IF NOT EXISTS não mexe em tabela que já existe)
  const TROCAS = ["troca_baixa_crystal", "troca_baixa_iaia", "troca_verde_crystal", "troca_verde_iaia"];
  function preparar(db) {
    db.exec(ESQUEMA);
    // as tabelas dos módulos (despesas…): CREATE TABLE IF NOT EXISTS, então o banco antigo ganha a tabela ao abrir
    EXTENSOES.forEach((x) => { if (x.esquema) db.exec(x.esquema); });
    // as colunas que entraram depois (a troca de avariada, quem lançou…): o banco que já existia ganha aqui
    const colunas = TROCAS.map((col) => ["pedidos", col, "INTEGER NOT NULL DEFAULT 0"]);
    // o preço combinado com cada cliente (vazio: o preço da tabela de produtos)
    colunas.push(["clientes", "preco_crystal_centavos", "INTEGER"], ["clientes", "preco_iaia_centavos", "INTEGER"]);
    // o cliente inativo (0) sai do pedido do motorista; o histórico e o que ele deve ficam. Vazio (NULL) é ativo: a
    // planilha e as bases antigas não têm a coluna
    colunas.push(["clientes", "ativo", "INTEGER"]);
    EXTENSOES.forEach((x) => (x.colunas || []).forEach((c) => colunas.push(c)));
    const tem = {};
    colunas.forEach(([tabela, col, tipo]) => {
      tem[tabela] = tem[tabela] || db.all(`PRAGMA table_info(${tabela})`).map((c) => c.name);
      if (!tem[tabela].includes(col)) { db.exec(`ALTER TABLE ${tabela} ADD COLUMN ${col} ${tipo}`); tem[tabela].push(col); }
    });
  }

  // quem está fazendo a chamada (a pessoa que entrou): cada lançamento guarda o id dela em quem_id
  let quemAgora = null;
  const autor = () => (quemAgora ? quemAgora.id : null);

  function hojeLocal(agora) {
    const d = agora ? new Date(agora) : new Date();
    const local = new Date(d.getTime() - 3 * 3600 * 1000); // horário de Brasília
    return local.toISOString().slice(0, 10);
  }

  function semear(db, opcoes) {
    const data = (opcoes && opcoes.data) || hojeLocal();
    if (db.get("SELECT COUNT(*) AS n FROM rotas").n > 0) return;
    db.run("INSERT INTO produtos (id, nome, preco_centavos) VALUES (?, ?, ?)", ["crystal", "Crystal 20L", 1400]);
    db.run("INSERT INTO produtos (id, nome, preco_centavos) VALUES (?, ?, ?)", ["iaia", "Iaiá 20L", 1200]);
    const rotas = [
      ["Rota 1 — Centro", "QWE-1A23", "Josué"], ["Rota 2 — Bairro Novo", "RTY-4B56", "Marcos"],
      ["Rota 3 — Vila Industrial", "UIO-7C89", "Pedro"], ["Rota 4 — Jardim das Flores", "ASD-0D12", "Renato"],
      ["Rota 5 — Zona Rural", "FGH-3E45", "Cícero"], ["Rota 6 — Comércio", "JKL-6F78", "Anderson"],
      ["Rota 7 — Condomínios", "ZXC-9G01", "Wellington"],
    ];
    rotas.forEach((r, i) => db.run("INSERT INTO rotas (id, nome, placa, motorista) VALUES (?, ?, ?, ?)", [i + 1, r[0], r[1], r[2]]));
    const clientes = [
      [1, "Padaria Pão Quente", "Rua Sete de Setembro, 120", 4, 2], [1, "Mercadinho São José", "Av. Brasil, 455", 6, 0],
      [1, "Escritório Lima & Souza", "Rua XV, 88, sala 3", 0, 3], [1, "Dona Lourdes", "Rua das Palmeiras, 12", 2, 0],
      [2, "Bar do Tião", "Rua A, 30", 3, 1], [2, "Igreja Nova Vida", "Rua C, 210", 0, 4],
      [3, "Metalúrgica Forte", "Distrito Industrial, lote 7", 10, 0], [3, "Oficina do Beto", "Rua das Indústrias, 5", 2, 2],
      [4, "Salão Bela Flor", "Rua Margarida, 40", 1, 1], [4, "Clínica Sorriso", "Av. das Rosas, 900", 0, 3],
      [5, "Sítio Boa Esperança", "Estrada Municipal, km 4", 4, 0], [5, "Escola Rural Monteiro", "Estrada do Açude, s/n", 6, 0],
      [6, "Loja Tudo Barato", "Rua do Comércio, 77", 2, 2], [6, "Farmácia Saúde", "Rua do Comércio, 101", 3, 0],
      [7, "Condomínio Solar", "Av. Ipê, 1500", 12, 0], [7, "Condomínio Vista Verde", "Rua Jacarandá, 300", 0, 8],
    ];
    clientes.forEach((c) => db.run(
      "INSERT INTO clientes (rota_id, nome, endereco, comodato_inicial_crystal, comodato_inicial_iaia) VALUES (?, ?, ?, ?, ?)", c));
    // a escala do dono: ~700 águas por caminhão. Rotas 1 e 2 já saíram hoje; a Rota 1 está no meio do dia.
    carregar(db, 1, { data, placa: "QWE-1A23", crystal: 400, iaia: 300 });
    carregar(db, 2, { data, placa: "RTY-4B56", crystal: 380, iaia: 320 });
    lancarPedido(db, 1, { data, cliente_id: 1, crystal: 3, iaia: 0, vazios_crystal: 3, vazios_iaia: 0, pagamento: { tipo: "total", forma: "dinheiro" } });
    lancarPedido(db, 1, { data, cliente_id: 2, crystal: 4, iaia: 2, vazios_crystal: 2, vazios_iaia: 0, pagamento: { tipo: "parcial", forma: "dinheiro", valor: 3000 } });
    lancarPedido(db, 1, { data, cliente_id: 3, crystal: 0, iaia: 2, vazios_crystal: 0, vazios_iaia: 2, pagamento: { tipo: "fiado" } });
    pedidosDoCentro(db, data);
    // Rotas 6 e 7 já voltaram e foram conferidas (os vales e o caixa fechado da 7 vêm de public/shared/caixa.js)
    diaQueVoltou(db, 6, data, { placa: "JKL-6F78", crystal: 360, iaia: 340 }, 0);
    diaQueVoltou(db, 7, data, { placa: "ZXC-9G01", crystal: 420, iaia: 280 }, 1);
    EXTENSOES.forEach((x) => { if (x.semear) x.semear(db, data); });
  }

  // um dia inteiro de rota, sem sorteio: 20 clientes novos com o pedido e a volta conferida batendo
  const NOMES_DIA = ["Mercado", "Bar", "Escola", "Loja", "Clínica", "Oficina", "Padaria", "Igreja", "Academia", "Salão"];
  function diaQueVoltou(db, rotaId, data, carga, k) {
    carregar(db, rotaId, Object.assign({ data }, carga));
    for (let i = 0; i < 20; i++) {
      db.run("INSERT INTO clientes (rota_id, nome, endereco, comodato_inicial_crystal, comodato_inicial_iaia) VALUES (?, ?, ?, 4, 4)",
        [rotaId, `${NOMES_DIA[(i + k * 3) % 10]} ${SOBRENOMES[(i * 5 + k) % 21]}`, `${RUAS[(i + k) % 6]}, ${30 + i * 11}`]);
      const id = db.get("SELECT MAX(id) AS id FROM clientes").id;
      const crystal = [4, 6, 8, 10, 12][(i + k) % 5], iaia = [2, 4, 6, 8][(i * 3 + k) % 4];
      const jeito = (i + k) % 10;
      const pagamento = jeito <= 6 ? { tipo: "total", forma: "dinheiro" } : jeito <= 8 ? { tipo: "total", forma: "pix" } : { tipo: "fiado" };
      // na Rota 6, dois clientes devolveram água verde e levaram uma boa da carga (a troca no pedido, sem cobrar)
      const troca = k === 0 && (i === 3 || i === 11) ? { troca_verde_crystal: 1 } : {};
      lancarPedido(db, rotaId, Object.assign({ data, cliente_id: id, crystal, iaia, vazios_crystal: crystal, vazios_iaia: iaia, pagamento }, troca));
    }
    const s = somaVendas(db, viagemDoDia(db, rotaId, data, false).id);
    // a volta bate: as verdes trocadas voltam no caminhão e, na 6, o conferente ainda achou uma baixa na carga
    const achada = k === 0 ? 1 : 0;
    conferirVolta(db, rotaId, { data, cheias_crystal: carga.crystal - s.crystal - trocadas(s, "crystal") - achada, cheias_iaia: carga.iaia - s.iaia,
      verde_crystal: s.troca_verde_crystal, baixa_crystal: achada, vazios_crystal: s.vazios_crystal, vazios_iaia: s.vazios_iaia });
  }

  // mais 41 clientes na Rota 1, cada um com o pedido de hoje — sem sorteio: tudo sai do número do cliente (i),
  // então a demonstração é igual em todo lugar e os testes sabem os totais
  const RAMOS = ["Mercearia", "Bar", "Lanchonete", "Academia", "Escola", "Consultório", "Restaurante", "Pet Shop",
    "Salão", "Oficina", "Padaria", "Açougue", "Farmácia", "Loja"];
  const SOBRENOMES = ["Silva", "Oliveira", "Santos", "Souza", "Pereira", "Costa", "Almeida", "Ribeiro", "Carvalho", "Gomes",
    "Martins", "Araújo", "Rocha", "Barbosa", "Lima", "Teixeira", "Moreira", "Cardoso", "Nunes", "Mendes", "Freitas"];
  const RUAS = ["Rua Sete de Setembro", "Av. Brasil", "Rua XV", "Rua das Palmeiras", "Rua Tiradentes", "Rua Floriano Peixoto"];
  const CRYSTAL_POR_PEDIDO = [2, 3, 4, 5, 6, 8, 10, 12], IAIA_POR_PEDIDO = [2, 3, 4, 6, 8];
  function pedidosDoCentro(db, data) {
    for (let i = 0; i < 41; i++) {
      const crystal = i % 3 === 2 ? 0 : CRYSTAL_POR_PEDIDO[(i * 5) % 8];
      const iaia = i % 3 === 0 ? 0 : IAIA_POR_PEDIDO[(i * 3) % 5];
      const fica = i % 7 === 0 ? 1 : 0; // de vez em quando o cliente fica com um garrafão a mais
      db.run("INSERT INTO clientes (rota_id, nome, endereco, comodato_inicial_crystal, comodato_inicial_iaia) VALUES (1, ?, ?, ?, ?)",
        [`${RAMOS[i % 14]} ${SOBRENOMES[(i * 7) % 21]}`, `${RUAS[i % 6]}, ${10 + i * 17}`, crystal ? crystal + (i % 3) : 0, iaia ? iaia + (i % 2) : 0]);
      const id = db.get("SELECT MAX(id) AS id FROM clientes").id;
      const total = crystal * 1400 + iaia * 1200, jeito = i % 10;
      const pagamento = jeito <= 5 ? { tipo: "total", forma: "dinheiro" } : jeito <= 7 ? { tipo: "total", forma: "pix" }
        : jeito === 8 ? { tipo: "parcial", forma: "dinheiro", valor: Math.floor(total / 200) * 100 } : { tipo: "fiado" };
      lancarPedido(db, 1, { data, cliente_id: id, crystal, iaia,
        vazios_crystal: Math.max(0, crystal - fica), vazios_iaia: crystal ? iaia : Math.max(0, iaia - fica), pagamento });
    }
  }

  // ── regras ─────────────────────────────────────────────────────────────────────────
  class Recusa extends Error { constructor(msg, status) { super(msg); this.status = status || 400; } }

  const milhar = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const inteiro = (v, nome, max) => {
    if (v === undefined || v === null || v === "") return 0;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0) throw new Recusa(`${nome} precisa ser um número inteiro de 0 pra cima.`);
    if (n > max) throw new Recusa(`${nome} passou de ${milhar(max)}: confira o número digitado.`);
    return n;
  };
  const dataValida = (d) => {
    const s = d || hojeLocal();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Recusa("A data precisa estar no formato ano-mês-dia.");
    return s;
  };

  function rotaOuRecusa(db, id) {
    const r = db.get("SELECT * FROM rotas WHERE id = ?", [Number(id)]);
    if (!r) throw new Recusa("Essa rota não existe.", 404);
    return r;
  }

  function viagemDoDia(db, rotaId, data, criar) {
    let v = db.get("SELECT * FROM viagens WHERE rota_id = ? AND data = ?", [rotaId, data]);
    if (!v && criar) {
      const r = rotaOuRecusa(db, rotaId);
      db.run("INSERT INTO viagens (rota_id, data, placa) VALUES (?, ?, ?)", [rotaId, data, r.placa]);
      v = db.get("SELECT * FROM viagens WHERE rota_id = ? AND data = ?", [rotaId, data]);
    }
    return v || null;
  }

  function carregar(db, rotaId, c) {
    rotaOuRecusa(db, rotaId);
    const data = dataValida(c.data);
    const placa = String(c.placa || "").trim().toUpperCase();
    if (!/^[A-Z]{3}-?\d[A-Z0-9]\d{2}$/.test(placa)) throw new Recusa("Placa inválida: use o formato ABC-1234 ou ABC1D23.");
    const crystal = inteiro(c.crystal, "Crystal cheias", MAX_CAMINHAO), iaia = inteiro(c.iaia, "Iaiá cheias", MAX_CAMINHAO);
    if (crystal + iaia === 0) throw new Recusa("Informe quantas águas cheias saíram no caminhão.");
    if (crystal + iaia > MAX_CAMINHAO) throw new Recusa(`A carga somou ${milhar(crystal + iaia)} águas: passa de ${milhar(MAX_CAMINHAO)}, mais do que cabe num caminhão. Confira os números.`);
    const v = viagemDoDia(db, rotaId, data, true);
    if (v.conferida_em) throw new Recusa("Essa rota já foi conferida na volta: a carga da manhã não pode mais mudar.", 409);
    db.run("UPDATE viagens SET placa = ?, saida_crystal = ?, saida_iaia = ?, carga_conferida = 1, carga_quem_id = ? WHERE id = ?", [placa, crystal, iaia, autor(), v.id]);
    return db.get("SELECT * FROM viagens WHERE id = ?", [v.id]);
  }

  function precos(db) {
    const p = {};
    db.all("SELECT id, preco_centavos FROM produtos").forEach((x) => { p[x.id] = x.preco_centavos; });
    return p;
  }

  // o preço de cada marca pra esse cliente: o combinado com ele ou, sem combinado, o da tabela
  function precosDoCliente(db, cliente) {
    const p = precos(db);
    MARCAS.forEach((m) => { const x = cliente[`preco_${m.id}_centavos`]; if (x != null && x !== "") p[m.id] = Number(x); });
    return p;
  }

  function lancarPedido(db, rotaId, c) {
    rotaOuRecusa(db, rotaId);
    const data = dataValida(c.data);
    const cliente = db.get("SELECT * FROM clientes WHERE id = ?", [Number(c.cliente_id)]);
    if (!cliente) throw new Recusa("Escolha o cliente do pedido.");
    if (cliente.ativo === 0) throw new Recusa(`${cliente.nome} está inativo: o dono ou o financeiro reativa em Clientes e preços.`);
    if (cliente.rota_id !== Number(rotaId)) throw new Recusa("Esse cliente é de outra rota.");
    const q = {
      crystal: inteiro(c.crystal, "Crystal cheias", MAX_PEDIDO), iaia: inteiro(c.iaia, "Iaiá cheias", MAX_PEDIDO),
      vazios_crystal: inteiro(c.vazios_crystal, "Vazios Crystal", MAX_PEDIDO), vazios_iaia: inteiro(c.vazios_iaia, "Vazios Iaiá", MAX_PEDIDO),
    };
    // a troca: água baixa ou verde que o cliente devolveu e levou uma boa da carga na hora. Não é venda (não cobra)
    // e não mexe no comodato (saiu um garrafão cheio da marca, voltou um da mesma marca); a avariada volta no caminhão
    TROCAS.forEach((k) => { const [, tipo, marca] = k.split("_");
      q[k] = inteiro(c[k], `Troca ${marca === "iaia" ? "Iaiá" : "Crystal"} ${tipo}`, MAX_PEDIDO); });
    if (TROCAS.concat(["crystal", "iaia", "vazios_crystal", "vazios_iaia"]).every((k) => q[k] === 0))
      throw new Recusa("O pedido está vazio: informe as águas entregues, os vazios recolhidos ou a troca de avariada.");
    const v = viagemDoDia(db, Number(rotaId), data, true);
    caixaAberto(db, v, "pedido");
    if (v.conferida_em) throw new Recusa("Essa rota já foi conferida na volta: não dá mais pra lançar pedido nela hoje.", 409);
    const p = precosDoCliente(db, cliente);
    const total = q.crystal * p.crystal + q.iaia * p.iaia;
    const pg = c.pagamento || {};
    let forma = pg.forma || "dinheiro", recebido = 0, situacao;
    if (total === 0) { situacao = "pago"; forma = "sem_cobranca"; }
    else if (pg.tipo === "fiado") { situacao = "pendente"; forma = "fiado"; }
    else {
      if (!FORMAS.includes(forma)) throw new Recusa("Forma de pagamento inválida: escolha dinheiro ou pix.");
      if (pg.tipo === "parcial") {
        recebido = Number(pg.valor);
        if (!Number.isInteger(recebido) || recebido <= 0) throw new Recusa("Informe quanto o cliente pagou agora.");
        if (recebido >= total) throw new Recusa("O valor pago cobre o pedido todo: marque como pago.");
        situacao = "parcial";
      } else if (pg.tipo === "total") {
        recebido = total;
        situacao = forma === "pix" ? "a_confirmar" : "pago";
      } else throw new Recusa("Diga como o cliente pagou: tudo, uma parte ou fiado.");
    }
    const criado = new Date().toISOString();
    db.run(`INSERT INTO pedidos (viagem_id, cliente_id, crystal, iaia, vazios_crystal, vazios_iaia, ${TROCAS.join(", ")},
              total_centavos, recebido_centavos, forma, situacao, criado_em, quem_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [v.id, cliente.id, q.crystal, q.iaia, q.vazios_crystal, q.vazios_iaia, ...TROCAS.map((k) => q[k]), total, recebido, forma, situacao, criado, autor()]);
    const id = db.get("SELECT MAX(id) AS id FROM pedidos").id;
    return { pedido: pedidoPorId(db, id), cliente: contaDoCliente(db, cliente.id) };
  }

  // o pedido lançado errado (o motorista com pressa erra o número): cancelado antes da conferência da volta, ele some
  // do dia e da conta do cliente — os garrafões voltam pro saldo de antes. Corrigir é cancelar e lançar de novo, certo.
  // Depois da conferência (ou com o caixa fechado, ou com dinheiro recebido depois) o dia já foi contado: não muda.
  function cancelarPedido(db, id) {
    const p = pedidoPorId(db, Number(id));
    if (!p) throw new Recusa("Esse pedido não existe (talvez já tenha sido cancelado).", 404);
    const v = db.get("SELECT * FROM viagens WHERE id = ?", [p.viagem_id]);
    if (fechamentoDa(db, v.id)) throw new Recusa("O caixa dessa rota já foi fechado pelo financeiro: o pedido não pode mais ser cancelado.", 409);
    if (v.conferida_em) throw new Recusa("A volta dessa rota já foi conferida: o pedido não pode mais ser cancelado. Fale com o dono.", 409);
    if (db.get("SELECT COUNT(*) AS n FROM recebimentos WHERE pedido_id = ?", [p.id]).n)
      throw new Recusa("Esse pedido já teve pagamento recebido depois, no escritório: não dá pra cancelar. Fale com o financeiro.", 409);
    db.run("DELETE FROM pedidos WHERE id = ?", [p.id]);
    return { cancelado: p, cliente: contaDoCliente(db, p.cliente_id) };
  }

  // rota com o caixa fechado não aceita mais lançamento: o que o financeiro conferiu não muda depois
  function caixaAberto(db, v, oQue) {
    if (fechamentoDa(db, v.id)) throw new Recusa(`O caixa dessa rota já foi fechado pelo financeiro: não dá mais pra lançar ${oQue} nela hoje.`, 409);
  }
  function fechamentoDa(db, viagemId) { return db.get("SELECT * FROM fechamentos WHERE viagem_id = ?", [viagemId]) || null; }

  function pedidoPorId(db, id) {
    return db.get(`SELECT p.*, c.nome AS cliente FROM pedidos p JOIN clientes c ON c.id = p.cliente_id WHERE p.id = ?`, [id]);
  }

  // a conta corrente de garrafões: o que já estava com o cliente + o que entrou cheio − o vazio que voltou
  function contaDoCliente(db, id) {
    const c = db.get("SELECT c.*, COALESCE(r.nome, 'Sem rota') AS rota FROM clientes c LEFT JOIN rotas r ON r.id = c.rota_id WHERE c.id = ?", [Number(id)]);
    if (!c) throw new Recusa("Esse cliente não existe.", 404);
    // recebido_centavos é o que entrou na porta; o que o dono ou o financeiro receberam depois mora em recebimentos
    const mov = db.all(`SELECT p.id, v.data, p.crystal, p.iaia, p.vazios_crystal, p.vazios_iaia, p.total_centavos, p.situacao, p.forma,
      p.recebido_centavos + (SELECT COALESCE(SUM(r.valor_centavos),0) FROM recebimentos r WHERE r.pedido_id = p.id AND r.forma IN ('dinheiro','pix','pix_nao_caiu')) AS recebido_centavos
      FROM pedidos p JOIN viagens v ON v.id = p.viagem_id WHERE p.cliente_id = ? ORDER BY v.data, p.id`, [c.id]);
    const saldo = { crystal: c.comodato_inicial_crystal, iaia: c.comodato_inicial_iaia };
    const extrato = [{ data: null, descricao: "Saldo anterior ao sistema", crystal: saldo.crystal, iaia: saldo.iaia, saldo_crystal: saldo.crystal, saldo_iaia: saldo.iaia }];
    let devendo = 0;
    mov.forEach((m) => {
      saldo.crystal += m.crystal - m.vazios_crystal;
      saldo.iaia += m.iaia - m.vazios_iaia;
      devendo += m.total_centavos - m.recebido_centavos;
      extrato.push({ data: m.data, pedido_id: m.id, descricao: "Pedido", crystal: m.crystal - m.vazios_crystal, iaia: m.iaia - m.vazios_iaia,
        entregue_crystal: m.crystal, entregue_iaia: m.iaia, vazios_crystal: m.vazios_crystal, vazios_iaia: m.vazios_iaia,
        saldo_crystal: saldo.crystal, saldo_iaia: saldo.iaia, situacao: m.situacao });
    });
    return { id: c.id, nome: c.nome, endereco: c.endereco, telefone: c.telefone, rota_id: c.rota_id, rota: c.rota, comodato: saldo, devendo_centavos: devendo, extrato,
      precos: precosDoCliente(db, c), preco_combinado: { crystal: c.preco_crystal_centavos, iaia: c.preco_iaia_centavos } };
  }

  // o nome de quem lançou (as regras das pessoas e do PIN moram em public/shared/acesso.js)
  const QUEM_NOME = (col) => `(SELECT nome FROM pessoas WHERE id = ${col})`;
  function nomeDe(db, id) {
    if (id == null) return null;
    const p = db.get("SELECT nome FROM pessoas WHERE id = ?", [id]);
    return p ? p.nome : null;
  }

  function somaVendas(db, viagemId) {
    return db.get(`SELECT COALESCE(SUM(crystal),0) AS crystal, COALESCE(SUM(iaia),0) AS iaia,
      COALESCE(SUM(vazios_crystal),0) AS vazios_crystal, COALESCE(SUM(vazios_iaia),0) AS vazios_iaia,
      ${TROCAS.map((k) => `COALESCE(SUM(${k}),0) AS ${k}`).join(", ")},
      COALESCE(SUM(total_centavos),0) AS total_centavos,
      COALESCE(SUM(CASE WHEN forma = 'dinheiro' THEN recebido_centavos ELSE 0 END),0) AS dinheiro_centavos,
      COALESCE(SUM(CASE WHEN forma = 'pix' THEN recebido_centavos ELSE 0 END),0) AS pix_centavos,
      COALESCE(SUM(total_centavos - recebido_centavos),0) AS a_receber_centavos,
      COUNT(*) AS pedidos FROM pedidos WHERE viagem_id = ?`, [viagemId]);
  }

  // o confronto do conferente: o que devia voltar (carga − vendido; vazios lançados) contra o que está no caminhão.
  // Avariada (baixa ou verde) tem duas origens: a trocada no cliente (lançada no pedido: a boa saiu da carga e a
  // avariada voltou no lugar) e a achada na própria carga (o conferente conta; é o que passa das trocadas).
  // Cheia no total continua saída − vendida; boas esperadas = saída − vendidas − trocadas (− as achadas na carga).
  const trocadas = (s, k) => s["troca_baixa_" + k] + s["troca_verde_" + k];
  function confronto(v, s) {
    if (v.conferida_em == null) return null;
    const linhas = MARCAS.map((m) => {
      const k = m.id;
      const esperado_cheias = v["saida_" + k] - s[k];
      const avariadas = v["volta_baixa_" + k] + v["volta_verde_" + k];
      const contado_cheias = v["volta_cheias_" + k] + avariadas;
      const t = trocadas(s, k);
      return {
        marca: k, nome: m.nome,
        saiu: v["saida_" + k], vendido: s[k],
        esperado_cheias, contado_cheias, boas: v["volta_cheias_" + k],
        baixa: v["volta_baixa_" + k], verde: v["volta_verde_" + k],
        diferenca_cheias: contado_cheias - esperado_cheias,
        trocadas: t, trocadas_baixa: s["troca_baixa_" + k], trocadas_verde: s["troca_verde_" + k],
        esperado_boas: esperado_cheias - t, avariadas,
        achadas_na_carga: Math.max(0, avariadas - t),
        // as trocadas nos clientes têm de voltar no caminhão: menos avariadas que trocas é avariada sumida
        diferenca_avariadas: Math.min(0, avariadas - t),
        esperado_vazios: s["vazios_" + k], contado_vazios: v["volta_vazios_" + k],
        diferenca_vazios: v["volta_vazios_" + k] - s["vazios_" + k],
      };
    });
    return { linhas, bate: linhas.every((l) => l.diferenca_cheias === 0 && l.diferenca_vazios === 0 && l.diferenca_avariadas === 0) };
  }

  function conferirVolta(db, rotaId, c) {
    rotaOuRecusa(db, rotaId);
    const data = dataValida(c.data);
    const v = viagemDoDia(db, Number(rotaId), data, false);
    if (!v || !v.carga_conferida) throw new Recusa("Lance primeiro a carga da manhã dessa rota.", 409);
    if (v.conferida_em) throw new Recusa("Essa rota já foi conferida na volta.", 409);
    const n = {};
    ["cheias", "baixa", "verde", "vazios"].forEach((t) => MARCAS.forEach((m) => {
      const rot = { cheias: "Cheias boas", baixa: "Avariadas (baixa)", verde: "Avariadas (verde)", vazios: "Vazios" }[t];
      n[`volta_${t}_${m.id}`] = inteiro(c[`${t}_${m.id}`], `${rot} ${m.nome}`, MAX_CAMINHAO);
    }));
    const naVolta = Object.keys(n).reduce((t, k) => t + n[k], 0);
    if (naVolta > MAX_CAMINHAO) throw new Recusa(`A volta somou ${milhar(naVolta)} garrafões entre cheias, avariadas e vazios: passa de ${milhar(MAX_CAMINHAO)}, mais do que cabe num caminhão. Confira os números.`);
    db.run(`UPDATE viagens SET volta_cheias_crystal = ?, volta_cheias_iaia = ?, volta_baixa_crystal = ?, volta_baixa_iaia = ?,
      volta_verde_crystal = ?, volta_verde_iaia = ?, volta_vazios_crystal = ?, volta_vazios_iaia = ?, conferida_em = ?, conferida_quem_id = ? WHERE id = ?`,
      [n.volta_cheias_crystal, n.volta_cheias_iaia, n.volta_baixa_crystal, n.volta_baixa_iaia, n.volta_verde_crystal, n.volta_verde_iaia,
        n.volta_vazios_crystal, n.volta_vazios_iaia, new Date().toISOString(), autor(), v.id]);
    return diaDaRota(db, rotaId, data);
  }

  // o resumo do caixa por cliente, pro fechamento: quanto de cada marca, o valor e como pagou (em palavras)
  const reaisTxt = (c) => "R$ " + (c / 100).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  function comoPagou(p) {
    if (p.forma === "sem_cobranca") return "Sem cobrança";
    if (p.forma === "fiado") return "Fiado";
    const forma = p.forma === "pix" ? "Pix" : "Dinheiro";
    if (p.situacao === "parcial") return `${forma} ${reaisTxt(p.recebido_centavos)} + fiado ${reaisTxt(p.total_centavos - p.recebido_centavos)}`;
    return p.situacao === "a_confirmar" ? "Pix a confirmar" : forma;
  }
  function porCliente(pedidos) {
    const m = new Map();
    pedidos.slice().reverse().forEach((p) => {
      const c = m.get(p.cliente_id) || { cliente_id: p.cliente_id, cliente: p.cliente, crystal: 0, iaia: 0, total_centavos: 0, pagamento: [] };
      c.crystal += p.crystal; c.iaia += p.iaia; c.total_centavos += p.total_centavos;
      const como = comoPagou(p);
      if (!c.pagamento.includes(como)) c.pagamento.push(como);
      m.set(p.cliente_id, c);
    });
    return [...m.values()].map((c) => Object.assign(c, { pagamento: c.pagamento.join(" e ") }));
  }

  function diaDaRota(db, rotaId, dataPedida) {
    const rota = rotaOuRecusa(db, rotaId);
    const data = dataValida(dataPedida);
    const v = viagemDoDia(db, rota.id, data, false);
    const tabela = precos(db);
    const clientes = db.all("SELECT id, nome, endereco, preco_crystal_centavos, preco_iaia_centavos FROM clientes WHERE rota_id = ? AND COALESCE(ativo, 1) = 1 ORDER BY nome", [rota.id])
      .map((c) => ({ id: c.id, nome: c.nome, endereco: c.endereco,
        precos: { crystal: c.preco_crystal_centavos != null ? c.preco_crystal_centavos : tabela.crystal, iaia: c.preco_iaia_centavos != null ? c.preco_iaia_centavos : tabela.iaia } }));
    if (!v) return { rota, data, viagem: null, pedidos: [], vales: [], clientes, resumo: null, por_cliente: [], confronto: null, fechamento: null };
    const pedidos = db.all(`SELECT p.*, c.nome AS cliente, ${QUEM_NOME("p.quem_id")} AS quem FROM pedidos p JOIN clientes c ON c.id = p.cliente_id
      WHERE p.viagem_id = ? ORDER BY p.id DESC`, [v.id]);
    const s = somaVendas(db, v.id);
    const vales = db.all(`SELECT vl.*, ${QUEM_NOME("vl.quem_id")} AS quem FROM vales vl WHERE viagem_id = ? ORDER BY id DESC`, [v.id]);
    const valesCentavos = vales.reduce((t, x) => t + x.valor_centavos, 0);
    const resumo = Object.assign({}, s, {
      // no caminhão: as boas que sobraram (a boa que saiu numa troca não está mais na carga)
      na_carga_crystal: v.saida_crystal - s.crystal - trocadas(s, "crystal"), na_carga_iaia: v.saida_iaia - s.iaia - trocadas(s, "iaia"),
      trocadas_crystal: trocadas(s, "crystal"), trocadas_iaia: trocadas(s, "iaia"),
      vales_centavos: valesCentavos, dinheiro_a_entregar_centavos: s.dinheiro_centavos - valesCentavos,
    });
    const f = fechamentoDa(db, v.id);
    const viagem = Object.assign({}, v, { carga_quem: nomeDe(db, v.carga_quem_id), conferida_quem: nomeDe(db, v.conferida_quem_id) });
    return { rota, data, viagem, pedidos, vales, clientes, resumo, por_cliente: porCliente(pedidos), confronto: confronto(v, s),
      fechamento: f && Object.assign({}, f, { quem: nomeDe(db, f.quem_id) }) };
  }

  function listarRotas(db, dataPedida) {
    const data = dataValida(dataPedida);
    return db.all("SELECT * FROM rotas ORDER BY id").map((r) => {
      const v = viagemDoDia(db, r.id, data, false);
      const s = v ? somaVendas(db, v.id) : null;
      const f = v ? fechamentoDa(db, v.id) : null;
      const etapa = f ? "fechada" : !v || !v.carga_conferida ? "sem_carga" : v.conferida_em ? "conferida" : "na_rua";
      const vales = v ? db.get("SELECT COALESCE(SUM(valor_centavos),0) AS t FROM vales WHERE viagem_id = ?", [v.id]).t : 0;
      return Object.assign({}, r, { data, etapa, pedidos: s ? s.pedidos : 0, vendido_centavos: s ? s.total_centavos : 0,
        a_entregar_centavos: s ? s.dinheiro_centavos - vales : -vales, diferenca_centavos: f ? f.diferenca_centavos : null });
    });
  }

  // o preço da tabela de cada marca (o do cliente sem preço combinado): só o dono muda. Vale pros pedidos seguintes —
  // o pedido já lançado guardou o total dele e não muda.
  const MAX_PRECO = 10000; // R$ 100,00 por garrafão: acima disso é engano de digitação
  function mudarPreco(db, id, c) {
    const p = db.get("SELECT * FROM produtos WHERE id = ?", [String(id)]);
    if (!p) throw new Recusa("Esse produto não existe.", 404);
    const preco = Number(c.preco_centavos);
    if (!Number.isInteger(preco) || preco <= 0) throw new Recusa(`Informe o preço do ${p.nome} em reais, maior que zero.`);
    if (preco > MAX_PRECO) throw new Recusa(`O preço do ${p.nome} passou de R$ 100,00 por garrafão: confira o número digitado.`);
    db.run("UPDATE produtos SET preco_centavos = ? WHERE id = ?", [preco, p.id]);
    return { produto: db.get("SELECT * FROM produtos WHERE id = ?", [p.id]) };
  }

  // ── a API ──────────────────────────────────────────────────────────────────────────
  // um módulo de fora (public/shared/caixa.js, cobranca.js, despesas.js…) acrescenta as tabelas, as rotas e o que semeia: o mesmo nos dois lados
  const EXTENSOES = [];
  const ROTAS_API = [
    ["GET", /^\/api\/produtos$/, (db) => ({ marcas: MARCAS, produtos: db.all("SELECT * FROM produtos ORDER BY id") })],
    ...MARCAS.map((x) => ["POST", new RegExp(`^\\/api\\/produtos\\/${x.id}$`), (db, m, q, c) => mudarPreco(db, x.id, c)]),
    ["GET", /^\/api\/rotas$/, (db, m, q) => ({ rotas: listarRotas(db, q.data) })],
    ["GET", /^\/api\/rotas\/(\d+)\/dia$/, (db, m, q) => diaDaRota(db, m[1], q.data)],
    ["POST", /^\/api\/rotas\/(\d+)\/carga$/, (db, m, q, c) => ({ viagem: carregar(db, Number(m[1]), c) })],
    ["POST", /^\/api\/rotas\/(\d+)\/pedidos$/, (db, m, q, c) => lancarPedido(db, Number(m[1]), c), 201],
    ["POST", /^\/api\/rotas\/(\d+)\/conferencia$/, (db, m, q, c) => conferirVolta(db, Number(m[1]), c)],
    ["POST", /^\/api\/pedidos\/(\d+)\/cancelar$/, (db, m) => cancelarPedido(db, m[1])],
    ["GET", /^\/api\/clientes\/(\d+)$/, (db, m) => contaDoCliente(db, m[1])],
  ];

  // sessao: { pessoa_id } de quem entrou (o servidor acha pelo token; a demonstração e a planilha guardam no
  // aparelho). O acesso (public/shared/acesso.js) lê a pessoa de novo e diz se ela pode; sem o módulo, tudo é aberto.
  function atender(db, metodo, url, corpo, sessao) {
    const [caminho, busca] = String(url).split("?");
    const q = {};
    new URLSearchParams(busca || "").forEach((v, k) => { q[k] = v; });
    const acesso = EXTENSOES.find((x) => x.acesso);
    for (const [met, padrao, fazer, status] of ROTAS_API) {
      const m = caminho.match(padrao);
      if (!m || met !== metodo) continue;
      try {
        const quem = acesso ? acesso.acesso.resolver(db, sessao) : null;
        const recusa = acesso && acesso.acesso.autorizar(db, quem, metodo, caminho, m, corpo || {});
        if (recusa) return recusa;
        quemAgora = quem;
        return { status: status || 200, corpo: fazer(db, m, q, corpo || {}, quem) };
      } catch (e) {
        if (e instanceof Recusa) return { status: e.status, corpo: { erro: e.message } };
        return { status: 500, corpo: { erro: "Algo deu errado do nosso lado. Tente de novo em instantes." } };
      } finally { quemAgora = null; }
    }
    return { status: 404, corpo: { erro: "Esse endereço não existe na F.S. Distribuidora." } };
  }

  function estender(x) {
    EXTENSOES.push(x);
    (x.rotas || []).forEach((r) => { ROTAS_API.push(r); Dominio.rotasDaApi.push(r[0] + " " + r[1].source); });
  }
  const Dominio = { MARCAS, MAX_CAMINHAO, MAX_PEDIDO, ESQUEMA, preparar, semear, atender, hojeLocal, estender,
    rotasDaApi: ROTAS_API.map((r) => r[0] + " " + r[1].source),
    // as peças que os módulos usam: as mesmas regras, sem copiar
    interno: { Recusa, autor, precos, precosDoCliente, inteiro, MAX_COMODATO, QUEM_NOME, nomeDe, dataValida, rotaOuRecusa, viagemDoDia, lancarPedido, pedidoPorId, contaDoCliente, diaDaRota, caixaAberto, fechamentoDa } };
  if (typeof module !== "undefined" && module.exports) module.exports = Dominio; else raiz.Dominio = Dominio;
})(typeof self !== "undefined" ? self : this);
