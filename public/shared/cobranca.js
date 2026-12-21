// A cobrança: fiado, pago em parte e pix a confirmar de todas as rotas, o recebimento depois (no escritório, pelo dono
// ou pelo financeiro) e a confirmação do pix. Módulo do domínio (public/shared/dominio.js): roda igual no servidor e
// na demonstração do navegador, sem build.
//
// O caixa da rota não muda: o recebimento depois é dinheiro que chega ao escritório num outro dia, não o que o
// motorista trouxe. Ele vai pra tabela recebimentos (com a data em que chegou e quem recebeu); o pedido guarda o que
// entrou na porta (recebido_centavos), e o dia da rota e o fechamento continuam somando só isso.
(function (raiz) {
  "use strict";
  const Dominio = typeof module !== "undefined" && module.exports ? require("./dominio.js") : raiz.Dominio;
  const { Recusa, autor, dataValida, rotaOuRecusa, lancarPedido, pedidoPorId, contaDoCliente } = Dominio.interno;

  const FORMAS = ["dinheiro", "pix"];
  const QUEM = ["dono", "financeiro"];
  const TIPOS = { fiado: "pendente", parcial: "parcial", pix: "a_confirmar" };
  const reais = (c) => "R$ " + (c / 100).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const diasEntre = (de, ate) => Math.round((Date.parse(ate) - Date.parse(de)) / 86400000);

  // o que o cliente ainda deve num pedido: o total − o que pagou na porta − o que pagou depois
  const SALDO = `p.total_centavos - p.recebido_centavos - (SELECT COALESCE(SUM(r.valor_centavos),0) FROM recebimentos r
    WHERE r.pedido_id = p.id AND r.forma IN ('dinheiro','pix','pix_nao_caiu'))`;

  function pendencias(db, q) {
    const hoje = dataValida(q.hoje);
    const filtro = [], params = [];
    if (q.rota) { rotaOuRecusa(db, q.rota); filtro.push("v.rota_id = ?"); params.push(Number(q.rota)); }
    if (q.tipo) {
      if (!TIPOS[q.tipo]) throw new Recusa("Escolha o tipo da pendência: fiado, pago em parte ou pix a confirmar.");
      filtro.push("p.situacao = ?"); params.push(TIPOS[q.tipo]);
    }
    const lista = db.all(`SELECT p.id AS pedido_id, p.cliente_id, c.nome AS cliente, v.rota_id, r.nome AS rota, v.data, p.situacao,
        p.forma, p.total_centavos, p.recebido_centavos, ${SALDO} AS saldo_centavos
      FROM pedidos p JOIN viagens v ON v.id = p.viagem_id JOIN clientes c ON c.id = p.cliente_id JOIN rotas r ON r.id = v.rota_id
      WHERE p.situacao IN ('pendente','parcial','a_confirmar') ${filtro.map((f) => "AND " + f).join(" ")}
      ORDER BY v.data, p.id`, params);
    lista.forEach((l) => { l.dias = Math.max(0, diasEntre(l.data, hoje)); });
    const soma = (sit, campo) => lista.filter((l) => !sit || l.situacao === sit).reduce((t, l) => t + l[campo], 0);
    return {
      hoje, pendencias: lista,
      a_receber_centavos: soma(null, "saldo_centavos"), a_confirmar_centavos: soma("a_confirmar", "recebido_centavos"),
      quantos: { fiado: lista.filter((l) => l.situacao === "pendente").length, parcial: lista.filter((l) => l.situacao === "parcial").length,
        pix: lista.filter((l) => l.situacao === "a_confirmar").length },
      clientes: new Set(lista.map((l) => l.cliente_id)).size,
    };
  }

  function pedidoOuRecusa(db, id) {
    const p = db.get(`SELECT p.*, ${SALDO} AS saldo_centavos FROM pedidos p WHERE p.id = ?`, [Number(id)]);
    if (!p) throw new Recusa("Esse pedido não existe.", 404);
    return p;
  }
  function quemValido(q) {
    const quem = q || "dono";
    if (!QUEM.includes(quem)) throw new Recusa("Diga quem recebeu: o dono ou o financeiro.");
    return quem;
  }

  // o cliente pagou depois (tudo ou uma parte, em dinheiro ou pix): baixa o saldo dele; quitado, o pedido vira pago
  function receber(db, id, c, quem) {
    const p = pedidoOuRecusa(db, id);
    if (p.situacao === "a_confirmar") throw new Recusa("Esse pedido foi pago no pix e só falta confirmar: toque em \"Confirmar pix\".", 409);
    if (p.saldo_centavos <= 0) throw new Recusa("Esse pedido já está pago: não há nada a receber.", 409);
    const valor = Number(c.valor);
    if (!Number.isInteger(valor) || valor <= 0) throw new Recusa("Informe quanto o cliente pagou, em reais, maior que zero.");
    if (valor > p.saldo_centavos) throw new Recusa(`O valor passou do que o cliente deve nesse pedido (${reais(p.saldo_centavos)}): confira.`);
    const forma = c.forma || "dinheiro";
    if (!FORMAS.includes(forma)) throw new Recusa("Forma de pagamento inválida: escolha dinheiro ou pix.");
    const observacao = String(c.observacao || "").trim();
    if (observacao.length > 140) throw new Recusa("A observação passou de 140 letras: abrevie.");
    const data = dataValida(c.data);
    db.run("INSERT INTO recebimentos (pedido_id, valor_centavos, forma, quem, observacao, data, criado_em, quem_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [p.id, valor, forma, quemValido(c.quem != null ? c.quem : quem && quem.papel), observacao, data, new Date().toISOString(), autor()]);
    const saldo = p.saldo_centavos - valor;
    db.run("UPDATE pedidos SET situacao = ? WHERE id = ?", [saldo === 0 ? "pago" : "parcial", p.id]);
    return { pedido: pedidoPorId(db, p.id), saldo_centavos: saldo, cliente: contaDoCliente(db, p.cliente_id) };
  }

  // o pix caiu na conta: o pedido sai das pendências (o valor já estava no pix do dia da rota)
  function confirmarPix(db, id, c, quem) {
    const p = pedidoOuRecusa(db, id);
    if (p.situacao !== "a_confirmar") throw new Recusa("Esse pedido não tem pix esperando confirmação.", 409);
    db.run("INSERT INTO recebimentos (pedido_id, valor_centavos, forma, quem, observacao, data, criado_em, quem_id) VALUES (?, ?, 'pix_confirmado', ?, '', ?, ?, ?)",
      [p.id, p.recebido_centavos, quemValido(c.quem != null ? c.quem : quem && quem.papel), dataValida(c.data), new Date().toISOString(), autor()]);
    db.run("UPDATE pedidos SET situacao = 'pago' WHERE id = ?", [p.id]);
    return { pedido: pedidoPorId(db, p.id) };
  }

  // o pix não caiu na conta (o cliente mostrou um comprovante que não vale, ou desistiu): o pedido volta a ser dívida
  // do cliente, pelo valor que estava no pix, e reaparece no Quem cobrar como fiado. O caixa da rota não muda (o pix
  // nunca entrou no dinheiro a entregar, e o fechamento já feito fica como está): fica só a anotação em recebimentos,
  // com o valor negativo, pra conta do cliente e a cobrança somarem certo.
  function pixNaoCaiu(db, id, c, quem) {
    const p = pedidoOuRecusa(db, id);
    if (p.situacao !== "a_confirmar") throw new Recusa("Esse pedido não tem pix esperando confirmação.", 409);
    db.run("INSERT INTO recebimentos (pedido_id, valor_centavos, forma, quem, observacao, data, criado_em, quem_id) VALUES (?, ?, 'pix_nao_caiu', ?, ?, ?, ?, ?)",
      [p.id, -p.recebido_centavos, quemValido(c.quem != null ? c.quem : quem && quem.papel), "O pix não caiu na conta: volta a ser cobrado",
        dataValida(c.data), new Date().toISOString(), autor()]);
    db.run("UPDATE pedidos SET situacao = 'pendente' WHERE id = ?", [p.id]);
    const depois = pedidoOuRecusa(db, p.id);
    return { pedido: pedidoPorId(db, p.id), saldo_centavos: depois.saldo_centavos, cliente: contaDoCliente(db, p.cliente_id) };
  }

  // a demonstração: pendências de dias atrás em outras rotas, pro dono ver "desde quando" e cobrar
  function semear(db, data) {
    const antes = (n) => new Date(Date.parse(data) - n * 86400000).toISOString().slice(0, 10);
    const id = (nome) => db.get("SELECT id FROM clientes WHERE nome = ?", [nome]).id;
    const p = (rota, d, nome, crystal, iaia, pagamento) => lancarPedido(db, rota, { data: antes(d), cliente_id: id(nome), crystal, iaia,
      vazios_crystal: crystal, vazios_iaia: iaia, pagamento }).pedido;
    p(4, 9, "Salão Bela Flor", 2, 1, { tipo: "fiado" });
    p(4, 9, "Clínica Sorriso", 0, 4, { tipo: "total", forma: "pix" });
    const bar = p(2, 3, "Bar do Tião", 6, 2, { tipo: "fiado" });
    receber(db, bar.id, { valor: 5000, forma: "dinheiro", quem: "dono", data: antes(1), observacao: "Pagou parte no balcão" });
    p(2, 3, "Igreja Nova Vida", 0, 8, { tipo: "parcial", forma: "pix", valor: 4000 });
    p(5, 1, "Sítio Boa Esperança", 10, 0, { tipo: "fiado" });
  }

  Dominio.estender({
    semear,
    rotas: [
      ["GET", /^\/api\/pendencias$/, (db, m, q) => pendencias(db, q)],
      ["POST", /^\/api\/pedidos\/(\d+)\/recebimento$/, (db, m, q, c, quem) => receber(db, m[1], c, quem)],
      ["POST", /^\/api\/pedidos\/(\d+)\/confirmar-pix$/, (db, m, q, c, quem) => confirmarPix(db, m[1], c, quem)],
      ["POST", /^\/api\/pedidos\/(\d+)\/pix-nao-caiu$/, (db, m, q, c, quem) => pixNaoCaiu(db, m[1], c, quem)],
    ],
  });
  if (typeof module !== "undefined" && module.exports) module.exports = Dominio;
})(typeof self !== "undefined" ? self : this);
