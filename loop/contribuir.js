"use strict";
// loop contribuir atritos | nicho [--enviar]
//
// O LOOP É UMA WIKIPÉDIA DE MOTOR: quem roda ele num nicho devolve o que aprendeu pro repositório do loop.
//   atritos  o que travou, faltou ou quebrou (docs/decisoes/atritos-do-loop.md — as linhas que ainda não foram)
//   nicho    o ponto de partida do nicho, pro próximo que ligar o loop nele começar daqui (nichos/<nicho>/):
//            a decisão de montagem (pra quem é, as tarefas, o que NÃO é), o backlog sem os [x] e a busca de design
//
// SEM CHAVE: o padrão é um LINK pronto pra abrir a sugestão no GitHub (issue com título, texto e rótulo já
// preenchidos) — quem tem a conta toca, confere e envia; dá pra fazer do celular. Com `--enviar` e o `gh` logado
// com acesso ao repositório do loop, a issue sai direto. Quem decide se entra é a revisão do repositório do loop
// (CONTRIBUINDO.md), nunca quem mandou.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const UPSTREAM_PADRAO = "gabrielmabu/loop";
const MAX_URL = 7000; // o GitHub recusa endereço muito longo: o texto é cortado e o link diz que foi

const lerConfig = (raiz) => { try { return JSON.parse(fs.readFileSync(path.join(raiz, "loop.config.json"), "utf8")); } catch { return {}; } };
const slug = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// segredo não sai daqui de jeito nenhum: a chave do painel e qualquer coisa com cara de token vira <tirado>
function semSegredos(txt) {
  return String(txt)
    .replace(/("chave"\s*:\s*)"[^"]*"/g, '$1"<gerada pelo init>"')
    .replace(/\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{30,})\b/g, "<tirado>");
}

const ARQ_ATRITOS = "docs/decisoes/atritos-do-loop.md";
const ARQ_ENVIADOS = "docs/decisoes/.contribuido.json";

function atritosNovos(raiz, todosDeNovo = false) {
  let txt = ""; try { txt = fs.readFileSync(path.join(raiz, ARQ_ATRITOS), "utf8"); } catch { return { itens: [], todos: [] }; }
  const todos = txt.split("\n").filter((l) => /^\s*[-*]\s+\S/.test(l) || /^\s*\d+\.\s+\S/.test(l)).map((l) => l.trim());
  let enviados = []; try { enviados = JSON.parse(fs.readFileSync(path.join(raiz, ARQ_ENVIADOS), "utf8")).atritos || []; } catch {}
  if (todosDeNovo) enviados = [];
  return { itens: todos.filter((l) => !enviados.includes(l)), todos };
}

function montarAtritos(raiz, cfg, todosDeNovo) {
  const { itens } = atritosNovos(raiz, todosDeNovo);
  if (!itens.length) return null;
  const nicho = (cfg.produto || {}).nicho || "?";
  const s = { titulo: `Atritos do loop num app de ${nicho} (${itens.length})`, rotulo: "atrito", itens, nicho, versao: versaoDoMotor(raiz) };
  s.corpo = corpoDosAtritos(s, itens);
  return s;
}
const corpoDosAtritos = (s, itens) => semSegredos([`Rodando o loop num app de **${s.nicho}**, estes pontos travaram, faltaram ou obrigaram a adivinhar:`, "",
  ...itens, "", `Versão do motor: ${s.versao}.`, "", "_Mandado por `loop contribuir atritos`._"].join("\n"));

function montarNicho(raiz, cfg) {
  const nicho = (cfg.produto || {}).nicho;
  if (!nicho) return null;
  const dec = path.join(raiz, (cfg.projeto?.documentos || {}).decisoes || "docs/decisoes");
  let montagem = ""; try { const f = fs.readdirSync(dec).filter((n) => /montagem/i.test(n)).sort()[0]; if (f) montagem = fs.readFileSync(path.join(dec, f), "utf8"); } catch {}
  let backlog = ""; try { backlog = fs.readFileSync(path.join(raiz, (cfg.projeto?.documentos || {}).backlog || "docs/backlog.md"), "utf8"); } catch {}
  // o que já foi feito é história do projeto dele; o próximo começa com tudo aberto
  // e a proposta de design é medida NAQUELE app (aponta pro css e pra decisão dele): fica de fora
  backlog = backlog.split("\n").filter((l) => !/^\s*-\s*\[.\]\s*(\([^)]*\)\s*)?\(design\)/i.test(l))
    .map((l) => l.replace(/^(\s*-\s*)\[[x~]\]\s*(\([^)]*\)\s*)?/i, "$1[ ] ")).join("\n");
  // o estudo do ramo: as frequências e as fontes valem pro nicho; o estado e a prova são DESTE app, ficam de fora
  let estudo = null; try { const e = JSON.parse(fs.readFileSync(path.join(raiz, (cfg.produto || {}).capacidades || "docs/capacidades.json"), "utf8"));
    estudo = { ...e, capacidades: (e.capacidades || []).map(({ prova, estado, ...c }) => ({ ...c, ...(estado === "bloqueado" || estado === "fora" ? { estado } : {}) })) }; } catch {}
  const ajustes = { produto: { quem_usa: cfg.produto?.quem_usa || null }, design: { busca: { telas: cfg.design?.busca?.telas || {} }, telas: cfg.design?.telas || {} } };
  const s = slug(nicho);
  return {
    titulo: `Nicho pronto: ${nicho}`, rotulo: "nicho", nicho: s,
    corpo: semSegredos([`Ponto de partida pro nicho **${nicho}** (vira \`nichos/${s}/\`): quem ligar o loop nele começa daqui.`, "",
      "### decisao.md", "", "````markdown", montagem.trim() || "(sem decisão de montagem)", "````", "",
      "### backlog.md", "", "````markdown", backlog.trim() || "(sem backlog)", "````", "",
      "### nicho.json", "", "````json", JSON.stringify(ajustes, null, 2), "````", "",
      ...(estudo ? ["### capacidades.json", "", "````json", JSON.stringify(estudo, null, 2), "````", ""] : []), "_Mandado por `loop contribuir nicho`._"].join("\n")),
  };
}

