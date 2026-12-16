"use strict";
// COMO O LOOP VÊ O APP (contrato 6): sobe o app pelo comando da configuração, espera ele responder, e tira o print
// de cada tela seguindo PASSOS escritos na configuração — nada aqui sabe qual é o app, as rotas ou os dados dele.
//
// loop.config.json → app:
//   iniciar: { comando, ambiente: { PORT: "{porta}", ... }, pronto: "/" }   o app sobe numa porta livre
//   variaveis: { slug: "demo" }                                           usadas como {slug} nos passos
//   aparelhos: { celular: <opções do contexto do Playwright>, ... }
//   telas: [{ arquivo, nome, aparelho, passos, momento_de?, recusar_janela?, espera?, pagina_inteira? }]
//   ATENÇÃO: as telas rodam EM ORDEM, num servidor e num banco só. Um momento que ESCREVE (tocar em "Treinei hoje")
//   muda as telas seguintes — use um registro diferente (outro aluno, outro pedido) em cada momento que escreve.
//
// Passos (um por objeto): { ir: "/url" } · { esperar: "seletor" } · { esperar_que: "expressão JS" } ·
// { tocar: "seletor" } · { tocar_botao: "texto do botão" } · { preencher: [seletor, texto] } · { rolar_ate: "seletor" } ·
// { escolher: [seletor, índice] } · { pausa: ms } · { sem_rede: true } / { com_rede: true } (o aparelho perde/recupera a internet) · { tentar_cada: {variavel, valores}, passos, ate } ·
// datas: {dia}, {dia+1}… (no fuso app.fuso_horas) ·
// { api: { metodo, url, cabecalhos, corpo }, guardar?: { variavel, lista, onde: {campo: "contém"}, pegar, tambem?: {variavel: campo} } }
const { spawn } = require("node:child_process");
const net = require("node:net");

// {dia+N}: a data de daqui a N dias (AAAA-MM-DD) no fuso do app (app.fuso_horas) — o print não pode depender da
// hora em que a rodada roda (à noite "hoje" não tem mais horário livre, e a tela muda sem ninguém mexer no código)
let FUSO = 0;
const diaMais = (n) => new Date(Date.now() + FUSO * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
const trocar = (v, vars) => typeof v === "string" ? v.replace(/\{dia([+-]\d+)?\}/g, (m, n) => diaMais(Number(n || 0))).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m))
  : Array.isArray(v) ? v.map((x) => trocar(x, vars))
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trocar(x, vars)])) : v;

const portaLivre = () => new Promise((ok, erro) => {
  const s = net.createServer().listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => ok(port)); }).on("error", erro);
});

async function subirApp(iniciar, raiz) {
  const porta = await portaLivre();
  const vars = { porta };
  const ambiente = { ...process.env, ...trocar(iniciar.ambiente || {}, vars) };
  const filho = spawn(iniciar.comando, { cwd: raiz, env: ambiente, shell: true, stdio: ["ignore", "pipe", "pipe"], detached: true });
  let saida = "";
  filho.stdout.on("data", (d) => { saida += d; }); filho.stderr.on("data", (d) => { saida += d; });
  const base = `http://127.0.0.1:${porta}`;
  const ate = Date.now() + (iniciar.prazo_ms || 20000);
  for (;;) {
    if (filho.exitCode !== null) throw new Error(`o app saiu antes de responder (${filho.exitCode}): ${saida.slice(-400)}`);
    try { const r = await fetch(base + trocar(iniciar.pronto || "/", vars)); if (r.status < 500) break; } catch {}
    if (Date.now() > ate) { parar(filho); throw new Error(`o app não respondeu em ${base} a tempo: ${saida.slice(-400)}`); }
    await new Promise((r) => setTimeout(r, 200));
  }
  return { base, porta, parar: () => parar(filho) };
}
function parar(filho) { try { process.kill(-filho.pid, "SIGTERM"); } catch { try { filho.kill("SIGTERM"); } catch {} } }

