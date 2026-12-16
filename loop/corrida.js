"use strict";
// O DIÁRIO DE BORDO DA CORRIDA (contrato 10): o que a corrida está fazendo agora e quanto está custando.
// Função pura: quem escreve é o `loop corrida <tipo>` (o orquestrador e o agente da rodada), quem lê é o painel.
//
// O CRÉDITO É MEDIDO EM TOKENS, nunca em dinheiro (decisão do dono: todo mundo tem plano, e o que importa é quanto
// do limite a corrida come). A medida da rodada é o total_tokens que a ferramenta Agent devolve (`--tokens`); de
// reserva, a diferença dos tokens que a sessão mede (get_session: external_metadata.usage), que só anda no fim do
// turno. Junto vai o limite de uso (rate_limit_info). Sem medida, o painel diz "não medido" — nunca um número inventado.

const TIPOS = ["inicio", "rodada", "passo", "fim_rodada", "fim"];
const CAIU = "caiu no meio, sem fim (o crédito acabou ou a sessão parou) — retomada pelo agendamento";
// quem acorda com uma corrida aberta e notícia mais nova que isto não começa outra: tem alguém rodando
const ESPERA_PADRAO_MIN = 20;
// Pode começar uma corrida agora? Aberta e com notícia recente = outra corrida rodando; aberta e parada = caiu.
function podeComecar(estado, cfg = {}, agora = Date.now()) {
  const r = resumo(estado || { eventos: [] }, cfg, agora);
  const espera = Number((cfg.ciclo || {}).retomar_apos_min) || ESPERA_PADRAO_MIN;
  if (!r.rodando) return { pode: true };
  if (r.minutos_sem_noticia != null && r.minutos_sem_noticia < espera)
    return { pode: false, motivo: `outra corrida está rodando (última notícia há ${r.minutos_sem_noticia} min; espera ${espera} min). Encerre este turno.` };
  return { pode: true, retomando: true, motivo: `a corrida anterior caiu na rodada ${r.rodadas.at(-1)?.n ?? "?"} (sem notícia há ${r.minutos_sem_noticia} min). Confira o trabalho que ficou sem commit (git status) antes da primeira rodada.` };
}
const MAX_EVENTOS = 400, MAX_TEXTO = 300, MAX_ANTERIORES = 5;

const CAMPOS_TEXTO = ["texto", "entrega", "apoio", "item", "commit", "portao", "pra_ver", "motivo"];
const CAMPOS_USO = ["input_tokens", "output_tokens", "cache_read_tokens", "cache_write_tokens"];

function limparUso(u) {
  if (!u || typeof u !== "object") return null;
  const o = {};
  for (const k of CAMPOS_USO) if (Number.isFinite(Number(u[k]))) o[k] = Number(u[k]);
  return Object.keys(o).length ? o : null;
}
function limparLimite(l) {
  if (!l || typeof l !== "object") return null;
  const o = {};
  if (typeof l.status === "string") o.status = l.status.slice(0, 40);
  // aceita o formato do get_session (rateLimitType, resetsAt em segundos) e o já limpo (tipo, volta_em), que volta no POST
  const tipo = l.rateLimitType ?? l.tipo, volta = l.resetsAt ?? l.volta_em, exc = l.isUsingOverage ?? l.excedente;
  if (typeof tipo === "string") o.tipo = tipo.slice(0, 40);
  if (volta != null && Number.isFinite(Number(volta))) o.volta_em = Number(volta) > 1e12 ? Number(volta) : Number(volta) * 1000;
  if (typeof exc === "boolean") o.excedente = exc;
  // o PERCENTUAL usado da janela — o Claude só manda quando chega perto do limite (status "allowed_warning");
  // longe dele não existe número, e o painel diz isso em vez de inventar um
  const u = Number(l.utilization ?? l.uso);
  if (Number.isFinite(u) && u >= 0) o.uso = u > 1 ? Math.min(1, u / 100) : u;
  return Object.keys(o).length ? o : null;
}

