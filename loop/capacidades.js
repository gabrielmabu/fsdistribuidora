"use strict";
// AS CAPACIDADES DO RAMO em números: o que os apps do nicho oferecem, quantos oferecem cada coisa, e quanto disso este
// app já tem — com prova. É a régua de PRODUTO, como config.design é a de layout: vem de fora (o estudo do ramo), não
// de quem é medido.
//
// O arquivo (loop.config.json → produto.capacidades; padrão docs/capacidades.json):
//   { nicho, atualizado, fontes: [{ id, nome, url }], apps: <quantos apps o estudo olhou>,
//     capacidades: [{ id, nome, problema, apps_com: <em quantos apps aparece>, reclamada: <quantas fontes de reclamação>,
//                     estado: "tem" | "parcial" | "falta" | "bloqueado" | "fora", prova: "<texto que aparece nos testes>",
//                     motivo: "<por que bloqueado/fora>", fontes: ["<id>"], serve: "<tarefa da visão>" }] }
//   - nível pela frequência: essencial (em 70% ou mais dos apps), comum (40% ou mais), diferencial (o resto)
//   - "tem" e "parcial" só contam com a PROVA encontrada nos testes (config.saude.testes): sem ela, conta como falta
//     e aparece em sem_prova — a capacidade que o agente diz ter e nenhum teste confere não existe pra régua
//   - "bloqueado" (pede serviço pago, chave, cadastro) e "fora" (não é do app: lei, escopo do dono) saem da conta
// Os pontos (essencial 3, comum 2, diferencial 1; parcial vale metade) são absolutos: o estudo pode crescer sem a
// rodada "piorar" — o portão só acusa quando pontos CAEM (uma prova sumiu, um "tem" voltou atrás).
const fs = require("node:fs");
const path = require("node:path");

const PESO = { essencial: 3, comum: 2, diferencial: 1 };
const VALE = { tem: 1, parcial: 0.5 };

function nivel(c, apps) {
  const f = apps ? (Number(c.apps_com) || 0) / apps : 0;
  return f >= 0.7 ? "essencial" : f >= 0.4 ? "comum" : "diferencial";
}

function textoDosTestes(raiz, pasta) {
  const d = path.join(raiz, pasta || "test");
  const ler = (dir) => { try { return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? ler(path.join(dir, e.name)) : /\.(js|mjs|cjs|ts)$/.test(e.name) ? [fs.readFileSync(path.join(dir, e.name), "utf8")] : []); } catch { return []; } };
  return ler(d).join("\n");
}

// mede o estudo contra o código: devolve null se o projeto não tem estudo
function medirCapacidades(raiz, cfg = {}) {
  const arq = (cfg.produto || {}).capacidades || "docs/capacidades.json";
  let estudo; try { estudo = JSON.parse(fs.readFileSync(path.join(raiz, arq), "utf8")); } catch { return null; }
  const apps = Number(estudo.apps) || 0;
  const testes = textoDosTestes(raiz, (cfg.saude || {}).testes);
  const lista = (estudo.capacidades || []).map((c) => {
    const n = nivel(c, apps);
    const provas = [].concat(c.prova || []).filter(Boolean);
    const comProva = provas.length > 0 && provas.every((p) => testes.includes(p));
    const declarado = c.estado || "falta";
    const efetivo = VALE[declarado] != null && !comProva ? "falta" : declarado;
    return { id: c.id, nome: c.nome, nivel: n, apps_com: Number(c.apps_com) || 0, reclamada: Number(c.reclamada) || 0, declarado, estado: efetivo, sem_prova: VALE[declarado] != null && !comProva };
  });
  const conta = lista.filter((c) => c.estado !== "bloqueado" && c.estado !== "fora");
  const pontos = conta.reduce((s, c) => s + PESO[c.nivel] * (VALE[c.estado] || 0), 0);
  const maximo = conta.reduce((s, c) => s + PESO[c.nivel], 0);
  const ess = conta.filter((c) => c.nivel === "essencial");
  // o que falta, na ordem de prioridade: nível, frequência, reclamação; parcial antes de nada (é o mesmo item, mais fundo)
  const ordem = (a, b) => PESO[b.nivel] - PESO[a.nivel] || b.apps_com - a.apps_com || b.reclamada - a.reclamada || (a.estado === "parcial" ? -1 : 1);
  const proximas = conta.filter((c) => c.estado !== "tem").sort(ordem);
  return {
    arquivo: arq, apps, capacidades: lista.length,
    pontos: Math.round(pontos * 10) / 10, pontos_max: maximo,
    cobertura: maximo ? Math.round((pontos / maximo) * 100) : 0,
    essenciais_cobertas: ess.filter((c) => c.estado === "tem").length, essenciais: ess.length,
    sem_prova: lista.filter((c) => c.sem_prova).map((c) => c.id),
    fora_da_conta: lista.filter((c) => c.estado === "bloqueado" || c.estado === "fora").map((c) => `${c.id} (${c.estado})`),
    proximas: proximas.slice(0, 5).map((c) => `${c.id} (${c.nivel}, ${c.apps_com} de ${apps}${c.reclamada ? `, reclamada ${c.reclamada}x` : ""}${c.estado === "parcial" ? ", parcial" : ""})`),
    tabela: lista,
  };
}

function texto(m) {
  if (!m) return "sem estudo de capacidades (produto.capacidades no loop.config.json; padrão docs/capacidades.json) — o papel produto monta o primeiro";
  const linhas = [`capacidades do ramo: ${m.capacidades} no estudo (${m.apps} apps) · cobertura ${m.cobertura}% (${m.pontos} de ${m.pontos_max} pontos) · essenciais ${m.essenciais_cobertas} de ${m.essenciais}`];
  if (m.sem_prova.length) linhas.push(`sem prova nos testes (contam como falta): ${m.sem_prova.join(", ")}`);
  if (m.fora_da_conta.length) linhas.push(`fora da conta: ${m.fora_da_conta.join(", ")}`);
  if (m.proximas.length) linhas.push(`as próximas, na ordem: \n  - ${m.proximas.join("\n  - ")}`);
  return linhas.join("\n");
}

module.exports = { medirCapacidades, texto, nivel, PESO };

if (require.main === module) {
  // node loop/cli.js capacidades — a tabela do estudo contra os testes, e o que falta na ordem
  let cfg = {}; try { cfg = JSON.parse(fs.readFileSync(path.join(process.cwd(), "loop.config.json"), "utf8")); } catch {}
  const m = medirCapacidades(process.cwd(), cfg);
  console.log(texto(m));
  if (m && process.argv.includes("--tabela")) for (const c of m.tabela) console.log(`${c.estado.padEnd(9)} ${c.nivel.padEnd(11)} ${String(c.apps_com).padStart(2)}/${m.apps}  ${c.id}${c.sem_prova ? "  (sem prova)" : ""}`);
}