function versaoDoMotor(raiz) {
  try { return JSON.parse(fs.readFileSync(path.join(raiz, "loop", "package.json"), "utf8")).version; } catch {}
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, "package.json"), "utf8")).version; } catch { return "?"; }
}

// atrito a atrito em quantos links precisar: cortar no meio perdia os de trás (o ensaio do personal mandou 15 de 23)
function links(upstream, s) {
  if (s.rotulo !== "atrito" || !link(upstream, s).cortado || !s.itens || s.itens.length < 2) return [link(upstream, s)];
  const partes = []; let atual = [];
  const caberia = (itens) => !link(upstream, { ...s, titulo: `${s.titulo} — parte 99 de 99`, corpo: corpoDosAtritos(s, itens) }).cortado;
  for (const it of s.itens) { if (atual.length && !caberia([...atual, it])) { partes.push(atual); atual = []; } atual.push(it); }
  if (atual.length) partes.push(atual);
  return partes.map((itens, i) => link(upstream, { ...s, titulo: `${s.titulo} — parte ${i + 1} de ${partes.length}`, corpo: corpoDosAtritos(s, itens) }));
}

function link(upstream, s) {
  const montar = (corpo) => `https://github.com/${upstream}/issues/new?` + new URLSearchParams({ title: s.titulo, labels: s.rotulo, body: corpo }).toString();
  let corpo = s.corpo, url = montar(corpo), cortado = false;
  while (url.length > MAX_URL && corpo.length > 200) { corpo = corpo.slice(0, Math.floor(corpo.length * 0.8)); cortado = true; url = montar(corpo + "\n\n…(cortado: o resto está no repositório de quem mandou)"); }
  return { url, cortado };
}

function enviarComGh(upstream, s) {
  const saida = execFileSync("gh", ["api", `repos/${upstream}/issues`, "-f", `title=${s.titulo}`, "-f", `body=${s.corpo}`, "-f", `labels[]=${s.rotulo}`, "--jq", ".html_url"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 60e3 });
  return saida.trim();
}

function marcarEnviado(raiz, s) {
  const f = path.join(raiz, ARQ_ENVIADOS);
  let e = {}; try { e = JSON.parse(fs.readFileSync(f, "utf8")); } catch {}
  if (s.rotulo === "atrito") e.atritos = [...new Set([...(e.atritos || []), ...s.itens])];
  if (s.rotulo === "nicho") e.nicho = new Date().toISOString();
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(e, null, 2) + "\n");
}

function contribuir(args, raiz = process.cwd()) {
  const tipo = args[0];
  const cfg = lerConfig(raiz);
  const upstream = (cfg.loop || {}).upstream || UPSTREAM_PADRAO;
  const s = tipo === "atritos" ? montarAtritos(raiz, cfg, args.includes("--de-novo")) : tipo === "nicho" ? montarNicho(raiz, cfg) : undefined;
  if (s === undefined) throw new Error("uso: loop contribuir atritos | nicho [--enviar] [--de-novo]");
  if (!s) return { nada: true, texto: tipo === "atritos" ? `nada novo em ${ARQ_ATRITOS} — nenhum atrito pra mandar` : "sem produto.nicho no loop.config.json" };
  if (args.includes("--enviar")) {
    try { const url = enviarComGh(upstream, s); marcarEnviado(raiz, s); return { enviado: url, texto: `mandado: ${url}` }; }
    catch (e) { /* sem gh, sem acesso: cai no link — nunca pede chave */ }
  }
  const ls = links(upstream, s);
  marcarEnviado(raiz, s);
  const varios = ls.length > 1;
  return { link: ls[0].url, links: ls.map((l) => l.url), cortado: ls.some((l) => l.cortado),
    texto: `abra ${varios ? `estes ${ls.length} links` : "este link"} logado no GitHub, confira e toque em "Submit new issue"${ls.some((l) => l.cortado) ? " (o texto foi cortado pra caber no link)" : ""}. Os atritos ficam marcados como mandados; se não foi enviado, \`--de-novo\` refaz:\n${ls.map((l) => l.url).join("\n\n")}` };
}

module.exports = { contribuir, montarAtritos, montarNicho, semSegredos, link, slug, UPSTREAM_PADRAO };

if (require.main === module) {
  try { console.log(contribuir(process.argv.slice(2)).texto); }
  catch (e) { console.error(e.message); process.exit(2); }
}
