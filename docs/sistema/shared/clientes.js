// O cadastro dos clientes (o motorista cadastra o novo da rota dele, com o preço; o dono e o financeiro, todos): a lista (com busca e "sem rota" — os clientes que vieram das
// planilhas antigas ainda não têm rota), a rota de cada um e o preço combinado de cada marca. Módulo do domínio
// (public/shared/dominio.js): roda igual no servidor, na demonstração e no modo planilha.
(function (raiz) {
  "use strict";
  const Dominio = typeof module !== "undefined" && module.exports ? require("./dominio.js") : raiz.Dominio;
  const { Recusa, autor, rotaOuRecusa, contaDoCliente, precos, MAX_COMODATO, inteiro } = Dominio.interno;
  const MAX_PRECO = 100000; // R$ 1.000,00 por garrafão: acima disso é engano de digitação

  const semAcento = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  function listar(db, q) {
    const tabela = precos(db);
    let lista = db.all(`SELECT c.id, c.nome, c.endereco, c.telefone, c.rota_id, r.nome AS rota, c.preco_crystal_centavos, c.preco_iaia_centavos,
        COALESCE(c.ativo, 1) AS ativo,
        (SELECT MAX(v.data) FROM pedidos p JOIN viagens v ON v.id = p.viagem_id WHERE p.cliente_id = c.id) AS ultimo_pedido
      FROM clientes c LEFT JOIN rotas r ON r.id = c.rota_id ORDER BY c.nome`);
    // o inativo só aparece no filtro "Inativos": a lista do dia a dia é de quem compra
    const inativos = lista.filter((c) => !c.ativo).length;
    if (q.rota === "inativos") lista = lista.filter((c) => !c.ativo);
    else lista = lista.filter((c) => c.ativo);
    const total = lista.length, semRota = lista.filter((c) => c.rota_id == null).length;
    if (q.rota === "sem") lista = lista.filter((c) => c.rota_id == null);
    else if (q.rota && q.rota !== "inativos") { const r = rotaOuRecusa(db, q.rota); lista = lista.filter((c) => c.rota_id === r.id); }
    if (q.busca) { const b = semAcento(q.busca); lista = lista.filter((c) => semAcento(c.nome).includes(b) || semAcento(c.endereco).includes(b)); }
    return {
      total, sem_rota: semRota, inativos, tabela,
      clientes: lista.map((c) => Object.assign(c, { precos: {
        crystal: c.preco_crystal_centavos != null ? c.preco_crystal_centavos : tabela.crystal, iaia: c.preco_iaia_centavos != null ? c.preco_iaia_centavos : tabela.iaia } })),
    };
  }

  // preço em centavos; vazio volta pro preço da tabela
  function preco(v, nome) {
    if (v === undefined) return undefined;
    if (v === null || v === "") return null;
    const n = Number(v);
    if (!Number.isInteger(n) || n <= 0) throw new Recusa(`O preço ${nome} precisa ser um valor em reais maior que zero (ou vazio pra usar o da tabela).`);
    if (n > MAX_PRECO) throw new Recusa(`O preço ${nome} passou de R$ 1.000,00: confira o valor digitado.`);
    return n;
  }

  const nomeValido = (n) => {
    const nome = String(n || "").trim();
    if (nome.length < 2) throw new Recusa("Escreva o nome do cliente (pelo menos 2 letras).");
    if (nome.length > 80) throw new Recusa("O nome do cliente passou de 80 letras: abrevie.");
    return nome;
  };

  // o cliente novo: o motorista cadastra na rota dele, já com o preço combinado (vazio: o da tabela); o dono e o
  // financeiro cadastram em qualquer rota (ou sem rota, pra pôr depois)
  function novo(db, c) {
    const nome = nomeValido(c.nome);
    const rotaId = c.rota_id === undefined || c.rota_id === null || c.rota_id === "" || c.rota_id === "sem" ? null : rotaOuRecusa(db, c.rota_id).id;
    const pc = preco(c.preco_crystal, "da Crystal"), pi = preco(c.preco_iaia, "da Iaiá");
    db.run(`INSERT INTO clientes (nome, rota_id, endereco, telefone, comodato_inicial_crystal, comodato_inicial_iaia, preco_crystal_centavos, preco_iaia_centavos, quem_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [nome, rotaId, String(c.endereco || "").trim().slice(0, 160), String(c.telefone || "").trim().slice(0, 30),
        inteiro(c.comodato_crystal, "Garrafões Crystal com o cliente", MAX_COMODATO), inteiro(c.comodato_iaia, "Garrafões Iaiá com o cliente", MAX_COMODATO),
        pc == null ? null : pc, pi == null ? null : pi, autor()]);
    return contaDoCliente(db, db.get("SELECT MAX(id) AS id FROM clientes").id);
  }

  function mudar(db, id, c) {
    const atual = db.get("SELECT * FROM clientes WHERE id = ?", [Number(id)]);
    if (!atual) throw new Recusa("Esse cliente não existe.", 404);
    const nome = c.nome != null ? nomeValido(c.nome) : atual.nome;
    let rotaId = atual.rota_id;
    if (c.rota_id !== undefined) rotaId = c.rota_id === null || c.rota_id === "" || c.rota_id === "sem" ? null : rotaOuRecusa(db, c.rota_id).id;
    const pc = preco(c.preco_crystal, "da Crystal"), pi = preco(c.preco_iaia, "da Iaiá");
    const ativo = c.ativo === undefined ? (atual.ativo === 0 ? 0 : 1) : (c.ativo === true || c.ativo === 1 || c.ativo === "1") ? 1 : 0;
    db.run(`UPDATE clientes SET nome = ?, endereco = ?, telefone = ?, rota_id = ?, preco_crystal_centavos = ?, preco_iaia_centavos = ?,
      comodato_inicial_crystal = ?, comodato_inicial_iaia = ?, ativo = ? WHERE id = ?`, [nome,
      c.endereco != null ? String(c.endereco).trim().slice(0, 160) : atual.endereco,
      c.telefone != null ? String(c.telefone).trim().slice(0, 30) : atual.telefone, rotaId,
      pc === undefined ? atual.preco_crystal_centavos : pc, pi === undefined ? atual.preco_iaia_centavos : pi,
      c.comodato_crystal != null ? inteiro(c.comodato_crystal, "Garrafões Crystal com o cliente", MAX_COMODATO) : atual.comodato_inicial_crystal,
      c.comodato_iaia != null ? inteiro(c.comodato_iaia, "Garrafões Iaiá com o cliente", MAX_COMODATO) : atual.comodato_inicial_iaia, ativo, atual.id]);
    return contaDoCliente(db, atual.id);
  }

  Dominio.estender({
    rotas: [
      ["GET", /^\/api\/clientes$/, (db, m, q) => listar(db, q)],
      ["POST", /^\/api\/clientes\/(\d+)$/, (db, m, q, c) => mudar(db, m[1], c)],
      ["POST", /^\/api\/clientes$/, (db, m, q, c) => novo(db, c), 201],
    ],
  });
  if (typeof module !== "undefined" && module.exports) module.exports = Dominio;
})(typeof self !== "undefined" ? self : this);
