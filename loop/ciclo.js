"use strict";
// O CICLO: depois de cada rodada, o CÓDIGO diz se a corrida continua (e com qual papel) ou para (e por quê).
// É isso que faz dele um loop e não um recado de hora em hora: a corrida repete rodadas até a META, até TRAVAR, ou
// até o limite da corrida. Nada aqui sabe qual é o app — lê as rodadas, o backlog e loop.config.json → ciclo:
//   ciclo: { max_rodadas_por_corrida, medir_a_cada, arquiteto_a_cada, apoio: ["teste","produto"], travado_depois_de,
//            fila: ["Prioridade alta", "Prioridade média", "Prioridade baixa"],   (as seções do backlog, NESSA ordem)
//            parar_quando: { juiz_nao_atende_max, fila_vazia } }
// A FILA anda de cima pra baixo: a média só é pega com a alta vazia, a baixa só com a alta E a média vazias.
// `- [!]` é item BLOQUEADO (pede o que o loop não tem: serviço pago, chave, cadastro, decisão do dono) — não conta
// como aberto, e a linha diz por quê; senão a corrida travaria nele pra sempre.
const fs = require("node:fs");
const path = require("node:path");

function lerRodadas(pasta) {
  if (!fs.existsSync(pasta)) return [];
  return fs.readdirSync(pasta).filter((d) => fs.existsSync(path.join(pasta, d, "rodada.json"))).sort()
    .map((d) => ({ pasta: d, ...JSON.parse(fs.readFileSync(path.join(pasta, d, "rodada.json"), "utf8")) }));
}

