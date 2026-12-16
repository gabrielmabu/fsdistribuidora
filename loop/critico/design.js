"use strict";
// Mede uma tela ABERTA no Playwright contra a referência. Tudo em números, pra uma proposta de design
// poder prometer "de X pra Y" e ser julgada depois, como a de código.
const fs = require("node:fs");

let AXE = null;
const axe = () => (AXE ??= fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"));

async function medirDesign(page, ref) {
  await page.addScriptTag({ content: axe() });
  const a11y = await page.evaluate(async () => {
    const r = await window.axe.run(document, { resultTypes: ["violations"] });
    return r.violations.map((v) => ({ id: v.id, impacto: v.impact, nos: v.nodes.length }));
  });
  const medidas = await page.evaluate((ref) => {
    const visivel = (el) => { const s = getComputedStyle(el), r = el.getBoundingClientRect(); return s.visibility !== "hidden" && s.display !== "none" && r.width > 0 && r.height > 0; };
    const todos = [...document.querySelectorAll("body *")].filter(visivel);
    // alvos de toque: o que se toca, fora de link no meio de frase (WCAG 2.5.8 também exclui esses)
    const tocaveis = todos.filter((el) => el.matches("button,select,input:not([type=hidden]),textarea,[role=button],a.botao,summary") || (el.matches("a") && getComputedStyle(el).display !== "inline"));
    // radio e checkbox: o alvo de verdade é o <label> dele (tocar no texto marca), então vale o maior dos dois
    const alvo = (el) => {
      const r = el.getBoundingClientRect();
      const l = el.matches("input[type=radio],input[type=checkbox]") && [...(el.labels || [])].find(visivel);
      if (!l) return r;
      const rl = l.getBoundingClientRect();
      return Math.min(rl.width, rl.height) > Math.min(r.width, r.height) ? rl : r;
    };
    const pequenos = tocaveis.filter((el) => { const r = alvo(el); return Math.min(r.width, r.height) < ref.alvo_toque_min; })
      .map((el) => `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""} "${(el.textContent || el.value || "").trim().slice(0, 24)}"`);
    const comTexto = todos.filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
    // texto só pra leitor de tela (o padrão "sr-only": 1px com overflow escondido) não é texto cortado
    const soLeitor = (el) => { const r = el.getBoundingClientRect(); return r.width <= 1 || r.height <= 1; };
    const cortados = comTexto.filter((el) => !soLeitor(el) && el.scrollWidth > el.clientWidth + 1 && /hidden|clip/.test(getComputedStyle(el).overflowX)).length;
    const fontes = [...new Set(comTexto.map((el) => Math.round(parseFloat(getComputedStyle(el).fontSize) * 2) / 2))];
    const foraEscala = ref.escala_fonte ? fontes.filter((f) => !ref.escala_fonte.some((e) => Math.abs(e - f) <= 0.5)) : [];
    const espacos = new Set();
    for (const el of todos) { const s = getComputedStyle(el); for (const p of ["paddingTop", "paddingLeft", "marginTop", "marginBottom", "rowGap", "columnGap"]) { const v = parseFloat(s[p]); if (v > 0) espacos.add(Math.round(v * 10) / 10); } }
    const foraGrade = ref.escala_espaco ? [...espacos].filter((v) => !ref.escala_espaco.some((e) => Math.abs(e - v) <= 0.5))
      : ref.grade_espaco ? [...espacos].filter((v) => Math.abs(v / ref.grade_espaco - Math.round(v / ref.grade_espaco)) > 0.05) : [];
    const norm = (c) => { const m = c.match(/\d+(\.\d+)?/g); return m ? "#" + m.slice(0, 3).map((x) => (+x).toString(16).padStart(2, "0")).join("") : c; };
    const cores = [...new Set(todos.flatMap((el) => { const s = getComputedStyle(el); return [s.color, s.backgroundColor].filter((c) => !/rgba\(0, 0, 0, 0\)/.test(c)).map(norm); }))];
    const foraPaleta = ref.paleta ? cores.filter((c) => !ref.paleta.includes(c)) : [];
    return {
      rolagem_lateral: document.documentElement.scrollWidth > innerWidth + 1,
      alvos_pequenos: pequenos.length, quais_alvos_pequenos: pequenos.slice(0, 8),
      textos_cortados: cortados,
      tamanhos_de_fonte: fontes.length, fontes_fora_da_escala: foraEscala,
      espacos_distintos: espacos.size, espacos_fora_da_grade: foraGrade.length,
      cores_distintas: cores.length, cores_fora_da_paleta: foraPaleta.length,
    };
  }, ref);
  const contraste = a11y.find((v) => v.id === "color-contrast");
  return {
    acessibilidade: a11y.reduce((s, v) => s + v.nos, 0),
    acessibilidade_graves: a11y.filter((v) => v.impacto === "serious" || v.impacto === "critical").reduce((s, v) => s + v.nos, 0),
    quais_acessibilidade: a11y.map((v) => `${v.id} (${v.impacto}, ${v.nos})`),
    contraste_baixo: contraste ? contraste.nos : 0,
    ...medidas,
  };
}

// soma as telas num total que cabe numa linha e num placar
function totalDesign(porTela) {
  const t = { acessibilidade: 0, acessibilidade_graves: 0, contraste_baixo: 0, alvos_pequenos: 0, textos_cortados: 0, telas_com_rolagem_lateral: 0, fontes_fora_da_escala: 0, espacos_fora_da_grade: 0, cores_fora_da_paleta: 0 };
  const fontes = new Set();
  for (const m of Object.values(porTela)) {
    for (const k of ["acessibilidade", "acessibilidade_graves", "contraste_baixo", "alvos_pequenos", "textos_cortados", "espacos_fora_da_grade", "cores_fora_da_paleta"]) t[k] += m[k] || 0;
    if (m.rolagem_lateral) t.telas_com_rolagem_lateral++;
    for (const f of m.fontes_fora_da_escala || []) fontes.add(f);
  }
  t.fontes_fora_da_escala = fontes.size;
  return t;
}

module.exports = { medirDesign, totalDesign };
