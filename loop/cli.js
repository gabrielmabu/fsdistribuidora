#!/usr/bin/env node
"use strict";
// A PORTA ÚNICA do loop: node loop/cli.js <comando> [argumentos]. Roda na raiz do projeto (onde está o
// loop.config.json) e liga o que o Node precisa (proxy do ambiente, avisos de recurso experimental).
//
//   init "<nicho>"             LIGA o loop num projeto: copia o motor pra ./loop/ e escreve a configuração e os docs
//   atualizar                  troca o motor em ./loop/ pela versão nova (não mexe em nada do projeto)
//   site                       a tela única (corrida + evolução) como página estática pro GitHub Pages (docs/index.html)
//   doutor                     o que falta neste computador e neste projeto, com o comando de cada coisa
//   proxima                    o CICLO: CONTINUAR (com qual papel, e o texto dele) ou PARAR (meta, travada) — a corrida
//                              repete rodadas até ele dizer PARAR (com ciclo.max_rodadas_por_corrida, no máximo esse tanto)
//   papel                      quem trabalha agora, pela escala de horário (quando não há ciclo)
//   verificar                  os comandos que têm que estar verdes (contrato 7)
//   registrar <args>           prints, saúde, design e o registro da rodada (o antigo "evolucao")
//   juiz <args>                o juiz cego: --preparar, --gravar, --desempate, --gravar-desempate
//   portao [pasta]             PASSA ou VOLTA PRO DEV, comparando com a rodada anterior
//   capacidades [--tabela]     o estudo do ramo contra os testes: cobertura, o que não tem prova e o que falta, na ordem
//   corrida <tipo> [--…]       o diário de bordo da corrida (inicio, rodada, passo, fim_rodada, fim) + o custo medido;
//                              grava em docs/evolucao/corrida.json e manda pro painel publicado (/corrida)
//   congelar <nome>            roda o caso <pasta>/<nome>.json num app novo e ACEITA o que saiu (congelar.pasta na config)
//   repetir [nome…] [--ver n]  repete os casos congelados contra o código de agora e diz, campo por campo, o que mexeu
//   mcp                        o servidor MCP (stdio), pra qualquer agente chamar o loop
const path = require("node:path");
const fs = require("node:fs");
const { spawnSync } = require("node:child_process");

const ARQUIVOS = { site: "site.js", init: "init.js", atualizar: "init.js", doutor: "doutor.js", corrida: "corrida.js", vigia: "vigia.js", contribuir: "contribuir.js", verificar: "verificar.js", registrar: "evolucao.js", juiz: "juiz.js", portao: "portao.js", mcp: "mcp.js", capacidades: "capacidades.js", congelar: "congelar.js", repetir: "congelar.js" };

function config(raiz = process.cwd()) {
  try { return JSON.parse(fs.readFileSync(path.join(raiz, "loop.config.json"), "utf8")); }
  catch (e) { throw new Error(`não achei (ou não li) o loop.config.json em ${raiz}: ${e.message}`); }
}

// A ESCALA: a hora local (escala.fuso_horas) diz o papel da entrega e o do apoio.
//   escala: { fuso_horas, entrega: "dev", apoio: { par, impar }, no_lugar_do_apoio: { "<hora>": papel } }
function papelAgora(cfg, agora = new Date()) {
  const e = cfg.escala || {};
  const hora = new Date(agora.getTime() + (e.fuso_horas || 0) * 3600e3).getUTCHours();
  const apoio = (e.no_lugar_do_apoio || {})[String(hora)] || (e.apoio || {})[hora % 2 === 0 ? "par" : "impar"] || null;
  return { hora, entrega: e.entrega || "dev", apoio };
}

function textoDoPapel(nome) {
  const f = path.join(__dirname, "papeis", `${nome}.md`);
  return fs.existsSync(f) ? fs.readFileSync(f, "utf8") : null;
}

module.exports = { papelAgora, textoDoPapel, config };

