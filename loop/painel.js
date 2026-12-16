"use strict";
// O PAINEL DA CORRIDA (contrato 10): uma página ao vivo com o que a corrida está fazendo e quanto custa.
// Pluga em qualquer app Express com UMA linha:  require("./loop/painel").montar(app, { raiz: __dirname })
//
//   GET  /corrida              a página (loop/painel.html) — ou leva pra projeto.publicado.evolucao, que mostra a corrida no alto
//   GET  /corrida/widget.js    a peça: <div data-corrida="/corrida"></div> + este script, em qualquer página
//   GET  /corrida/estado       o resumo em JSON
//   GET  /corrida/ao-vivo      o mesmo resumo por SSE, a cada evento (com batida, armadilha do proxy)
//   GET  /evolucao             a tela única: a corrida no alto e a evolução embaixo (loop/evolucao.html), com
//                              /evolucao/arquivos/* (docs/evolucao) e /evolucao/projeto.json — { evolucao: false } desliga
//   POST /corrida/evento       o `loop corrida` manda o DIÁRIO INTEIRO (não só o evento novo): o disco do servidor
//                              pode sumir num deploy no meio da corrida, e o próximo envio refaz tudo sozinho
//
// A chave do POST (cabeçalho x-loop-chave) é `painel.chave` do loop.config.json, ou LOOP_PAINEL_CHAVE (ganha).
// Ela não guarda dinheiro nem dado de ninguém — tudo que passa por aqui é público na página —; só impede que um
// estranho escreva no painel. Sem chave nenhuma, o POST não existe (404) e a página mostra o que veio no deploy.
const fs = require("node:fs");
const path = require("node:path");
const C = require("./corrida");

function lerConfig(raiz) {
  try { return JSON.parse(fs.readFileSync(path.join(raiz, "loop.config.json"), "utf8")); } catch { return {}; }
}
function arquivoDaCorrida(raiz, cfg) {
  return path.join(raiz, ((cfg.projeto || {}).documentos || {}).evolucao || "docs/evolucao", "corrida.json");
}

function montar(app, opcoes = {}) {
  const { raiz = process.cwd(), cfg = lerConfig(raiz), chave = process.env.LOOP_PAINEL_CHAVE || (cfg.painel || {}).chave, agora = () => Date.now() } = opcoes;
  const rota = (cfg.painel || {}).rota || "/corrida";
  let estado = { eventos: [], anteriores: [] };
  try { estado = C.validar(JSON.parse(fs.readFileSync(arquivoDaCorrida(raiz, cfg), "utf8"))) || estado; } catch {}
  const ouvintes = new Set();
  const enviar = (res) => res.write(`event: corrida\ndata: ${JSON.stringify(C.resumo(estado, cfg, agora()))}\n\n`);
  const batida = setInterval(() => { for (const r of ouvintes) r.write(": batida\n\n"); }, 25e3);
  batida.unref?.();
  const vezes = [];

  // UMA tela só: com a página de evolução configurada (projeto.publicado.evolucao), /corrida leva pra ela, que traz a
  // corrida no alto pela peça abaixo; sem ela, a página própria do painel
  // a evolução é servida AQUI (padrão "/evolucao"); com { evolucao: false }, só se o projeto disser onde mora a dele
  const unica = ((cfg.projeto || {}).publicado || {}).evolucao || (opcoes.evolucao === false ? null : "/evolucao");
  app.get(rota, (req, res) => (unica && unica !== rota ? res.redirect(302, unica) : res.sendFile(path.join(__dirname, "painel.html"))));
  app.get(`${rota}/widget.js`, (req, res) => res.type("application/javascript").sendFile(path.join(__dirname, "painel-widget.js")));
  app.get(`${rota}/estado`, (req, res) => res.json(C.resumo(estado, cfg, agora())));
  app.get(`${rota}/ao-vivo`, (req, res) => {
    res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
    res.flushHeaders?.();
    res.write("retry: 3000\n\n");
    enviar(res);
    ouvintes.add(res);
    req.on("close", () => ouvintes.delete(res));
  });
  app.post(`${rota}/evento`, async (req, res) => {
    if (!chave) return res.status(404).json({ erro: "Este painel não recebe eventos: falta a chave (painel.chave no loop.config.json)." });
    if (req.get("x-loop-chave") !== chave) return res.status(401).json({ erro: "Chave do painel errada." });
    const t = agora(); while (vezes.length && t - vezes[0] > 60e3) vezes.shift();
    if (vezes.length >= 120) return res.status(429).json({ erro: "Muitos eventos em um minuto. Espere um pouco." });
    vezes.push(t);
    let corpo = req.body;
    if (!corpo || typeof corpo !== "object" || !Object.keys(corpo).length) {
      // monte o painel ANTES do express.json do app: o diário passa do teto de corpo que um app costuma usar
      corpo = await new Promise((ok) => {
        let txt = "", grande = false;
        req.on("data", (d) => { txt += d; if (txt.length > 500e3) { grande = true; req.destroy(); } });
        req.on("end", () => { try { ok(grande ? null : JSON.parse(txt)); } catch { ok(null); } });
        req.on("error", () => ok(null));
      });
    }
    const novo = C.validar(corpo && corpo.estado);
    if (!novo) return res.status(400).json({ erro: "O diário da corrida veio num formato que este painel não conhece." });
    // um envio atrasado (de antes do último que chegou) não pode desfazer o que já está na tela
    const [a, b] = [novo.atualizado || "", estado.atualizado || ""];
    if (estado.id === novo.id && (a < b || (a === b && novo.eventos.length < estado.eventos.length))) return res.json({ ok: true, ignorado: "mais velho que o que já tenho" });
    estado = novo;
    for (const r of ouvintes) enviar(r);
    res.json({ ok: true });
  });
  // A EVOLUÇÃO (a mesma tela, embaixo da corrida): a página, os arquivos das rodadas e o que é do projeto. Um app que
  // já serve a sua própria pode passar { evolucao: false }.
  if (opcoes.evolucao !== false) {
    const pub = (cfg.projeto || {}).publicado || {};
    const rotaEvo = pub.evolucao || "/evolucao";
    const pasta = path.resolve(raiz, ((cfg.projeto || {}).documentos || {}).evolucao || "docs/evolucao");
    app.get(rotaEvo, (req, res) => res.sendFile(path.join(__dirname, "evolucao.html")));
    app.get(`${rotaEvo}/projeto.json`, (req, res) => res.json({
      nome: (cfg.produto || {}).nome || null, nicho: (cfg.produto || {}).nicho || null, ver: pub.ver || [], ver_texto: pub.ver_texto || null,
      repositorio: (cfg.projeto || {}).repositorio || null, ramo: (cfg.projeto || {}).ramo || "main", documentos: (cfg.projeto || {}).documentos || {},
    }));
    // app.use com prefixo, e não "/arquivos/*": o curinga mudou de sintaxe do Express 4 pro 5, e o prefixo vale nos dois
    app.use(`${rotaEvo}/arquivos`, (req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") return next();
      // só o que mora DENTRO da pasta das rodadas: "../" nunca sai dela
      const rel = decodeURIComponent(req.path.replace(/^\//, ""));
      const f = path.resolve(pasta, rel);
      if (!f.startsWith(pasta + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return res.status(404).json({ erro: "Esse arquivo da evolução não existe." });
      res.sendFile(f);
    });
  }
  return { fechar: () => { clearInterval(batida); for (const r of ouvintes) r.end(); }, estado: () => estado };
}

module.exports = { montar, arquivoDaCorrida };
