// Registro da evolução: tira os prints das telas principais e guarda o que a rodada identificou e
// implementou, em docs/evolucao/<data>-<papel>/. Depois refaz o índice (indice.json e README.md), que o
// app mostra em /evolucao e o GitHub mostra na pasta.
//
// Uso (no fim de toda rodada, antes do commit):
//   npm run evolucao -- --papel Dev --titulo "Espera em horas" \
//     --identificado "a espera dizia 'uns 150 minutos'" \
//     --implementado "a espera passa a ser dita em horas acima de 60 min | teste da frase" \
//     --pra-ver "<a tela e o toque que mostram a mudança>"
// Vários itens no mesmo campo: separe com " | ".
//
// Opções só pra refazer rodadas antigas: --raiz <pasta de um checkout antigo> --commit <hash> --data <ISO>.
// Só o índice, sem prints: npm run evolucao -- --so-indice
const fs = require("node:fs");
const path = require("node:path");
// onde as rodadas são guardadas: loop.config.json → projeto.documentos.evolucao (padrão docs/evolucao)
function pastaDasRodadas(raiz) { try { return JSON.parse(require("node:fs").readFileSync(path.join(raiz, "loop.config.json"), "utf8")).projeto?.documentos?.evolucao || "docs/evolucao"; } catch { return "docs/evolucao"; } }

const RAIZ_REPO = process.cwd(); // o projeto é onde o loop roda (a pasta loop/ pode morar em qualquer lugar)
const PASTA = path.join(RAIZ_REPO, pastaDasRodadas(RAIZ_REPO));

// ── O QUE MUDOU NA RODADA ──────────────────────────────────────────────────────────────────────────────
// A página da evolução mostra a MUDANÇA, não a foto de tudo: só as telas que mudaram desde a rodada anterior, e o
// código que entrou e saiu (+ verde / − vermelho). Arquivos gerados (docs/evolucao, package-lock) ficam de fora.
const { execFileSync } = require("node:child_process");
const { mesmaTela } = require("./imagem.js");
const FORA_DO_DIFF = [":(exclude)docs/evolucao", ":(exclude)package-lock.json"];
const MAX_LINHAS_DIFF = 1500;
const git = (...a) => execFileSync("git", a, { cwd: RAIZ_REPO, encoding: "utf8", maxBuffer: 64 << 20 });

// de: "trabalho" (o que ainda não foi commitado — a rodada que está sendo registrada) ou um commit já feito
function diffDoCodigo(de) {
  let numstat, patch;
  if (de === "trabalho") {
    // repositório ainda sem commit nenhum: compara com a árvore vazia (tudo é novo), nunca estoura
    let base = "HEAD"; try { git("rev-parse", "--verify", "-q", "HEAD"); } catch { base = "4b825dc642cb6eb9a060e54bf8d69288fbee4904"; }
    numstat = git("diff", base, "--numstat", "--", ".", ...FORA_DO_DIFF);
    patch = git("diff", base, "--", ".", ...FORA_DO_DIFF);
    // arquivo novo, ainda fora do git, também é mudança: entra inteiro como linhas acrescentadas
    for (const f of git("ls-files", "--others", "--exclude-standard", "--", ".", ...FORA_DO_DIFF).split("\n").filter(Boolean)) {
      let txt = ""; try { txt = fs.readFileSync(path.join(RAIZ_REPO, f), "utf8"); } catch { continue; }
      const linhas = txt.replace(/\n$/, "").split("\n");
      numstat += `${linhas.length}\t0\t${f}\n`;
      patch += `diff --git a/${f} b/${f}\nnew file\n--- /dev/null\n+++ b/${f}\n@@ -0,0 +1,${linhas.length} @@\n` + linhas.map((l) => "+" + l).join("\n") + "\n";
    }
  } else {
    numstat = git("show", "--numstat", "--format=", de, "--", ".", ...FORA_DO_DIFF);
    patch = git("show", "--format=", de, "--", ".", ...FORA_DO_DIFF);
  }
  const arquivos = numstat.split("\n").filter(Boolean).map((l) => { const [m, n, f] = l.split("\t"); return { arquivo: f, mais: m === "-" ? 0 : +m, menos: n === "-" ? 0 : +n }; });
  const linhas = patch.split("\n");
  return {
    arquivos, mais: arquivos.reduce((x, a) => x + a.mais, 0), menos: arquivos.reduce((x, a) => x + a.menos, 0),
    patch: linhas.slice(0, MAX_LINHAS_DIFF).join("\n"), cortado: linhas.length > MAX_LINHAS_DIFF,
  };
}
function guardarDiff(destino, d) {
  if (d.patch.trim()) fs.writeFileSync(path.join(destino, "mudancas.diff"), d.patch + (d.cortado ? "\n… (cortado: o resto está no commit)\n" : ""));
  return { mais: d.mais, menos: d.menos, arquivos: d.arquivos, cortado: d.cortado, tem_patch: !!d.patch.trim() };
}

