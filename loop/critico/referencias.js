"use strict";
// A RÉGUA DE DESIGN é consultada na hora da crítica, nunca escrita à mão por quem é criticado.
// Ela vem de três camadas, nesta ordem (a de baixo completa ou substitui a de cima):
//   1. um PRESET público (material3, apple-hig, wcag22): limites que valem pra qualquer produto;
//   2. um arquivo de DESIGN TOKENS no formato W3C/DTCG (caminho ou URL): o design system de quem usa;
//   3. um arquivo do FIGMA (FIGMA_TOKEN + o id do arquivo): os estilos de texto e cor publicados nele.
// Nada aqui é de barbearia: o nicho entra só se quem usa apontar tokens ou Figma do nicho.

const PRESETS = {
  // Material Design 3: escala tipográfica (px), alvo de toque 48dp, grade de 4dp.
  material3: {
    nome: "Material Design 3",
    alvo_toque_min: 48,
    grade_espaco: 4,
    escala_fonte: [11, 12, 14, 16, 22, 24, 28, 32, 36, 45, 57],
    contraste_min: 4.5,
  },
  // Apple Human Interface Guidelines: Dynamic Type no tamanho padrão, alvo 44pt.
  "apple-hig": {
    nome: "Apple Human Interface Guidelines",
    alvo_toque_min: 44,
    grade_espaco: 4,
    escala_fonte: [11, 12, 13, 15, 16, 17, 20, 22, 28, 34],
    contraste_min: 4.5,
  },
  // WCAG 2.2 AA: só o mínimo legal (alvo 24px, critério 2.5.8). Sem escala de fonte.
  wcag22: { nome: "WCAG 2.2 AA", alvo_toque_min: 24, grade_espaco: null, escala_fonte: null, contraste_min: 4.5 },
};

async function lerJson(origem) {
  if (/^https?:\/\//.test(origem)) {
    const r = await fetch(origem);
    if (!r.ok) throw new Error(`${origem} respondeu ${r.status}`);
    return r.json();
  }
  return JSON.parse(require("node:fs").readFileSync(origem, "utf8"));
}

const emPx = (v) => {
  if (typeof v === "number") return v;
  if (v && typeof v === "object" && "value" in v) return v.unit === "rem" ? v.value * 16 : v.value; // DTCG 2025
  const m = String(v).match(/^(-?[\d.]+)(px|rem)?$/);
  return m ? Number(m[1]) * (m[2] === "rem" ? 16 : 1) : null;
};

// Design tokens no formato W3C/DTCG ($type / $value), que Tokens Studio, Style Dictionary e o próprio
// Figma (Variables > exportar) produzem. Lê tamanhos de fonte, espaçamentos e cores, em qualquer profundidade.
function deTokens(json) {
  const fontes = new Set(), espacos = new Set(), cores = new Set();
  (function andar(no, tipoHerdado) {
    if (!no || typeof no !== "object") return;
    const tipo = no.$type || tipoHerdado;
    if ("$value" in no) {
      const v = no.$value;
      if (tipo === "fontSize" || (tipo === "dimension" && /font/i.test(JSON.stringify(no.$extensions || "")))) { const px = emPx(v); if (px) fontes.add(px); }
      else if (tipo === "dimension" || tipo === "spacing") { const px = emPx(v); if (px) espacos.add(px); }
      else if (tipo === "color" && typeof v === "string") cores.add(v.toLowerCase());
      else if (tipo === "typography" && v && v.fontSize) { const px = emPx(v.fontSize); if (px) fontes.add(px); }
      return;
    }
    for (const [k, filho] of Object.entries(no)) if (!k.startsWith("$")) andar(filho, tipo);
  })(json);
  const out = {};
  if (fontes.size) out.escala_fonte = [...fontes].sort((a, b) => a - b);
  if (espacos.size) out.escala_espaco = [...espacos].sort((a, b) => a - b);
  if (cores.size) out.paleta = [...cores];
  return out;
}

