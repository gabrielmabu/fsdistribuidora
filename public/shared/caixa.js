// O caixa da rota: os vales do motorista (combustível, diária, almoço, reparo, com a foto do comprovante) e o
// fechamento do caixa pelo financeiro. Módulo do domínio (public/shared/dominio.js): roda igual no servidor e na
// demonstração do navegador, sem build.
//
// O dia da rota (diaDaRota) continua somando os vales e mostrando o fechamento: aqui moram só os lançamentos e as
// regras de cada um. Rota com o caixa fechado não aceita mais pedido nem vale (caixaAberto, no domínio).
(function (raiz) {
  "use strict";
  const Dominio = typeof module !== "undefined" && module.exports ? require("./dominio.js") : raiz.Dominio;
  const { Recusa, autor, dataValida, rotaOuRecusa, viagemDoDia, diaDaRota, caixaAberto, fechamentoDa } = Dominio.interno;

  // o vale do motorista: gasto da rota pago com o dinheiro recebido, abatido do que ele entrega no caixa
  const TIPOS_VALE = [
    { id: "combustivel", nome: "Combustível" }, { id: "diaria", nome: "Diária" },
    { id: "almoco", nome: "Almoço" }, { id: "reparo", nome: "Reparo mecânico" },
  ];
  const VALE_MAX_CENTAVOS = 500000; // R$ 5.000,00: acima disso é engano de digitação ou despesa da empresa
  const FOTO_MAX_CARACTERES = 700000; // ~500 KB: a tela já reduz a foto pra bem menos que isso
  // o caixa de uma rota: ~700 águas a R$ 14,00 são ~R$ 10 mil; R$ 100 mil contados é engano de digitação
  const CAIXA_MAX_CENTAVOS = 10000000;
  // um comprovante de exemplo (um cupom desenhado, 30×40) pros dados de demonstração
  const FOTO_EXEMPLO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAB4AAAAoCAAAAADMeBXOAAAAMklEQVR42mM4ceIXTnDiBAPtpaOwAHrZTUWXDy6njYb5aJiTI62BADhcjilNQPfAeAwAicgeYS6OX9kAAAAASUVORK5CYII=";

  const observacaoValida = (o) => {
    const observacao = String(o || "").trim();
    if (observacao.length > 140) throw new Recusa("A observação passou de 140 letras: abrevie.");
    return observacao;
  };

  function lancarVale(db, rotaId, c) {
    rotaOuRecusa(db, rotaId);
    const data = dataValida(c.data);
    const tipo = TIPOS_VALE.find((t) => t.id === c.tipo);
    if (!tipo) throw new Recusa("Escolha o tipo do vale: combustível, diária, almoço ou reparo mecânico.");
    const valor = Number(c.valor);
    if (!Number.isInteger(valor) || valor <= 0) throw new Recusa("Informe o valor do vale em reais, maior que zero.");
    if (valor > VALE_MAX_CENTAVOS) throw new Recusa("O vale passou de R$ 5.000,00: confira o valor digitado.");
    const foto = typeof c.foto === "string" ? c.foto : "";
    if (!foto) throw new Recusa("Anexe a foto do comprovante: sem ela o vale não pode ser descontado.");
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(foto)) throw new Recusa("A foto do comprovante não é uma imagem que o app consiga guardar: tire a foto de novo.");
    if (foto.length > FOTO_MAX_CARACTERES) throw new Recusa("A foto do comprovante ficou grande demais (mais de 500 KB): tire de novo, mais de perto.");
    const observacao = observacaoValida(c.observacao);
    // o vale é dinheiro, não carga: depois da conferência da volta ele ainda entra; quem fecha o caixa é o financeiro
    const v = viagemDoDia(db, Number(rotaId), data, true);
    caixaAberto(db, v, "vale");
    db.run("INSERT INTO vales (viagem_id, tipo, valor_centavos, foto, observacao, criado_em, quem_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [v.id, tipo.id, valor, foto, observacao, new Date().toISOString(), autor()]);
    const id = db.get("SELECT MAX(id) AS id FROM vales").id;
    return { vale: db.get("SELECT * FROM vales WHERE id = ?", [id]), dia: diaDaRota(db, rotaId, data) };
  }

  // o fechamento do caixa: dinheiro recebido − vales = o que o motorista entrega; o financeiro conta e vê a diferença.
  // Só depois da volta conferida: antes disso ainda pode entrar pedido, e o caixa fechado mudaria por baixo.
  function fecharCaixa(db, rotaId, c) {
    rotaOuRecusa(db, rotaId);
    const data = dataValida(c.data);
    const v = viagemDoDia(db, Number(rotaId), data, false);
    if (!v || !v.carga_conferida) throw new Recusa("Essa rota não saiu hoje: não há caixa pra fechar.", 409);
    if (!v.conferida_em) throw new Recusa("A volta dessa rota ainda não foi conferida: o conferente confere o caminhão antes de o financeiro fechar o caixa.", 409);
    if (fechamentoDa(db, v.id)) throw new Recusa("O caixa dessa rota já foi fechado.", 409);
    if (c.contado === undefined || c.contado === null || c.contado === "") throw new Recusa("Informe quanto dinheiro foi contado, em reais.");
    const contado = Number(c.contado);
    if (!Number.isInteger(contado) || contado < 0) throw new Recusa("O dinheiro contado precisa ser um valor em reais, de zero pra cima.");
    if (contado > CAIXA_MAX_CENTAVOS) throw new Recusa("O dinheiro contado passou de R$ 100.000,00: confira o valor digitado.");
    const observacao = observacaoValida(c.observacao);
    const r = diaDaRota(db, rotaId, data).resumo;
    db.run(`INSERT INTO fechamentos (viagem_id, dinheiro_centavos, vales_centavos, esperado_centavos, contado_centavos, diferenca_centavos, observacao, fechado_em, quem_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [v.id, r.dinheiro_centavos, r.vales_centavos, r.dinheiro_a_entregar_centavos, contado,
      contado - r.dinheiro_a_entregar_centavos, observacao, new Date().toISOString(), autor()]);
    return diaDaRota(db, rotaId, data);
  }

  // a demonstração: o almoço da Rota 1 (no meio do dia), o combustível das Rotas 6 e 7 (já voltaram) e o caixa da 7
  // fechado faltando R$ 20,00; a 6 espera o financeiro fechar
  function semear(db, data) {
    lancarVale(db, 1, { data, tipo: "almoco", valor: 2500, foto: FOTO_EXEMPLO, observacao: "Restaurante da praça" });
    [6, 7].forEach((rota, k) => lancarVale(db, rota, { data, tipo: "combustivel", valor: 18000 + k * 2000, foto: FOTO_EXEMPLO, observacao: "Posto da saída" }));
    const esperado7 = diaDaRota(db, 7, data).resumo.dinheiro_a_entregar_centavos;
    fecharCaixa(db, 7, { data, contado: esperado7 - 2000, observacao: "Motorista diz que deu troco a mais na Av. Ipê" });
  }

  Dominio.TIPOS_VALE = TIPOS_VALE;
  Dominio.estender({
    semear,
    rotas: [
      ["POST", /^\/api\/rotas\/(\d+)\/vales$/, (db, m, q, c) => lancarVale(db, Number(m[1]), c), 201],
      ["POST", /^\/api\/rotas\/(\d+)\/fechamento$/, (db, m, q, c) => fecharCaixa(db, Number(m[1]), c)],
    ],
  });
  if (typeof module !== "undefined" && module.exports) module.exports = Dominio;
})(typeof self !== "undefined" ? self : this);