// Acrescenta um evento e devolve o estado NOVO (não mexe no que recebeu).
function registrar(estado, tipo, campos = {}, agora = Date.now()) {
  if (!TIPOS.includes(tipo)) throw new Error(`tipo de evento desconhecido: ${tipo} (use ${TIPOS.join(", ")})`);
  const e = { hora: new Date(agora).toISOString(), tipo };
  for (const k of CAMPOS_TEXTO) if (campos[k] != null && campos[k] !== "") e[k] = String(campos[k]).slice(0, MAX_TEXTO);
  if (campos.rodada != null && Number.isFinite(Number(campos.rodada))) e.rodada = Number(campos.rodada);
  // o que o agente da rodada gastou, como a ferramenta Agent devolve no fim (total_tokens, duration_ms) — vale mesmo
  // quando o uso da sessão não andou
  if (campos.tokens != null && Number.isFinite(Number(campos.tokens)) && Number(campos.tokens) > 0) e.tokens = Math.round(Number(campos.tokens));
  const uso = limparUso(campos.uso); if (uso) e.uso = uso;
  const lim = limparLimite(campos.limite); if (lim) e.limite = lim;
  let s = estado && Array.isArray(estado.eventos) ? { ...estado, eventos: [...estado.eventos] } : { eventos: [], anteriores: [] };
  if (tipo === "inicio") {
    // corrida nova: a anterior vira uma linha de resumo
    if (s.eventos.length) {
      const r = resumo(s);
      // corrida sem "fim" não terminou: caiu no meio (o crédito do plano acabou, a sessão parou) — dito, nunca calado
      if (r.rodando) { r.motivo = CAIU; r.fim = s.atualizado || null; }
      s.anteriores = [r, ...(s.anteriores || [])].slice(0, MAX_ANTERIORES).map(enxugar);
    }
    s.id = e.hora; s.eventos = [];
  }
  if (!s.id) s.id = e.hora;
  if (e.rodada == null && tipo !== "inicio") {
    const ult = [...s.eventos].reverse().find((x) => x.rodada != null);
    if (ult) e.rodada = tipo === "rodada" ? ult.rodada + 1 : ult.rodada;
    else if (tipo === "rodada") e.rodada = 1;
  }
  s.eventos.push(e);
  if (s.eventos.length > MAX_EVENTOS) s.eventos = s.eventos.slice(-MAX_EVENTOS);
  s.atualizado = e.hora;
  return s;
}

const enxugar = (r) => ({ id: r.id, inicio: r.inicio, fim: r.fim, motivo: r.motivo, rodadas: Array.isArray(r.rodadas) ? r.rodadas.length : (r.rodadas ?? null), tokens: r.tokens ?? null });

// Leitura PARADA não é consumo zero: o uso da sessão só é atualizado quando o turno dela termina, e o orquestrador
// passa a corrida inteira num turno só — duas leituras iguais querem dizer "não andou o número", nunca "não gastou".
const somaTokens = (u) => CAMPOS_USO.reduce((s, k) => (Number.isFinite(u[k]) ? (s ?? 0) + u[k] : s), null);
// quanto a sessão andou entre duas leituras; parada (o uso só anda no fim do turno) é "não medido", nunca zero
const tokensDe = (a, b) => { if (!a || !b) return null; const x = somaTokens(a), y = somaTokens(b); return x == null || y == null || y === x ? null : Math.max(0, y - x); };
const dif = (a, b, k) => (a && b && Number.isFinite(a[k]) && Number.isFinite(b[k]) && b[k] !== a[k] ? Math.max(0, b[k] - a[k]) : null);

