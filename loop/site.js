"use strict";
// loop site — a tela única (a corrida no alto, a evolução embaixo) como página ESTÁTICA, pro GitHub Pages: nenhum
// servidor, nenhuma conta além do GitHub. Escreve em `config.projeto.documentos.site` (padrão "docs"):
//   index.html         a mesma página que o app serve em /evolucao, apontando pros arquivos ao lado
//   widget.js          o painel da corrida, que relê o resumo de minuto em minuto
//   projeto.json       nome, telas pra ver, repositório e documentos
//   .nojekyll          o Pages serve os arquivos como estão
//   <demo.pasta>/      o APP de demonstração, rodando inteiro no navegador (projeto.publicado.demo): o comando dele
//                      escreve a versão estática em $DEMO_SAIDA, e "O app agora" passa a abrir as telas dali
// e o resumo da corrida (corrida-resumo.json) dentro da pasta das rodadas. Roda sozinho no fim do `registrar` e de
// cada `corrida`; no GitHub: Settings › Pages › Deploy from a branch › main, pasta /docs.
const fs = require("node:fs");
const path = require("node:path");

function lerConfig(raiz) { try { return JSON.parse(fs.readFileSync(path.join(raiz, "loop.config.json"), "utf8")); } catch { return {}; } }

function gerarSite(raiz = process.cwd(), cfg = lerConfig(raiz)) {
  const docs = (cfg.projeto || {}).documentos || {};
  const site = path.resolve(raiz, docs.site || "docs");
  const evo = path.resolve(raiz, docs.evolucao || "docs/evolucao");
  fs.mkdirSync(evo, { recursive: true });
  // os arquivos das rodadas são lidos RELATIVOS à página: a pasta da evolução tem que morar dentro da do site
  let rel = path.relative(site, evo).split(path.sep).join("/");
  if (rel.startsWith("..")) throw new Error(`a pasta da evolução (${docs.evolucao}) precisa ficar dentro da do site (${docs.site || "docs"})`);
  const pub = (cfg.projeto || {}).publicado || {};
  fs.mkdirSync(site, { recursive: true });
  // O app no Pages: sem servidor, o que abre é a DEMONSTRAÇÃO estática (o app rodando no navegador, com os dados de
  // demonstração), que o comando de projeto.publicado.demo escreve em <site>/<pasta>. Endereço publicado ganha dela.
  const demo = gerarDemo(raiz, site, pub.demo);
  let html = fs.readFileSync(path.join(__dirname, "evolucao.html"), "utf8");
  html = html.replace('<div data-corrida="/corrida"></div>', `<div data-corrida data-corrida-resumo="${rel}/corrida-resumo.json"${demo && !pub.endereco ? ` data-corrida-demo="${demo}"` : ""}></div>`)
    .replace('<script src="/corrida/widget.js"></script>', `<script>window.LOOP_EVO = { arquivos: "${rel}", projeto: "projeto.json" };</script>\n<script src="widget.js"></script>`);
  fs.writeFileSync(path.join(site, "index.html"), html);
  fs.copyFileSync(path.join(__dirname, "painel-widget.js"), path.join(site, "widget.js"));
  fs.writeFileSync(path.join(site, ".nojekyll"), "");
  const lista = (pub.ver || []).map((v) => (typeof v === "string" ? { caminho: v } : v));
  const ver = pub.endereco ? lista.map((v) => ({ ...v, caminho: pub.endereco.replace(/\/$/, "") + v.caminho }))
    // relativo à página: no Pages ela mora em /<repositório>/, e "/a/demo" cairia fora do site
    : demo ? lista.map((v) => ({ ...v, caminho: demo + v.caminho.replace(/^\//, "") })) : [];
  fs.writeFileSync(path.join(site, "projeto.json"), JSON.stringify({
    nome: (cfg.produto || {}).nome || null, nicho: (cfg.produto || {}).nicho || null, ver,
    // sem endereço, as telas não viram link (cairiam fora do site), mas a página diz onde elas estão e como abrir
    ...(demo && !pub.endereco ? { demo } : {}),
    ...(ver.length ? { ver_texto: pub.ver_texto || (demo && !pub.endereco ? "A demonstração roda inteira no navegador, com os dados de exemplo: toque à vontade — o que mudar volta ao começo quando a página recarrega." : null) } : {}),
    ...(!pub.endereco && !demo && (pub.ver || []).length ? { ver_sem_endereco: (pub.ver || []).map((v) => (typeof v === "string" ? v : v.caminho)) } : {}),
    repositorio: (cfg.projeto || {}).repositorio || null, ramo: (cfg.projeto || {}).ramo || "main", documentos: docs,
  }, null, 1) + "\n");
  gravarResumo(raiz, cfg);
  return site;
}

// projeto.publicado.demo: { comando: "npm run demo", pasta: "app" }. Roda o comando com DEMO_SAIDA=<site>/<pasta>
// (até 2 min); falhou, é aviso — a evolução sai do mesmo jeito. Devolve o caminho relativo ("app/") se a pasta tem
// index.html, senão null. Sem comando, vale a pasta que já estiver lá (gerada antes e commitada).
function gerarDemo(raiz, site, demo) {
  if (!demo || !demo.pasta) return null;
  const pasta = String(demo.pasta).replace(/^\/+|\/+$/g, "");
  const saida = path.resolve(site, pasta);
  if (!saida.startsWith(site + path.sep)) throw new Error(`projeto.publicado.demo.pasta (${demo.pasta}) precisa ficar dentro da do site`);
  if (demo.comando) {
    try {
      require("node:child_process").execSync(demo.comando, { cwd: raiz, stdio: "pipe", timeout: 120e3, env: { ...process.env, DEMO_SAIDA: saida } });
    } catch (e) {
      console.log(`aviso: a demonstração (${demo.comando}) falhou — ${String(e.stderr || e.message).trim().split("\n").slice(-1)[0]}`);
    }
  }
  // o Pages só lê o 404.html da RAIZ do site: é ele que leva o caminho sem arquivo (o link de um aluno novo) pra
  // tela certa. A demonstração escreve o dela; o loop leva pra raiz — sem pisar num 404.html que o site já tenha.
  const n404 = path.join(saida, "404.html"), raiz404 = path.join(site, "404.html");
  if (fs.existsSync(n404) && (!fs.existsSync(raiz404) || fs.readFileSync(raiz404, "utf8").includes("data-loop-demo"))) {
    fs.writeFileSync(raiz404, fs.readFileSync(n404, "utf8").replace(/<html\b/i, '<html data-loop-demo'));
  }
  return fs.existsSync(path.join(saida, "index.html")) ? pasta + "/" : null;
}

function gravarResumo(raiz = process.cwd(), cfg = lerConfig(raiz)) {
  const { resumo } = require("./corrida");
  const evo = path.resolve(raiz, ((cfg.projeto || {}).documentos || {}).evolucao || "docs/evolucao");
  let estado = { eventos: [], anteriores: [] };
  try { estado = JSON.parse(fs.readFileSync(path.join(evo, "corrida.json"), "utf8")); } catch {}
  fs.mkdirSync(evo, { recursive: true });
  fs.writeFileSync(path.join(evo, "corrida-resumo.json"), JSON.stringify(resumo(estado, cfg)) + "\n");
}

module.exports = { gerarSite, gravarResumo };

if (require.main === module) {
  try { console.log(`site estático em ${path.relative(process.cwd(), gerarSite()) || "."}/index.html — no GitHub: Settings › Pages › main, pasta /docs`); }
  catch (e) { console.error(e.message); process.exit(2); }
}