// os itens abertos de uma seção do backlog (o primeiro é o que a próxima rodada vai pegar)
function itensAbertos(texto, secao) {
  const esc = secao.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const i = texto.search(new RegExp(`^## ${esc}`, "m"));
  if (i < 0) return [];
  const resto = texto.slice(i).split("\n").slice(1);
  const fim = resto.findIndex((l) => /^## /.test(l));
  return (fim < 0 ? resto : resto.slice(0, fim)).filter((l) => /^- \[[ ~]\]/.test(l)).map((l) => l.replace(/^- \[[ ~]\]\s*/, "").slice(0, 140));
}
const prioridadeAlta = (texto) => itensAbertos(texto, "Prioridade alta");
// o primeiro item aberto da fila inteira, dizendo de que seção ele é
function topoDaFila(texto, fila) {
  for (const secao of fila) { const it = itensAbertos(texto, secao); if (it.length) return { item: it[0], secao, abertos: fila.reduce((n, s) => n + itensAbertos(texto, s).length, 0) }; }
  return { item: null, secao: null, abertos: 0 };
}

const ehPapel = (r, nome) => new RegExp(`(^|\\+)\\s*${nome}`, "i").test(String(r.papel || ""));
const desdeUltimo = (rodadas, nome) => { const i = rodadas.map((r) => ehPapel(r, nome)).lastIndexOf(true); return i < 0 ? rodadas.length : rodadas.length - 1 - i; }; // nunca rodou: conta desde o começo, nunca "Infinity"

// estado: { topo, vezes } — quantas decisões seguidas o MESMO item ficou no topo (é assim que se vê a corrida travada)
function proxima({ cfg, rodadas, backlog, estado = {}, corrida = null, temEstudo = true }) {
  // sem teto de rodadas por padrão (decisão do dono): a corrida vai até a meta; quem quer frear o crédito põe o número
  const c = { max_rodadas_por_corrida: null, medir_a_cada: 3, arquiteto_a_cada: 6, apoio: ["teste", "produto"], travado_depois_de: 3, parar_quando: {}, ...(cfg.ciclo || {}) };
  const pq = c.parar_quando || {};
  // compatível com a configuração antiga: prioridade_alta_vazia é a fila de uma seção só
  const fila = c.fila || ["Prioridade alta"];
  const filaVazia = pq.fila_vazia ?? pq.prioridade_alta_vazia;
  const t = topoDaFila(backlog || "", fila);
  const topo = t.item;
  // só conta "de novo" quando uma RODADA aconteceu desde a última decisão: perguntar duas vezes não trava a corrida
  const andou = estado.rodadas == null || rodadas.length !== estado.rodadas;
  const novoEstado = { topo, rodadas: rodadas.length, vezes: topo && topo === estado.topo ? (estado.vezes || 0) + (andou ? 1 : 0) : 1 };
  // 0) MONTAGEM: sem telas em config.app o loop não tem o que ver — nem medir, nem julgar. Primeiro o app.
  if (!(cfg.app && Array.isArray(cfg.app.telas) && cfg.app.telas.length)) {
    return { acao: "CONTINUAR", entrega: "montagem", apoio: null, proximo_item: "montar o app mínimo e ensinar o loop a vê-lo (config.app, config.verificar)", secao: "Montagem", estado: novoEstado, motivo: "o projeto ainda não tem app (config.app.telas vazio)" };
  }
  // 1) a META: o juiz cego mais recente dentro do teto E nada aberto na prioridade alta
  const comJuiz = [...rodadas].reverse().find((r) => r.design?.juiz);
  const juizOk = pq.juiz_nao_atende_max == null || (comJuiz && comJuiz.design.juiz.nao_atende <= pq.juiz_nao_atende_max);
  const filaOk = !filaVazia || t.abertos === 0;
  if ((pq.juiz_nao_atende_max != null || filaVazia) && juizOk && filaOk) {
    return { acao: "PARAR", motivo: `meta atingida: juiz com ${comJuiz ? comJuiz.design.juiz.nao_atende : "?"} itens que não atendem (teto ${pq.juiz_nao_atende_max ?? "-"})${filaVazia ? ` e nada aberto em ${fila.join(", ").toLowerCase()}` : ""}`, estado: novoEstado };
  }
  // 1b) o LIMITE DE RODADAS da corrida aberta (o teto que o dono põe pra controlar o crédito) — contado no diário da
  // corrida, pelo código: o ensaio do personal trainer passou das 3 porque ninguém contava
  const ev = Array.isArray(corrida?.eventos) ? corrida.eventos : [];
  const aberta = ev.length && !ev.some((e) => e.tipo === "fim");
  const feitasNaCorrida = aberta ? ev.filter((e) => e.tipo === "rodada").length : 0;
  if (c.max_rodadas_por_corrida && feitasNaCorrida >= c.max_rodadas_por_corrida) {
    return { acao: "PARAR", motivo: `limite de rodadas: ${feitasNaCorrida} de ${c.max_rodadas_por_corrida} nesta corrida — a próxima começa na tarefa agendada`, estado: novoEstado };
  }
  // 2) TRAVADA: o mesmo item no topo da prioridade alta por N decisões seguidas — repetir não vai resolver
  if (topo && novoEstado.vezes > c.travado_depois_de) {
    return { acao: "PARAR", motivo: `travada: "${topo}" está no topo da ${t.secao.toLowerCase()} há ${novoEstado.vezes - 1} rodadas — vira issue defeito e o dono olha`, estado: novoEstado };
  }
  // 3) CONTINUAR: entrega sempre (o Passo 2 da rotina escolhe o quê); o apoio é a MEDIDA quando ela está vencida
  // — e o ARQUITETO antes de tudo quando o vigia acusa o ciclo fechado (uma vez; se voltar depois dele, é do dono)
  const v = require("./vigia").vigiar({ cfg, rodadas, corrida });
  const ultimaFoiArquiteto = rodadas.length && ehPapel(rodadas[rodadas.length - 1], "arquiteto");
  if (!v.ok && !ultimaFoiArquiteto) {
    return { acao: "CONTINUAR", entrega: "dev", apoio: "arquiteto", proximo_item: topo, secao: t.secao, estado: novoEstado, vigia: v,
      motivo: `vigia: ${v.alertas.map((a) => a.texto).join("; ")} — mude a abordagem antes de seguir` };
  }
  // sem o estudo do ramo (capacidades.js) o produto não tem régua e a fila só anda pelo pedido inicial: ele monta primeiro
  if (!temEstudo) return { acao: "CONTINUAR", entrega: "dev", apoio: "produto", proximo_item: topo, secao: t.secao, estado: novoEstado, vigia: v.ok ? null : { ...v, persiste: true },
    motivo: "sem o estudo do ramo (produto.capacidades): o produto monta o primeiro" };
  let apoio;
  if (desdeUltimo(rodadas, "arquiteto") >= c.arquiteto_a_cada) apoio = "arquiteto";
  else if (desdeUltimo(rodadas, "designer") >= c.medir_a_cada) apoio = "designer";
  else apoio = c.apoio[rodadas.length % c.apoio.length];
  return { acao: "CONTINUAR", entrega: "dev", apoio, proximo_item: topo, secao: t.secao, estado: novoEstado, vigia: v.ok ? null : { ...v, persiste: true },
    motivo: apoio === "designer" ? `faz ${desdeUltimo(rodadas, "designer")} rodadas que o juiz não mede` : apoio === "arquiteto" ? `faz ${desdeUltimo(rodadas, "arquiteto")} rodadas sem o arquiteto` : "rodada normal" };
}

module.exports = { proxima, prioridadeAlta, itensAbertos, topoDaFila, lerRodadas };