// O que o painel mostra, calculado só dos eventos.
function resumo(estado, cfg = {}, agora = Date.now()) {
  const ev = (estado && estado.eventos) || [];
  const max = ((cfg.ciclo || {}).max_rodadas_por_corrida) || null;
  const inicio = ev.find((e) => e.tipo === "inicio");
  const fim = [...ev].reverse().find((e) => e.tipo === "fim");

  const rodadas = [];
  for (const e of ev) {
    if (e.tipo === "rodada") rodadas.push({ n: e.rodada, comeco: e.hora, entrega: e.entrega, apoio: e.apoio, item: e.item, uso_ini: e.uso || null, passos: [] });
    const r = rodadas.find((x) => x.n === e.rodada) || rodadas[rodadas.length - 1];
    if (!r) continue;
    if (e.tipo === "passo") r.passos.push({ hora: e.hora, texto: e.texto });
    if (e.tipo === "fim_rodada") Object.assign(r, { fim: e.hora, commit: e.commit, portao: e.portao, texto: e.texto, pra_ver: e.pra_ver, uso_fim: e.uso || null, tokens_agente: e.tokens ?? null });
  }
  for (const r of rodadas) {
    // o crédito da rodada: o que o agente dela gastou (a ferramenta Agent devolve); sem isso, o que a sessão andou
    r.tokens = r.tokens_agente ?? tokensDe(r.uso_ini, r.uso_fim);
    r.minutos = r.fim ? Math.round((Date.parse(r.fim) - Date.parse(r.comeco)) / 60000) : null;
    delete r.uso_ini; delete r.uso_fim; delete r.tokens_agente;
  }
  const medidas = rodadas.filter((r) => r.fim && r.tokens != null);
  const total = medidas.length ? medidas.reduce((s, r) => s + r.tokens, 0) : null;
  const media = medidas.length ? Math.round(total / medidas.length) : null;
  const feitas = rodadas.filter((r) => r.fim).length;
  const ultimo = ev[ev.length - 1] || null;
  const ultimoLimite = [...ev].reverse().find((e) => e.limite);
  return {
    id: estado && estado.id, inicio: inicio ? inicio.hora : ev[0] && ev[0].hora, fim: fim ? fim.hora : null,
    rodando: !!ev.length && !fim, motivo: fim ? fim.motivo || fim.texto || null : null,
    rodadas, feitas, max_rodadas: max,
    agora: ultimo ? { hora: ultimo.hora, tipo: ultimo.tipo, texto: ultimo.texto || ultimo.item || ultimo.motivo || null, rodada: ultimo.rodada ?? null } : null,
    minutos_sem_noticia: ultimo ? Math.round((agora - Date.parse(ultimo.hora)) / 60000) : null,
    // CRÉDITO, em tokens — nunca dinheiro: quem usa tem plano, e o que importa é quanto do limite a corrida come
    tokens: total, tokens_rodadas_medidas: medidas.length, tokens_medio_rodada: media,
    // projeção só com rodada medida, e só enquanto corre: o que faltaria até o limite de rodadas
    tokens_ate_o_limite: media != null && max && !fim ? media * Math.max(0, max - feitas) : null,
    limite: ultimoLimite ? ultimoLimite.limite : null,
    // o que a corrida gastou DENTRO da janela de 5 horas de agora (rodadas terminadas depois de ela abrir)
    tokens_na_janela: (() => {
      const l = ultimoLimite?.limite; if (!l?.volta_em || (l.tipo && l.tipo !== "five_hour")) return null;
      const abriu = l.volta_em - 5 * 3600e3;
      const m = rodadas.filter((x) => x.fim && Date.parse(x.fim) >= abriu && x.tokens != null);
      return m.length ? m.reduce((s, x) => s + x.tokens, 0) : null;
    })(),
    anteriores: (estado && estado.anteriores) || [],
  };
}

// Confere um estado vindo de fora (o POST do painel): só o formato que este arquivo escreve.
function validar(estado) {
  if (!estado || typeof estado !== "object" || !Array.isArray(estado.eventos)) return null;
  if (estado.eventos.length > MAX_EVENTOS) return null;
  let s = { eventos: [], anteriores: [] };
  for (const e of estado.eventos) {
    if (!e || !TIPOS.includes(e.tipo) || !Number.isFinite(Date.parse(e.hora))) return null;
    const limpo = registrar({ id: "x", eventos: [] }, e.tipo, { ...e, rodada: e.rodada }, Date.parse(e.hora)).eventos[0];
    s.eventos.push(limpo);
  }
  s.id = typeof estado.id === "string" ? estado.id.slice(0, 40) : s.eventos[0] && s.eventos[0].hora;
  s.atualizado = s.eventos.length ? s.eventos[s.eventos.length - 1].hora : null;
  s.anteriores = Array.isArray(estado.anteriores) ? estado.anteriores.slice(0, MAX_ANTERIORES).map((a) => ({
    id: String(a.id || "").slice(0, 40), inicio: String(a.inicio || "").slice(0, 40), fim: a.fim ? String(a.fim).slice(0, 40) : null,
    motivo: a.motivo ? String(a.motivo).slice(0, MAX_TEXTO) : null, rodadas: Number(a.rodadas) || 0,
    tokens: a.tokens != null && Number.isFinite(Number(a.tokens)) ? Number(a.tokens) : null,
  })) : [];
  return s;
}

module.exports = { registrar, resumo, validar, podeComecar, TIPOS, CAIU };

