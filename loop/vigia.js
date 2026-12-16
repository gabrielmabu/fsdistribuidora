"use strict";
// O VIGIA — o juiz do PRÓPRIO CICLO. O juiz cego olha o app; o portão compara uma rodada com a anterior; o vigia olha
// a SEQUÊNCIA e acusa o loop que se fecha em si mesmo ou não evolui: rodadas que não mudam código, o juiz que não
// melhora, o portão devolvendo seguido, corridas que terminam travadas ou caídas uma atrás da outra. Ele não conserta
// nada: o `loop proxima` lê o alerta e põe o ARQUITETO na próxima rodada pra mudar de abordagem (quebrar o item,
// trocar o caminho, marcar [!]); o alerta que volta depois disso vira issue `vigia` pro dono. Tudo por regra e número
// — o agente não se dá nota.
//
// config.vigia (tudo opcional): { juiz_medidas: 3, rodadas_sem_codigo: 3, janela_portao: 4, portao_volta_max: 1, corridas_ruins: 2 }

const PADRAO = { juiz_medidas: 3, rodadas_sem_codigo: 3, janela_portao: 4, portao_volta_max: 1, corridas_ruins: 2 };
const ehMontagem = (r) => /montagem/i.test(String(r.papel || ""));

function vigiar({ cfg = {}, rodadas = [], corrida = null } = {}) {
  const c = { ...PADRAO, ...(cfg.vigia || {}) };
  const alertas = [];

  // 1) o juiz não melhora: as últimas N medidas, a mais nova não é menor que a de N-1 medidas atrás
  const medidas = rodadas.filter((r) => r.design?.juiz && Number.isFinite(r.design.juiz.nao_atende)).map((r) => r.design.juiz.nao_atende);
  if (medidas.length >= c.juiz_medidas) {
    const jan = medidas.slice(-c.juiz_medidas);
    if (jan.at(-1) >= jan[0]) alertas.push({ sinal: "juiz_parado", texto: `o juiz não melhora há ${c.juiz_medidas} medidas (${jan.join(" → ")} itens que não atendem)`,
      fazer: "a proposta do designer não está pegando: troque o item do topo por outro da proposta, ou refaça a proposta medindo de novo" });
  }

  // 2) rodadas que não mudam código: N seguidas (sem contar a montagem) com o diff zerado
  const comDiff = rodadas.filter((r) => !ehMontagem(r) && r.diff);
  if (comDiff.length >= c.rodadas_sem_codigo) {
    const jan = comDiff.slice(-c.rodadas_sem_codigo);
    if (jan.every((r) => (r.diff.mais || 0) + (r.diff.menos || 0) === 0))
      alertas.push({ sinal: "sem_codigo", texto: `${c.rodadas_sem_codigo} rodadas seguidas sem mudar uma linha de código`,
        fazer: "o loop está andando em documento: o item do topo é grande demais ou depende de algo de fora — quebre em pedaços que se vejam no app, ou marque [!] com o motivo" });
  }

  const ev = (corrida && Array.isArray(corrida.eventos)) ? corrida.eventos : [];
  // 3) o portão devolvendo: mais de X VOLTA nas últimas N rodadas fechadas
  const portoes = ev.filter((e) => e.tipo === "fim_rodada" && e.portao).map((e) => String(e.portao).toUpperCase()).slice(-c.janela_portao);
  const voltas = portoes.filter((p) => p.startsWith("VOLTA")).length;
  if (voltas > c.portao_volta_max) alertas.push({ sinal: "portao_volta", texto: `o portão devolveu ${voltas} das últimas ${portoes.length} rodadas`,
    fazer: "a entrega está quebrando o que já funcionava: a próxima rodada conserta e acrescenta o teste que faltou, sem item novo" });

  // 4) corridas que terminam mal uma atrás da outra (travada ou caída): o problema não é a rodada, é o caminho
  const motivos = (corrida?.anteriores || []).map((a) => String(a.motivo || ""));
  const ruins = motivos.slice(0, c.corridas_ruins);
  if (ruins.length >= c.corridas_ruins && ruins.every((m) => /^travada|^caiu/i.test(m)))
    alertas.push({ sinal: "corridas_ruins", texto: `as últimas ${c.corridas_ruins} corridas terminaram travadas ou caídas (${ruins.map((m) => m.split(":")[0].split(",")[0]).join(", ")})`,
      fazer: "se caíram (crédito), diminua ciclo.max_rodadas_por_corrida; se travaram, o item do topo vira [!] e o dono decide" });

  return { ok: !alertas.length, alertas };
}

function texto(v) {
  if (v.ok) return "OK — o ciclo está evoluindo (nenhum sinal de loop fechado)";
  return "ATENÇÃO — o ciclo não está evoluindo:\n" + v.alertas.map((a) => `- ${a.texto}\n  o que fazer: ${a.fazer}`).join("\n");
}

module.exports = { vigiar, texto, PADRAO };

if (require.main === module) {
  const fs = require("node:fs"), path = require("node:path");
  let cfg = {}; try { cfg = JSON.parse(fs.readFileSync("loop.config.json", "utf8")); } catch {}
  const evo = ((cfg.projeto || {}).documentos || {}).evolucao || "docs/evolucao";
  const { lerRodadas } = require("./ciclo");
  let corrida = null; try { corrida = JSON.parse(fs.readFileSync(path.join(evo, "corrida.json"), "utf8")); } catch {}
  const v = vigiar({ cfg, rodadas: lerRodadas(path.resolve(evo)), corrida });
  console.log(texto(v));
  process.exit(v.ok ? 0 : 3);
}