// Figma: estilos de TEXTO e de COR publicados no arquivo (REST, qualquer plano; a API de Variables é só Enterprise).
// CONFERIR: escrito pela documentação pública da API, ainda não rodado contra api.figma.com.
async function deFigma(arquivo, token) {
  const cab = { "X-Figma-Token": token };
  const base = process.env.FIGMA_API_BASE || "https://api.figma.com";
  const estilos = await (await fetch(`${base}/v1/files/${arquivo}/styles`, { headers: cab })).json();
  const lista = estilos?.meta?.styles || [];
  const ids = lista.filter((s) => s.style_type === "TEXT" || s.style_type === "FILL").map((s) => s.node_id);
  if (!ids.length) return {};
  const nos = await (await fetch(`${base}/v1/files/${arquivo}/nodes?ids=${encodeURIComponent(ids.join(","))}`, { headers: cab })).json();
  const fontes = new Set(), cores = new Set();
  const hex = (c) => "#" + [c.r, c.g, c.b].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
  for (const { document: d } of Object.values(nos.nodes || {})) {
    if (d?.style?.fontSize) fontes.add(d.style.fontSize);
    for (const f of d?.fills || []) if (f.type === "SOLID" && f.color) cores.add(hex(f.color));
  }
  const out = {};
  if (fontes.size) out.escala_fonte = [...fontes].sort((a, b) => a - b);
  if (cores.size) out.paleta = [...cores];
  return out;
}

// config: { preset: "material3", tokens: "caminho-ou-url.json", figma: "id-do-arquivo" }
async function carregarReferencia(config = {}) {
  const ref = { ...(PRESETS[config.preset || "material3"] || PRESETS.material3), fontes_consultadas: [config.preset || "material3"] };
  if (config.tokens) {
    try { Object.assign(ref, deTokens(await lerJson(config.tokens))); ref.fontes_consultadas.push("tokens: " + config.tokens); }
    catch (e) { ref.avisos = [...(ref.avisos || []), `não consegui ler os tokens (${e.message})`]; }
  }
  const figma = config.figma || process.env.FIGMA_ARQUIVO;
  if (figma && process.env.FIGMA_TOKEN) {
    try { Object.assign(ref, await deFigma(figma, process.env.FIGMA_TOKEN)); ref.fontes_consultadas.push("figma: " + figma); }
    catch (e) { ref.avisos = [...(ref.avisos || []), `não consegui ler o Figma (${e.message})`]; }
  }
  return ref;
}