if (require.main === module) {
  const [comando, ...resto] = process.argv.slice(2);
  try {
    if (comando === "proxima") {
      const cfg = config();
      const docs = (cfg.projeto || {}).documentos || {};
      const { proxima, lerRodadas } = require("./ciclo.js");
      const fEstado = path.join(process.cwd(), docs.evolucao || "docs/evolucao", "ciclo.json");
      const estado = fs.existsSync(fEstado) ? JSON.parse(fs.readFileSync(fEstado, "utf8")) : {};
      let corrida = null; try { corrida = JSON.parse(fs.readFileSync(path.join(process.cwd(), docs.evolucao || "docs/evolucao", "corrida.json"), "utf8")); } catch {}
      const r = proxima({ cfg, rodadas: lerRodadas(path.join(process.cwd(), docs.evolucao || "docs/evolucao")), backlog: fs.existsSync(docs.backlog || "docs/backlog.md") ? fs.readFileSync(docs.backlog || "docs/backlog.md", "utf8") : "", estado, corrida,
        temEstudo: fs.existsSync(path.join(process.cwd(), (cfg.produto || {}).capacidades || "docs/capacidades.json")) });
      if (!resto.includes("--so-olhar")) fs.writeFileSync(fEstado, JSON.stringify(r.estado, null, 2) + "\n");
      if (r.acao === "PARAR") { console.log(`PARAR — ${r.motivo}`); process.exit(0); }
      console.log(`CONTINUAR — entrega: ${r.entrega} · apoio: ${r.apoio} (${r.motivo})${r.proximo_item ? `\no próximo item (${(r.secao || "").toLowerCase()}): ${r.proximo_item}` : ""}`);
      if (r.vigia?.persiste) console.log(`\nVIGIA — o arquiteto já passou e o ciclo continua sem evoluir: abra uma issue com o rótulo \`vigia\` pro dono, com isto:\n${require("./vigia").texto(r.vigia)}`);
      else if (r.vigia) console.log(`\n${require("./vigia").texto(r.vigia)}`);
      for (const n of [r.entrega, r.apoio].filter(Boolean)) console.log(`\n────── ${n} (loop/papeis/${n}.md) ──────\n${textoDoPapel(n) || "(sem texto)"}`);
      process.exit(0);
    }
    if (comando === "papel") {
      const p = papelAgora(config());
      console.log(`hora local ${p.hora}h — entrega: ${p.entrega}${p.apoio ? ` · apoio: ${p.apoio}` : ""}`);
      for (const n of [p.entrega, p.apoio].filter(Boolean)) console.log(`\n────── ${n} (loop/papeis/${n}.md) ──────\n${textoDoPapel(n) || "(papel sem texto: escreva loop/papeis/" + n + ".md)"}`);
      process.exit(0);
    }
    if (!ARQUIVOS[comando]) { console.error("uso: node loop/cli.js init \"<nicho>\" | atualizar | doutor | proxima | papel | verificar | registrar … | juiz … | portao [pasta] | capacidades [--tabela] | congelar <nome> | repetir [nome…] | corrida <tipo> … | vigia | site | contribuir atritos|nicho | mcp"); process.exit(2); }
    const r = spawnSync(process.execPath, ["--disable-warning=ExperimentalWarning", "--disable-warning=UNDICI-EHPA", path.join(__dirname, ARQUIVOS[comando]), ...(comando === "atualizar" ? ["atualizar"] : comando === "congelar" || comando === "repetir" ? [comando] : []), ...resto],
      // o print das referências vai pelo serviço de fora (o navegador direto costuma ser barrado em nuvem) — só no registrar:
      // os outros comandos (o verificar roda os testes do projeto) não podem herdar isso
      { stdio: "inherit", env: { NODE_USE_ENV_PROXY: "1", ...(comando === "registrar" ? { LOOP_PRINT_DIRETO: "0" } : {}), ...process.env } });
    process.exit(r.status ?? 1);
  } catch (e) { console.error(e.message); process.exit(2); }
}