// Duas imagens são "a mesma tela" quando nenhum bloco mudou de verdade (ver imagem.js). A comparação roda no
// Chromium que já está aí (canvas), sem biblioteca de imagem nova.
async function mesmaImagem(pagina, a, b) {
  const url = (f) => "data:image/jpeg;base64," + fs.readFileSync(f).toString("base64");
  return pagina.evaluate(async ([ua, ub, fonte]) => {
    const carregar = (u) => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = u; });
    const [ia, ib] = await Promise.all([carregar(ua), carregar(ub)]);
    if (ia.width !== ib.width || ia.height !== ib.height) return false;
    const dados = (i) => { const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d"); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height).data; };
    const da = dados(ia), db = dados(ib);
    return new Function("return " + fonte)()(da, db, ia.width, ia.height);
  }, [url(a), url(b), mesmaTela.toString()]);
}

// Marca cada print da rodada como mudou / igual à rodada anterior. Print igual SAI do disco e a rodada aponta pra
// imagem que já existe (caminho): o repositório deixa de guardar a mesma tela 50 vezes.
async function marcarTelasQueMudaram(id, prints, anteriores) {
  const { chromium } = require("playwright");
  const b = await chromium.launch();
  const pagina = await b.newPage();
  try {
    for (const p of prints) {
      p.caminho = `${id}/${p.arquivo}`;
      const antes = anteriores.flatMap((r) => (r.prints || []).filter((x) => x.tela === p.tela).map((x) => x.caminho || `${r.pasta}/${x.arquivo}`))[0];
      if (!antes || !fs.existsSync(path.join(PASTA, antes))) { p.mudou = "nova"; continue; }
      let igual = false;
      try { igual = await mesmaImagem(pagina, path.join(PASTA, p.caminho), path.join(PASTA, antes)); } catch {}
      if (igual) { fs.unlinkSync(path.join(PASTA, p.caminho)); p.caminho = antes; p.mudou = false; } else p.mudou = true;
    }
  } finally { await b.close(); }
  return prints;
}

function lerRodadas() {
  return fs.readdirSync(PASTA, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(PASTA, d.name, "rodada.json")))
    .map((d) => ({ pasta: d.name, ...JSON.parse(fs.readFileSync(path.join(PASTA, d.name, "rodada.json"), "utf8")) }))
    .sort((a, b) => (a.data || "").localeCompare(b.data || ""));
}

// Uma vez, pras rodadas antigas: o diff vem do commit que trouxe a pasta delas, e as telas são comparadas em ordem.
async function refazerMudancas() {
  const rodadas = lerRodadas();
  for (let i = 0; i < rodadas.length; i++) {
    const r = rodadas[i];
    const f = path.join(PASTA, r.pasta, "rodada.json");
    const salvo = JSON.parse(fs.readFileSync(f, "utf8"));
    let c = ""; try { c = git("log", "--diff-filter=A", "--format=%h", "-1", "--", `docs/evolucao/${r.pasta}/rodada.json`).trim(); } catch {}
    if (c) salvo.diff = guardarDiff(path.join(PASTA, r.pasta), diffDoCodigo(c));
    if (salvo.prints?.length && !salvo.prints.some((p) => p.caminho)) salvo.prints = await marcarTelasQueMudaram(r.pasta, salvo.prints, rodadas.slice(0, i).reverse());
    fs.writeFileSync(f, JSON.stringify(salvo, null, 2) + "\n");
    rodadas[i] = { pasta: r.pasta, ...salvo };
    console.log(`${r.pasta}: +${salvo.diff?.mais ?? "?"} −${salvo.diff?.menos ?? "?"} · telas que mudaram: ${(salvo.prints || []).filter((p) => p.mudou).map((p) => p.tela).join(", ") || "nenhuma"}`);
  }
  refazerIndice();
}