// REFERÊNCIA VISUAL: imagens que o Designer põe AO LADO dos prints do app pra criticar o que número não mede
// (hierarquia, o que chama atenção primeiro, densidade). Cada item de config.visuais é:
//   "caminho/local.png" | "https://.../tela.png" | { figma_quadro: "12:34", arquivo?: "id", nome?: "..." }
//   | { site: "https://um-site-de-referencia", nome?: "..." }  ← o print do SITE na largura de celular (ver printDoSite)
//   | { imagem: "https://…/tela.png", nome?: "..." }  ← a imagem de uma tela do produto (direto, ou pelo serviço de print)
// O quadro do Figma é renderizado em PNG pela API (GET /v1/images) na hora: troque o quadro no Figma e a próxima
// crítica já compara com o novo. Devolve as imagens copiadas pra pasta da rodada; o que falhar vira aviso.
// CONFERIR: o /v1/images foi escrito pela documentação pública; testado contra um Figma de mentira.
// O print de um site de referência, na largura de celular. Três caminhos, nesta ordem:
//   1. abrir o site direto no Playwright (precisa da rede liberada pra aquele endereço);
//   2. Microlink (grátis com limite diário, sem chave; a imagem vem de iad.microlink.io);
//   3. mShots, o serviço grátis de print do WordPress (sem chave; a primeira resposta é uma imagem de "gerando",
//      então tenta de novo). Ele RECUSA (403) quem chama de servidor em nuvem — fica de reserva pra quem roda em casa.
// No Node, o fetch só passa pelo proxy do ambiente com NODE_USE_ENV_PROXY=1 (o `npm run evolucao` já liga).
// Os dois serviços aceitam QUALQUER site: liberar os dois na rede basta pra qualquer referência.
// CONFERIR: os formatos de resposta dos dois serviços vieram da documentação, testados contra serviços de mentira.
const LARGURA = 390, ALTURA = 844;
const ehImagem = (ct, bytes) => /image\/(jpe?g|png|webp)/.test(ct || "") && bytes.length > 2000;
async function printDoSite(url, { espera = 3000, tentativas = 6 } = {}) {
  if (!/^https?:\/\//.test(url)) throw new Error("o site precisa começar com http(s)://");
  const erros = [];
  if (process.env.LOOP_PRINT_DIRETO !== "0") {
    try {
      const { chromium } = require("playwright");
      const b = await chromium.launch();
      try {
        const p = await b.newPage({ viewport: { width: LARGURA, height: ALTURA }, isMobile: true, hasTouch: true });
        await p.goto(url, { waitUntil: "load", timeout: 20000 });
        await p.waitForTimeout(1500);
        return { bytes: await p.screenshot({ type: "jpeg", quality: 70 }), origem: `site: ${url}` };
      } finally { await b.close(); }
    } catch (e) { erros.push(`direto: ${e.message.split("\n")[0]}`); }
  }
  const microlink = process.env.MICROLINK_BASE || "https://api.microlink.io";
  try {
    const q = new URLSearchParams({ url, screenshot: "true", meta: "false", "viewport.width": LARGURA, "viewport.height": ALTURA, "viewport.isMobile": "true" });
    const j = await (await fetch(`${microlink}/?${q}`)).json();
    const img = j?.data?.screenshot?.url;
    if (!img) throw new Error(j?.message || "sem screenshot na resposta");
    const r = await fetch(img);
    const bytes = Buffer.from(await r.arrayBuffer());
    if (!ehImagem(r.headers.get("content-type"), bytes)) throw new Error("a imagem não veio");
    return { bytes, origem: `site (via Microlink): ${url}` };
  } catch (e) { erros.push(`Microlink: ${e.message}`); }
  const mshots = process.env.MSHOTS_BASE || "https://s0.wp.com/mshots/v1";
  try {
    for (let i = 0; i < tentativas; i++) {
      const r = await fetch(`${mshots}/${encodeURIComponent(url)}?w=${LARGURA}&h=${ALTURA}&vpw=${LARGURA}&vph=${ALTURA}`);
      const bytes = Buffer.from(await r.arrayBuffer());
      if (r.ok && ehImagem(r.headers.get("content-type"), bytes)) return { bytes, origem: `site (via mShots): ${url}` };
      if (!r.ok) throw new Error(`respondeu ${r.status}`);
      await new Promise((ok) => setTimeout(ok, espera)); // ainda é a imagem de "gerando"
    }
    throw new Error("só devolveu a imagem de espera");
  } catch (e) { erros.push(`mShots: ${e.message}`); }
  throw new Error(erros.join("; "));
}

async function baixarVisuais(config = {}, destino) {
  const fs = require("node:fs"), path = require("node:path");
  const feitos = [], avisos = [];
  let n = 0;
  for (const item of config.visuais || []) {
    n++;
    const nome = (typeof item === "object" && item.nome) || null;
    try {
      let bytes, origem;
      if (typeof item === "object" && item.site) {
        ({ bytes, origem } = await printDoSite(item.site));
      } else if (typeof item === "object" && item.figma_quadro) {
        const arquivo = item.arquivo || config.figma || process.env.FIGMA_ARQUIVO, token = process.env.FIGMA_TOKEN;
        if (!arquivo || !token) throw new Error("falta o arquivo do Figma ou o FIGMA_TOKEN");
        const base = process.env.FIGMA_API_BASE || "https://api.figma.com";
        const r = await (await fetch(`${base}/v1/images/${arquivo}?ids=${encodeURIComponent(item.figma_quadro)}&format=png&scale=2`, { headers: { "X-Figma-Token": token } })).json();
        const url = r?.images?.[item.figma_quadro];
        if (!url) throw new Error(r?.err || "o Figma não devolveu a imagem do quadro");
        bytes = Buffer.from(await (await fetch(url)).arrayBuffer());
        origem = `figma: ${arquivo} / ${item.figma_quadro}`;
      } else if (/^https?:\/\//.test(String(item)) || (typeof item === "object" && item.imagem)) {
        // o endereço de uma IMAGEM de tela (o print que o próprio produto publica). Direto primeiro; se a rede da
        // sessão recusar o host (na nuvem, comum), o serviço de print busca por ela — liberar o Microlink basta
        const url = typeof item === "object" ? item.imagem : item;
        try {
          const r = await fetch(url);
          const b = Buffer.from(await r.arrayBuffer());
          if (!r.ok || !ehImagem(r.headers.get("content-type"), b)) throw new Error(r.ok ? "não veio imagem" : `respondeu ${r.status}`);
          bytes = b; origem = url;
        } catch (e) {
          try { ({ bytes, origem } = await printDoSite(url)); }
          catch (e2) { throw new Error(`direto: ${e.message}; ${e2.message}`); }
        }
      } else if (typeof item === "object" && item.arquivo) { bytes = fs.readFileSync(item.arquivo); origem = item.arquivo;
      } else { bytes = fs.readFileSync(item); origem = item; }
      const ext = bytes[0] === 0xff ? "jpg" : "png";
      const arquivo = `ref-${n}.${ext}`;
      fs.writeFileSync(path.join(destino, arquivo), bytes);
      feitos.push({ arquivo, tela: nome || `Referência ${n}`, origem: item.consulta ? `busca "${item.consulta}" → ${origem}` : origem });
    } catch (e) { avisos.push(`referência visual ${n} não veio (${e.message})`); }
  }
  return { feitos, avisos };
}

module.exports = { PRESETS, carregarReferencia, deTokens, baixarVisuais, printDoSite };