// ─── node loop/cli.js corrida <tipo> [--texto …] [--rodada N] [--entrega …] [--apoio …] [--item …] [--commit …]
//     [--portao …] [--pra-ver …] [--motivo …] [--tokens <total_tokens que o Agent devolveu>] [--uso '<json>'] [--limite '<json>' | --limite allowed [--zera <epoch>]] [--sessao '<json do get_session>']
//     [--so-local]
// Grava no diário (docs/evolucao/corrida.json) e manda o diário INTEIRO pro painel publicado. O painel fora do ar
// é AVISO, nunca erro: o loop não pode parar porque a página de acompanhar caiu.
if (require.main === module) {
  const fs = require("node:fs"), path = require("node:path");
  const args = process.argv.slice(2);
  const tipo = args.shift();
  const campos = {}; let soLocal = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--so-local") { soLocal = true; continue; }
    if (a === "--forcar") { campos.forcar = true; continue; }
    if (!a.startsWith("--")) continue;
    const k = a.slice(2).replace(/-/g, "_"), v = args[++i];
    if (["uso", "limite", "sessao"].includes(k)) {
      // JSON grande e cheio de aspas não passa bem por argumento: @arquivo lê de um arquivo, - lê da entrada
      let txt = v;
      try { if (v === "-") txt = fs.readFileSync(0, "utf8"); else if (String(v).startsWith("@")) txt = fs.readFileSync(String(v).slice(1), "utf8"); }
      catch (e) { console.error(`--${k}: não li ${v} (${e.message})`); process.exit(2); }
      // sem o JSON na mão: --limite allowed (ou allowed_warning, rejected) [--zera <epoch em segundos>]
      if (k === "limite" && /^[a-z_]+$/.test(String(txt).trim())) { campos.limite = { status: String(txt).trim() }; continue; }
      try { campos[k] = JSON.parse(txt); } catch { console.error(`--${k}: não é JSON (${String(v).slice(0, 60)}…)`); process.exit(2); }
    } else campos[k] = v;
  }
  if (campos.zera != null) { campos.limite = { ...(campos.limite || {}), resetsAt: Number(campos.zera) }; delete campos.zera; }
  if (campos.sessao) {
    // o que o get_session devolve, colado inteiro: o uso e o limite moram em external_metadata
    const s = campos.sessao.ccr || campos.sessao, m = s.external_metadata || s;
    campos.uso = campos.uso || m.usage; campos.limite = campos.limite || m.rate_limit_info;
  }
  const raiz = process.cwd();
  let cfg = {}; try { cfg = JSON.parse(fs.readFileSync(path.join(raiz, "loop.config.json"), "utf8")); } catch {}
  const arq = require("./painel").arquivoDaCorrida(raiz, cfg);
  let estado; try { estado = JSON.parse(fs.readFileSync(arq, "utf8")); } catch { estado = null; }
  if (tipo === "inicio" && !campos.forcar) {
    const p = podeComecar(estado, cfg);
    if (!p.pode) { console.log(`ESPERAR — ${p.motivo}`); process.exit(3); }
    if (p.retomando) console.log(`RETOMANDO — ${p.motivo}`);
  }
  delete campos.forcar;
  try { estado = registrar(estado, tipo, campos); } catch (e) { console.error(e.message); process.exit(2); }
  fs.mkdirSync(path.dirname(arq), { recursive: true });
  fs.writeFileSync(arq, JSON.stringify(estado, null, 1) + "\n");
  // o resumo que a página estática (GitHub Pages) lê — vai junto no próximo commit
  try { require("./site").gravarResumo(raiz, cfg); } catch {}
  const r = resumo(estado, cfg);
  const tk = (x) => (x == null ? "não medido" : `${x.toLocaleString("pt-BR")} tokens`);
  console.log(`corrida: ${tipo}${estado.eventos.at(-1).rodada ? ` (rodada ${estado.eventos.at(-1).rodada})` : ""} · crédito da corrida ${tk(r.tokens)}`);
  // o que foi LIDO do --sessao, dito: sem isso não dá pra saber se o JSON foi entendido ou ignorado
  const ul = estado.eventos.at(-1);
  if (campos.uso || campos.limite) console.log(`lido do --sessao: ${ul.uso ? `uso da sessão ${Object.values(ul.uso).reduce((s, x) => s + (Number(x) || 0), 0).toLocaleString("pt-BR")} tokens` : "sem uso"} · ${ul.limite ? `limite ${ul.limite.status || "?"}${ul.limite.uso != null ? ` (${Math.round(ul.limite.uso * 100)}% usado)` : ""}${ul.limite.volta_em ? `, zera às ${new Date(ul.limite.volta_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : ""}` : "sem limite"}`);
  const pub = (cfg.projeto || {}).publicado || {};
  const chave = process.env.LOOP_PAINEL_CHAVE || (cfg.painel || {}).chave;
  if (soLocal || !pub.endereco || !chave) { if (!soLocal) console.log("aviso: sem projeto.publicado.endereco ou painel.chave — só no arquivo"); process.exit(0); }
  const url = pub.endereco.replace(/\/$/, "") + ((cfg.painel || {}).rota || "/corrida") + "/evento";
  fetch(url, { method: "POST", headers: { "content-type": "application/json", "x-loop-chave": chave }, body: JSON.stringify({ estado }), signal: AbortSignal.timeout(20e3) })
    .then(async (res) => console.log(res.ok ? `painel: ${url.replace(/\/evento$/, "")}` : `aviso: o painel respondeu ${res.status} (${(await res.text()).slice(0, 120)}) — o diário ficou no arquivo`))
    .catch((e) => console.log(`aviso: não alcancei o painel (${e.cause?.code || e.message}) — o diário ficou no arquivo`));
}
