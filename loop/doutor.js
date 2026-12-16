"use strict";
// loop doutor — o que este computador e este projeto têm, e o que falta, em frases que dizem o que fazer.
// Nada aqui instala nada: diz o comando. O que falta e é OPCIONAL não reprova (vira aviso).
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

function conferir(raiz = process.cwd()) {
  const r = [];
  const ok = (nome, passou, falta, opcional = false) => r.push({ nome, passou: !!passou, falta: passou ? null : falta, opcional });
  const maior = Number(process.versions.node.split(".")[0]);
  ok("Node 22 ou mais novo", maior >= 22, `este é o Node ${process.versions.node}: instale o 22 (https://nodejs.org)`);
  let git = false; try { execFileSync("git", ["--version"], { stdio: "ignore" }); git = true; } catch {}
  ok("git", git, "instale o git: o loop registra cada rodada num commit");
  let pw = null; try { pw = require("playwright"); } catch {}
  ok("Playwright (os prints das telas)", pw, "rode: npm i -D playwright && npx playwright install chromium");
  let cromo = false;
  if (pw) { try { cromo = fs.existsSync(pw.chromium.executablePath()); } catch {} }
  if (pw) ok("Chromium do Playwright", cromo, "rode: npx playwright install chromium");
  let axe = false; try { require.resolve("axe-core/axe.min.js", { paths: [raiz, __dirname] }); axe = true; } catch {}
  ok("axe-core (acessibilidade nos prints)", axe, fs.existsSync(path.join(raiz, "package.json")) ? "rode: npm i -D axe-core" : "depois da montagem (ela cria o package.json): npm i -D axe-core");
  const f = path.join(raiz, "loop.config.json");
  let cfg = null; try { cfg = JSON.parse(fs.readFileSync(f, "utf8")); } catch {}
  ok("loop.config.json na raiz", cfg, 'rode: npx github:gabrielmabu/loop init "<o nicho>"');
  if (cfg) {
    ok("o nicho do produto", cfg.produto && cfg.produto.nicho, "escreva produto.nicho no loop.config.json");
    const temApp = cfg.app && Array.isArray(cfg.app.telas) && cfg.app.telas.length;
    ok("como o loop vê o app (config.app)", temApp, "ainda não tem app: a primeira rodada é a de MONTAGEM (loop/papeis/montagem.md)", true);
    ok("o estudo do ramo (produto.capacidades)", fs.existsSync(path.join(raiz, (cfg.produto || {}).capacidades || "docs/capacidades.json")), "a MONTAGEM monta (loop/papeis/produto.md, passo 1); depois: node loop/cli.js capacidades --tabela", true);
    ok("os comandos verdes (config.verificar)", Array.isArray(cfg.verificar) && cfg.verificar.length, "a MONTAGEM escreve (npm test, e2e)", true);
    ok("o app no Pages (projeto.publicado.demo.comando)", cfg.projeto && cfg.projeto.publicado && cfg.projeto.publicado.demo && cfg.projeto.publicado.demo.comando, "sem ele o dono só vê prints: a montagem (ou uma rodada de dev) escreve a demonstração que roda no navegador", true);
    ok("endereço publicado (opcional)", cfg.projeto && cfg.projeto.publicado && cfg.projeto.publicado.endereco, "sem ele o painel ao vivo e a evolução ficam no computador (npm start) — tudo funciona igual", true);
    ok("repositório no GitHub (opcional)", cfg.projeto && cfg.projeto.repositorio, "sem ele as rodadas ficam em commits locais e as issues (dono, defeito, bloqueado) não existem", true);
  }
  return r;
}

module.exports = { conferir };

if (require.main === module) {
  const r = conferir();
  for (const x of r) console.log(`${x.passou ? "✓" : x.opcional ? "·" : "✗"} ${x.nome}${x.passou ? "" : ` — ${x.falta}`}`);
  const falta = r.filter((x) => !x.passou && !x.opcional);
  console.log(falta.length ? `\nfalta ${falta.length} coisa(s) pra o loop rodar` : "\npronto pra rodar");
  process.exit(falta.length ? 1 : 0);
}