async function passo(p, s, vars, base) {
  const t = (x) => trocar(x, vars);
  const prazo = { timeout: 8000 };
  if (s.ir !== undefined) return p.goto(base + t(s.ir));
  if (s.esperar) return p.waitForSelector(t(s.esperar), prazo);
  if (s.esperar_que) return p.waitForFunction(t(s.esperar_que), null, prazo);
  // tocar também tem prazo: esperar 30 s (o padrão do Playwright) por um botão que não vem só atrasa a rodada
  if (s.tocar) return p.click(t(s.tocar), prazo);
  if (s.tocar_botao) return p.getByRole("button", { name: t(s.tocar_botao) }).first().click(prazo);
  // { rolar_ate: "seletor" } — o print de um momento que mora no fim da página, sem precisar da página inteira
  if (s.rolar_ate) return p.locator(t(s.rolar_ate)).first().scrollIntoViewIfNeeded(prazo);
  if (s.preencher) return p.fill(t(s.preencher[0]), t(s.preencher[1]));
  if (s.escolher) return p.selectOption(t(s.escolher[0]), { index: s.escolher[1] });
  if (s.pausa) return p.waitForTimeout(s.pausa);
  // { sem_rede: true } / { com_rede: true } — o estado que só existe sem internet (o aviso "Sem conexão") também sai no print
  if (s.sem_rede) return p.context().setOffline(true);
  if (s.com_rede) return p.context().setOffline(false);
  // { tentar_cada: { variavel, valores: [...] }, passos: [...], ate: "seletor" } — repete os passos com cada valor
  // até o seletor aparecer (ex.: o primeiro dia que tem horário livre)
  if (s.tentar_cada) {
    for (const valor of s.tentar_cada.valores) {
      vars[s.tentar_cada.variavel] = t(valor);
      for (const q of s.passos || []) await passo(p, q, vars, base);
      if (await p.waitForSelector(t(s.ate), { timeout: s.prazo_ms || 1500 }).then(() => true, () => false)) return;
    }
    throw new Error(`nenhum valor fez aparecer ${s.ate}`);
  }
  if (s.api) {
    const a = t(s.api);
    const r = await fetch(base + a.url, { method: a.metodo || "GET", headers: { "Content-Type": "application/json", ...(a.cabecalhos || {}) }, body: a.corpo === undefined ? undefined : JSON.stringify(a.corpo) });
    const j = await r.json().catch(() => null);
    if (s.guardar) {
      const g = s.guardar;
      const lista = g.lista ? g.lista.split(".").reduce((o, k) => o?.[k], j) : [j];
      const achado = (lista || []).find((x) => Object.entries(t(g.onde || {})).every(([k, v]) => String(x?.[k] ?? "").includes(v)));
      if (!achado) throw new Error(`a API não trouxe o que o passo procurava (${JSON.stringify(g.onde)})`);
      vars[g.variavel] = achado[g.pegar];
      for (const [v, campo] of Object.entries(g.tambem || {})) vars[v] = achado[campo]; // guardar?: { tambem: { variavel: campo } } — mais de um campo da mesma resposta
    }
    return;
  }
  throw new Error(`passo desconhecido: ${JSON.stringify(s)}`);
}

// Devolve [{arquivo, tela, tela_base?, momento?, nota?}]. medir(page, nome) é chamado nas telas que não são momento.
async function capturar({ app, raiz, destino, medir }) {
  if (!app?.iniciar || !Array.isArray(app.telas)) throw new Error("loop.config.json não tem app.iniciar e app.telas — o loop não sabe como ver este app");
  const path = require("node:path");
  const { chromium } = require("playwright");
  FUSO = app.fuso_horas || 0;
  const servidor = await subirApp(app.iniciar, raiz);
  const browser = await chromium.launch();
  const feitos = [];
  try {
    for (const tela of app.telas) {
      const vars = { ...(app.variaveis || {}), porta: servidor.porta };
      const ctx = await browser.newContext((app.aparelhos || {})[tela.aparelho] || {});
      const p = await ctx.newPage();
      // janela do navegador (confirm/alert) não sai no print: quem diz que ela apareceu é a anotação
      const janelas = [];
      p.on("dialog", (d) => { janelas.push(d.message()); return tela.recusar_janela ? d.dismiss() : d.accept(); });
      try {
        for (const s of tela.passos || []) await passo(p, s, vars, servidor.base);
        await p.waitForTimeout(tela.espera ?? 600);
        await p.screenshot({ path: path.join(destino, tela.arquivo), type: "jpeg", quality: 62, fullPage: !!tela.pagina_inteira });
        const momento = tela.momento_de ? { tela_base: tela.momento_de, momento: true, nota: janelas.length ? `o app abriu uma janela do navegador: «${janelas.join(" / ")}»` : "nenhuma janela do navegador apareceu" } : {};
        feitos.push({ arquivo: tela.arquivo, tela: tela.nome, ...momento });
        if (medir && !tela.momento_de) { try { await medir(p, tela.nome); } catch (e) { console.log(`não medi o design de ${tela.nome}: ${e.message}`); } }
      } catch (e) { console.log(`não consegui o print de ${tela.nome}: ${e.message}`); }
      await ctx.close();
    }
  } finally { await browser.close(); servidor.parar(); }
  return feitos;
}

module.exports = { capturar, subirApp, trocar };