function args() {
  const a = {}; const v = process.argv.slice(2);
  for (let i = 0; i < v.length; i++) {
    if (!v[i].startsWith("--")) continue;
    const k = v[i].slice(2);
    if (v[i + 1] === undefined || v[i + 1].startsWith("--")) a[k] = true; else a[k] = v[++i];
  }
  return a;
}
const lista = (s) => (typeof s === "string" ? s.split(" | ").map((x) => x.trim()).filter(Boolean) : []);

function horaBR(iso) {
  const d = new Date(new Date(iso).getTime() - 3 * 3600e3);
  return d.toISOString().slice(0, 16).replace("T", " ");
}


// A saúde do código e os prints das telas vêm do MOTOR DO LOOP, pela configuração (loop.config.json → saude e app):
// este script não sabe qual é o app, quais são as rotas nem os dados de demonstração (contrato 6 do PROTOCOLO).
const lerConfig = () => { try { return JSON.parse(fs.readFileSync(path.join(RAIZ_REPO, "loop.config.json"), "utf8")); } catch { return {}; } };
const medirSaude = (raiz) => require(path.join(__dirname, "saude.js")).medirSaude(raiz, lerConfig().saude);
// as capacidades do ramo (o estudo em produto.capacidades) contra os testes: a régua de produto (capacidades.js)
const medirProduto = (raiz) => require(path.join(__dirname, "capacidades.js")).medirCapacidades(raiz, lerConfig());
// o front contra a guia web (front.js): o legacy-scan nas pastas do app que vão pro navegador
const medirFront = (raiz) => require(path.join(__dirname, "front.js")).medirFront(raiz, lerConfig());
async function tirarPrints(raiz, destino, design) {
  const { capturar } = require(path.join(__dirname, "captura.js"));
  const { medirDesign } = require(path.join(__dirname, "critico", "design.js"));
  return capturar({ app: lerConfig().app, raiz, destino, medir: design ? async (p, nome) => { design.por_tela[nome] = await medirDesign(p, design.referencia); } : null });
}

// As mesas do escritório: quem é cada papel, quantas rodadas fez, a última, e o placar de quem é julgado.
const MESAS = [
  ["Dono", "O que o dono pediu, feito na conversa com ele (Montagem entra aqui)."],
  ["Dev", "Entrega a mudança da rodada: o pedido do dono, um defeito ou o primeiro da prioridade alta."],
  ["Teste", "Tenta quebrar o que a rodada mudou e abre defeito com o passo a passo."],
  ["Produto", "Pesquisa o que falta no produto e põe no backlog com o critério de pronto."],
  ["Arquiteto", "De 6 em 6 horas: mede a saúde do código, propõe uma mudança com número prometido e é julgado."],
  ["Juiz", "Cego: responde a biblioteca de padrões só com os prints (sem saber o que foi proposto). É por ele que o placar julga o Designer."],
  ["Designer", "De 6 em 6 horas: critica as telas contra uma régua de fora (guia público, tokens ou Figma) e é julgado."],
];
// "Dev + Teste": a rodada conta pras DUAS mesas (o apoio da hora é trabalho de verdade e tem que aparecer)
function mesasDe(papel) { return [...new Set(String(papel || "").split(/\s*\+\s*/).map(mesaDe))]; }
function mesaDe(papel) {
  const p = String(papel || "").toLowerCase().trim();
  if (p.startsWith("montagem") || p.startsWith("dono")) return "Dono";
  if (p.startsWith("teste") || p.includes("qa")) return "Teste";
  return MESAS.find(([m]) => p.startsWith(m.toLowerCase()))?.[0] || "Dev";
}
function lerPlacar() {
  const out = {};
  let txt = ""; try { txt = fs.readFileSync(path.join(RAIZ_REPO, "docs", "decisoes", "placar.md"), "utf8"); } catch { return out; }
  let secao = null;
  for (const linha of txt.split("\n")) {
    const h = linha.match(/^##\s+(Arquiteto|Designer)/); if (h) { secao = h[1]; out[secao] = {}; continue; }
    if (/^##\s/.test(linha)) { secao = null; continue; }
    const m = secao && linha.match(/^\|\s*([^|]+?)\s*\|\s*(\d+)/);
    if (!m) continue;
    const k = m[1].toLowerCase();
    const chave = k.startsWith("rodadas de entrega") ? "entregas_gastas" : k.startsWith("rodadas") ? "rodadas" : k.startsWith("propostas") ? "propostas"
      : k.includes("nada a propor") ? "nada_a_propor" : k.startsWith("acertou") ? "acertou" : k.startsWith("cumpriu em parte") ? "em_parte" : k.startsWith("não mexeu") ? "nao_mexeu" : k.startsWith("piorou") ? "piorou" : null;
    if (chave) out[secao][chave] = Number(m[2]);
  }
  return out;
}
function montarEscritorio(rodadas) {
  const placar = lerPlacar();
  return {
    atualizado: new Date().toISOString(),
    mesas: MESAS.map(([papel, faz]) => {
      // o juiz não tem rodada própria: ele trabalha DENTRO da rodada de Designer, e é lá que a resposta dele mora
      const minhas = papel === "Juiz" ? rodadas.filter((r) => r.design?.juiz) : rodadas.filter((r) => mesasDe(r.papel).includes(papel));
      const u = minhas[0];
      return { papel, faz, rodadas: minhas.length, pastas: minhas.map((r) => r.pasta),
        ultima: u ? { titulo: papel === "Juiz" ? `${u.design.juiz.nao_atende} itens não atendem` + (u.design.juiz.nao_se_ve ? `, ${u.design.juiz.nao_se_ve} não dá pra ver` : "") : u.titulo, data: u.design?.juiz?.quando && papel === "Juiz" ? u.design.juiz.quando : u.data, pasta: u.pasta, print: u.prints?.[0]?.arquivo || null } : null,
        ...(papel === "Juiz" ? { historico: minhas.map((r) => ({ data: r.data, nao_atende: r.design.juiz.nao_atende, nao_se_ve: r.design.juiz.nao_se_ve || 0 })) } : {}),
        placar: placar[papel] || null };
    }),
  };
}

const resumoDesign = (t) => `${t.acessibilidade} problemas de acessibilidade (${t.acessibilidade_graves} graves, ${t.contraste_baixo} de contraste) · ${t.alvos_pequenos} alvos de toque pequenos · ${t.textos_cortados} textos cortados · ${t.telas_com_rolagem_lateral} telas rolando de lado · ${t.fontes_fora_da_escala} tamanhos de letra fora da escala · ${t.espacos_fora_da_grade} espaços fora da grade`;

function refazerIndice() {
  fs.mkdirSync(PASTA, { recursive: true });
  const rodadas = fs.readdirSync(PASTA, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(PASTA, d.name, "rodada.json")))
    .map((d) => ({ pasta: d.name, ...JSON.parse(fs.readFileSync(path.join(PASTA, d.name, "rodada.json"), "utf8")) }))
    .sort((a, b) => (b.data || "").localeCompare(a.data || ""));
  fs.writeFileSync(path.join(PASTA, "indice.json"), JSON.stringify(rodadas, null, 2) + "\n");
  const md = ["# A evolução da Fila Viva", "",
    "Uma seção por rodada, a mais nova em cima: o que foi identificado, o que foi implementado e os prints",
    "das telas principais naquela versão. No app: `/evolucao`. Gerado por `npm run evolucao` — não edite à mão.", ""];
  for (const r of rodadas) {
    md.push(`## ${horaBR(r.data)} — ${r.papel}: ${r.titulo}`, "");
    if (r.commit) md.push(`Commit \`${r.commit}\``, "");
    if (r.identificado?.length) md.push("**Identificado**", "", ...r.identificado.map((x) => `- ${x}`), "");
    if (r.implementado?.length) md.push("**Implementado**", "", ...r.implementado.map((x) => `- ${x}`), "");
    if (r.pra_ver) md.push(`**Pra ver no app:** ${r.pra_ver}`, "");
    if (r.design?.total) md.push(`**Design (régua: ${r.design.referencia?.nome || "?"}):** ${resumoDesign(r.design.total)}`, "");
    if (r.saude) md.push(`**Saúde do código:** ${r.saude.linhas_total} linhas · maior arquivo ${r.saude.maior_arquivo} · ${r.saude.testes_servidor} testes do servidor · ${r.saude.conferencias_navegador} conferências no navegador · ${r.saude.rotas_api} rotas (${r.saude.rotas_sem_teste_aparente} sem teste aparente)`, "");
    if (r.diff) md.push(`**Código:** +${r.diff.mais} −${r.diff.menos} em ${r.diff.arquivos.length} arquivo(s)` + (r.diff.tem_patch ? ` ([o que mudou](${r.pasta}/mudancas.diff))` : ""), "");
    const mostrar = (r.prints || []).filter((p) => p.mudou !== false);
    if (mostrar.length) md.push(mostrar.map((p) => `<img src="${p.caminho || `${r.pasta}/${p.arquivo}`}" width="160" alt="${p.tela}">`).join(" "), "");
  }
  fs.writeFileSync(path.join(PASTA, "README.md"), md.join("\n"));
  fs.writeFileSync(path.join(PASTA, "escritorio.json"), JSON.stringify(montarEscritorio(rodadas), null, 2) + "\n");
  console.log(`índice refeito: ${rodadas.length} rodada(s)`);
  // a mesma tela como página estática (GitHub Pages): falhar aqui é aviso, nunca derruba o registro da rodada
  try { require("./site").gerarSite(RAIZ_REPO); } catch (e) { console.warn(`aviso: site estático não refeito (${e.message})`); }
}

// A pasta de uma rodada já gravada: aceita o nome ("2026-12-14-1543-dev") ou o caminho, relativo à raiz ou não
// ("docs/evolucao/2026-12-14-1543-dev", como o `loop juiz` usa). Sem ela, uma frase — nunca o erro do Node.
function rodadaGravada(x) {
  const candidatos = [path.resolve(RAIZ_REPO, x), path.resolve(x), path.join(PASTA, path.basename(String(x)))];
  const f = candidatos.map((c) => path.join(c, "rodada.json")).find((c) => fs.existsSync(c));
  if (!f) { console.error(`não achei a rodada "${x}": passe o nome de uma pasta de ${path.relative(RAIZ_REPO, PASTA) || "."} (ex.: 2026-12-14-1543-dev)`); process.exit(2); }
  return f;
}

(async () => {
  const a = args();
  if (a["so-indice"]) return refazerIndice();
  if (a["refazer-mudancas"]) return refazerMudancas();
  // Só os TEXTOS de uma rodada já gravada (os números, prints e juiz ficam): npm run evolucao -- --textos <pasta>
  // --titulo "…" --identificado "…" --implementado "…" --pra-ver "…" — pra quem gravou a pasta antes de terminar.
  if (typeof a.textos === "string") {
    const f = rodadaGravada(a.textos);
    const r = JSON.parse(fs.readFileSync(f, "utf8"));
    if (typeof a.titulo === "string") r.titulo = a.titulo;
    if (typeof a.identificado === "string") r.identificado = lista(a.identificado);
    if (typeof a.implementado === "string") r.implementado = lista(a.implementado);
    if (typeof a["pra-ver"] === "string") r.pra_ver = a["pra-ver"];
    if (typeof a.commit === "string") r.commit = a.commit;
    fs.writeFileSync(f, JSON.stringify(r, null, 2) + "\n");
    return refazerIndice();
  }
  if (a["medir-pasta"]) { // refaz só a saúde de uma rodada já guardada (pra rodadas antigas)
    const f = rodadaGravada(a["medir-pasta"]);
    const r = JSON.parse(fs.readFileSync(f, "utf8"));
    r.saude = medirSaude(a.raiz ? path.resolve(a.raiz) : RAIZ_REPO);
    r.produto = medirProduto(a.raiz ? path.resolve(a.raiz) : RAIZ_REPO);
    r.front = medirFront(a.raiz ? path.resolve(a.raiz) : RAIZ_REPO);
    fs.writeFileSync(f, JSON.stringify(r, null, 2) + "\n");
    return refazerIndice();
  }
  if (!a.papel || !a.titulo) {
    console.error('Faltou --papel e --titulo. Ex.: npm run evolucao -- --papel Dev --titulo "Espera em horas" --implementado "..."');
    process.exit(1);
  }
  const data = a.data || new Date().toISOString();
  const id = horaBR(data).replace(/[ :]/g, "-").replace(/-(\d\d)$/, "$1") + "-" + String(a.papel).split("+")[0].toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
  const destino = path.join(PASTA, id);
  fs.mkdirSync(destino, { recursive: true });
  const { carregarReferencia } = require(path.join(__dirname, "critico", "referencias.js"));
  const { totalDesign } = require(path.join(__dirname, "critico", "design.js"));
  const config = lerConfig();
  const design = { referencia: await carregarReferencia(config.design || {}), por_tela: {} };
  const prints = await tirarPrints(a.raiz ? path.resolve(a.raiz) : RAIZ_REPO, destino, design);
  const anteriores = lerRodadas().filter((r) => r.pasta !== id).reverse();
  await marcarTelasQueMudaram(id, prints, anteriores);
  const diff = a.raiz ? null : guardarDiff(destino, diffDoCodigo("trabalho"));
  design.total = totalDesign(design.por_tela);
  // a biblioteca de padrões (dentro da ferramenta, sem rede): o que conferir em cada tela, pela TAREFA dela
  const { padraoDe } = require(path.join(__dirname, "padroes.js"));
  design.padroes = {};
  // --nao-atende "Painel do prestador: 5 | Marcar horário: 1": a resposta do Designer à biblioteca, guardada como
  // NÚMERO por tela — é o que a próxima proposta promete baixar e o que o veredito compara.
  const naoAtende = {};
  for (const par of lista(a["nao-atende"])) { const m = par.match(/^(.+?):\s*(\d+)$/); if (m) naoAtende[m[1].trim()] = Number(m[2]); }
  if (Object.keys(naoAtende).length) { design.padroes_nao_atende = naoAtende; design.total.padroes_nao_atende = Object.values(naoAtende).reduce((x, y) => x + y, 0); }
  // design.acabamento (opcional): um tipo da biblioteca que vale pra TODA tela, somado aos itens da tarefa dela
  const acab = (config.design || {}).acabamento ? padraoDe(config.design.acabamento) : null;
  for (const [tela, tipo] of Object.entries((config.design || {}).telas || {})) {
    const pd = tipo ? padraoDe(tipo) : null;
    if (pd) design.padroes[tela] = acab ? { nome: `${pd.nome} + ${acab.nome}`, itens: [...pd.itens, ...acab.itens] } : pd;
    // tarefa que a biblioteca ainda não tem (null): só o acabamento — cobrar itens de outra tarefa seria julgar errado
    else if (acab) design.padroes[tela] = acab;
  }
  const { baixarVisuais } = require(path.join(__dirname, "critico", "referencias.js"));
  const daRodada = []; // nenhuma referência escolhida na mão: quem escolhe é a busca do código (design.busca)
  // Na rodada de Designer, o CÓDIGO busca as referências na web pela tarefa de cada tela (design.busca).
  // Só nela: o serviço de print grátis tem teto diário, e as outras rodadas não comparam nada.
  const ehDesigner = /(^|\+)\s*designer/i.test(String(a.papel)) || a["com-referencias"];
  let daBusca = { itens: [], avisos: [] };
  if (ehDesigner && (config.design || {}).busca) {
    const { referenciasDaWeb } = require(path.join(__dirname, "critico", "busca.js"));
    daBusca = await referenciasDaWeb(config.design.busca);
  }
  daRodada.push(...daBusca.itens);
  // as referências (as do dono e as que o código buscou) só são guardadas na rodada de Designer, que é quem compara
  const vis = await baixarVisuais({ ...(config.design || {}), visuais: ehDesigner ? [...((config.design || {}).visuais || []), ...daRodada] : [] }, destino);
  design.referencias_visuais = vis.feitos;
  vis.avisos.push(...daBusca.avisos);
  if (vis.avisos.length) design.referencia.avisos = [...(design.referencia.avisos || []), ...vis.avisos];
  let commit = a.commit || null;
  if (!commit) { try { commit = require("node:child_process").execSync("git rev-parse --short HEAD", { cwd: RAIZ_REPO }).toString().trim() + " (a rodada sobe no commit seguinte)"; } catch {} }
  const rodada = {
    diff,
    data, papel: a.papel, titulo: a.titulo, commit,
    identificado: lista(a.identificado), implementado: lista(a.implementado),
    pra_ver: typeof a["pra-ver"] === "string" ? a["pra-ver"] : null, prints,
    saude: medirSaude(a.raiz ? path.resolve(a.raiz) : RAIZ_REPO),
    produto: medirProduto(a.raiz ? path.resolve(a.raiz) : RAIZ_REPO),
    front: medirFront(a.raiz ? path.resolve(a.raiz) : RAIZ_REPO),
    design,
  };
  fs.writeFileSync(path.join(destino, "rodada.json"), JSON.stringify(rodada, null, 2) + "\n");
  console.log(`rodada guardada em docs/evolucao/${id} com ${prints.length} print(s)`);
  refazerIndice();
})().catch((e) => { console.error(e); process.exit(1); });
