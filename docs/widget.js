"use strict";
// O PAINEL DA CORRIDA como peça: qualquer página põe <div data-corrida="/corrida"></div> (ou, estática,
// <div data-corrida data-corrida-resumo="evolucao/corrida-resumo.json"></div>) e
// <script src="/corrida/widget.js"></script>, e ganha o "agora", o crédito consumido e as rodadas da corrida, ao vivo (SSE).
// Estilo próprio, preso em .corrida-w, que herda as variáveis da página (--linha, --suave, --marca) quando existem.
(function () {
const CSS = `
.corrida-w{--c-linha:var(--linha,#e3e5ea);--c-suave:var(--suave,#667085);--c-acento:var(--marca,#3b5bdb);--c-ok:#1a7f37;--c-aviso:#9a6700;font-size:15px;line-height:1.45}
.corrida-w h3{font-size:.8rem;text-transform:uppercase;letter-spacing:.06em;color:var(--c-suave);margin:16px 0 6px}
.corrida-w .suave{color:var(--c-suave)}
.corrida-w .cw-cartao{background:#fff;border:1px solid var(--c-linha);border-radius:12px;padding:12px}
.corrida-w .cw-grade{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(140px,1fr))}
.corrida-w .num{font-size:1.35rem;font-weight:800;font-variant-numeric:tabular-nums}
.corrida-w .rot{font-size:.78rem;color:var(--c-suave)}
.corrida-w .selo{display:inline-block;padding:2px 10px;border-radius:99px;font-size:.82rem;font-weight:700}
.corrida-w .selo.ok{background:#dafbe1;color:var(--c-ok)} .corrida-w .selo.aviso{background:#fff8c5;color:var(--c-aviso)} .corrida-w .selo.parada{background:#eef0f3;color:var(--c-suave)}
.corrida-w .ponto{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--c-ok);margin-right:6px;animation:cw-pulsa 1.4s infinite}
@keyframes cw-pulsa{50%{opacity:.25}}
@media (prefers-reduced-motion:reduce){.corrida-w .ponto{animation:none}}
.corrida-w .rodada{border-top:1px solid var(--c-linha);padding:10px 0}
.corrida-w .rodada:first-child{border-top:0;padding-top:0}
.corrida-w .barra{height:6px;background:var(--c-linha);border-radius:3px;margin-top:6px;overflow:hidden}
.corrida-w .barra i{display:block;height:100%;background:var(--c-acento)}
.corrida-w ol{margin:6px 0 0;padding-left:18px} .corrida-w li{margin:2px 0}
.corrida-w a{color:var(--c-acento)}
.corrida-w .agora{font-size:1.05rem;margin-top:6px}
.corrida-w details summary{cursor:pointer;font-weight:700;min-height:44px;display:flex;align-items:center}
`;
const MOLDE = `
<h3>Agora <span class="suave cw-conexao" style="text-transform:none;letter-spacing:0;font-weight:400"></span></h3>
<div class="cw-cartao" data-q="agora">Carregando…</div>
<h3>Crédito consumido</h3>
<div class="cw-grade" data-q="custo"></div>
<p class="suave" style="font-size:.8rem;margin:6px 0 0">Em tokens, o crédito que o plano consome: cada rodada conta o que o agente dela gastou. O que segura a corrida é o <strong>limite de uso</strong> do plano — estourou, ela espera ele voltar.</p>
<details class="cw-cartao" style="margin-top:10px" open><summary>Rodadas desta corrida</summary><div data-q="rodadas"></div></details>
<details class="cw-cartao" style="margin-top:10px"><summary>Corridas anteriores</summary><div data-q="anteriores"></div></details>
`;
// O "Pra ver" é um texto ("DEMO=1 npm start → /a/demo → toque em …"), não um endereço: vira texto com link só no
// que leva a algum lugar — endereço http(s) sempre; caminho "/…" com o app servindo a página, ou, no Pages, quando
// há a demonstração (demo = "app/"): aí cada caminho do texto abre a tela dela. Nunca href="#".
function partesPraVer(texto, estatico, demo) {
  const t = String(texto || "");
  if (!estatico && /^\/\S*$/.test(t.trim())) return [{ link: t.trim(), texto: t.trim() }];
  const re = estatico && demo ? /(https?:\/\/[^\s)]+|(?<![\w.:\/])\/[^\s,;)→]*)/ : /(https?:\/\/[^\s)]+)/;
  return t.split(re).filter(Boolean).map((p) => (/^https?:\/\//.test(p) ? { link: p, texto: p }
    : estatico && demo && /^\/[^\s]*$/.test(p) ? { link: demo + p.slice(1), texto: p } : { texto: p }));
}
function montar(raiz) {
  const base = (raiz.dataset.corrida || "/corrida").replace(/\/$/, "");
  raiz.classList.add("corrida-w");
  raiz.innerHTML = MOLDE;
  const q = (n) => raiz.querySelector(`[data-q="${n}"]`);


function el(tag, props = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k === "class" ? (e.className = v) : (e[k] = v);
  for (const f of filhos.flat()) if (f != null && f !== false) e.append(f.nodeType ? f : String(f));
  return e;
}
const mil = (x) => (x == null ? "não medido" : x >= 1e6 ? (x / 1e6).toFixed(1).replace(".", ",") + " milhões" : x >= 1e3 ? Math.round(x / 1e3) + " mil" : String(x));
const hora = (iso) => (iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }) : "");
const dia = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }) : "");
const ha = (min) => (min == null ? "" : min < 1 ? "agora mesmo" : min < 60 ? `há ${min} min` : `há ${Math.floor(min / 60)} h ${min % 60} min`);
const NOME = { inicio: "Começou a corrida", rodada: "Começou a rodada", passo: "", fim_rodada: "Terminou a rodada", fim: "A corrida parou" };

function desenhar(r) {
  // AGORA
  const a = q("agora");
  if (!r.agora) { a.replaceChildren(el("div", {}, "Nenhuma corrida registrada ainda."), el("div", { class: "suave" }, "Quando o time começar, aparece aqui sozinho.")); }
  else {
    const semNoticia = r.rodando && r.minutos_sem_noticia >= 45;
    const selo = !r.rodando ? el("span", { class: "selo parada" }, "Parada")
      : semNoticia ? el("span", { class: "selo aviso" }, `Sem notícia ${ha(r.minutos_sem_noticia)}`)
      : el("span", { class: "selo ok" }, el("span", { class: "ponto" }), "Rodando");
    const ondeEsta = r.rodando
      ? `Rodada ${r.agora.rodada ?? 1}${r.max_rodadas ? ` de no máximo ${r.max_rodadas}` : ""}`
      : `Parou ${dia(r.fim)}${r.motivo ? ` — ${r.motivo.replace(/^PARAR\s*[—-]\s*/, "")}` : ""}`;
    const ultima = (NOME[r.agora.tipo] ? NOME[r.agora.tipo] + (r.agora.texto ? ": " : "") : "") + (r.agora.texto || "");
    a.replaceChildren(...[
      el("div", {}, selo, " ", el("strong", {}, ondeEsta)),
      r.rodando ? el("div", { class: "agora" }, ultima || "—") : null, // parada: o motivo já está na linha de cima
      el("div", { class: "suave" }, `Última notícia ${ha(r.minutos_sem_noticia)} (${hora(r.agora.hora)}).`),
      semNoticia ? el("div", { class: "suave" }, "Uma rodada costuma mandar notícia a cada passo. Tanto tempo calado pode ser um teste longo, o limite de uso esperando voltar, ou travou.") : null,
    ].filter(Boolean));
  }
  // CUSTO
  const lim = r.limite;
  // a JANELA de 5 horas, numa barra: o percentual USADO quando o Claude manda (perto do limite); longe dele só existe
  // a hora de zerar, então a barra é a do TEMPO da janela — e diz que é tempo, nunca finge que é uso
  const janela = (lim, velho, limTxt, r) => {
    const caixaJ = (...filhos) => el("div", { class: "cw-cartao", style: "grid-column:1/-1" }, el("div", { class: "rot" }, "Limite de uso do plano (janela de 5 horas)"), el("div", { class: "num" }, limTxt[0]), ...filhos);
    if (!lim || velho || !lim.volta_em) return caixaJ(limTxt[1] ? el("div", { class: "rot" }, limTxt[1]) : null);
    const fim = lim.volta_em, ini = fim - 5 * 3600e3;
    const gasto = r.tokens_na_janela != null ? el("div", { class: "rot" }, `esta corrida gastou ${mil(r.tokens_na_janela)} tokens nesta janela`) : null;
    if (lim.uso != null) {
      const p = Math.round(lim.uso * 100);
      return caixaJ(el("div", { class: "barra", role: "img", "aria-label": `${p}% do limite usado` }, el("i", { style: `width:${Math.max(2, p)}%${p >= 80 ? ";background:#c2410c" : ""}` })),
        el("div", { class: "rot" }, `${p}% usado · ${limTxt[1]}`), gasto);
    }
    const p = Math.round(Math.min(1, Math.max(0, (Date.now() - ini) / (fim - ini))) * 100);
    return caixaJ(el("div", { class: "barra", role: "img", "aria-label": `${p}% do tempo da janela passou` }, el("i", { style: `width:${Math.max(2, p)}%;opacity:.45` })),
      el("div", { class: "rot" }, `tempo da janela: ${hora(new Date(ini).toISOString())} às ${hora(new Date(fim).toISOString())} (${p}% passou)`),
      gasto, el("div", { class: "rot" }, "O Claude só informa o percentual USADO quando chega perto do limite; aí esta barra passa a mostrar o uso."));
  };
  // leitura do limite cuja hora de zerar já passou é velha: dizer "dentro do limite" com ela seria inventar
  const velho = lim && lim.volta_em && lim.volta_em < Date.now();
  const limTxt = !lim || velho ? ["sem leitura recente", velho ? "a última é de antes de ele zerar" : ""]
    : lim.status === "allowed_warning" ? ["Perto do limite", lim.volta_em ? `zera às ${hora(new Date(lim.volta_em).toISOString())}` : ""]
    : lim.status === "allowed" ? ["Dentro do limite", lim.volta_em ? `zera às ${hora(new Date(lim.volta_em).toISOString())}` : ""]
    : ["Limite estourado", lim.volta_em ? `volta às ${hora(new Date(lim.volta_em).toISOString())}` : ""];
  const caixa = (rot, num, extra) => el("div", { class: "cw-cartao" }, el("div", { class: "rot" }, rot), el("div", { class: "num" }, num), extra ? el("div", { class: "rot" }, extra) : null);
  const plural = (n) => `${n} rodada${n > 1 ? "s" : ""}`;
  const desta = r.rodando ? "Crédito desta corrida até agora" : "Crédito desta corrida";
  q("custo").replaceChildren(...[
    // nada medido: UMA caixa dizendo isso, não três "não medido" em fila
    r.tokens == null ? caixa(desta, "não medido", "nenhuma rodada mandou a medida ainda")
      : caixa(desta, `${mil(r.tokens)} tokens`, `somando ${plural(r.tokens_rodadas_medidas)}${r.tokens_rodadas_medidas < r.feitas ? ` (de ${r.feitas} terminadas)` : ""}`),
    r.tokens_medio_rodada != null ? caixa("Por rodada, em média", `${mil(r.tokens_medio_rodada)} tokens`, "") : null,
    r.rodando && r.tokens_ate_o_limite != null ? caixa("Se for até o limite de rodadas", `+ ${mil(r.tokens_ate_o_limite)} tokens`, "pela média; ela para antes se a fila esvaziar") : null,
  ].filter(Boolean), janela(lim, velho, limTxt, r));
  // RODADAS
  const medida = (x) => x.tokens;
  const maior = Math.max(0, ...r.rodadas.map((x) => medida(x) || 0));
  q("rodadas").replaceChildren(...(r.rodadas.length ? [...r.rodadas].reverse().map((x) => el("div", { class: "rodada" },
    el("div", {}, el("strong", {}, `Rodada ${x.n}`), " · ", [x.entrega, x.apoio].filter(Boolean).join(" + ") || "—",
      x.fim ? el("span", { class: "suave" }, ` · ${x.minutos} min · ${x.tokens != null ? mil(x.tokens) + " tokens" : "crédito não medido"}`) : el("span", { class: "suave" }, ` · em andamento desde ${hora(x.comeco)}`)),
    x.item ? el("div", { class: "suave" }, "Trabalhando em: " + x.item) : null,
    x.texto ? el("div", {}, x.texto) : null,
    x.fim ? el("div", { class: "suave" }, [x.portao ? `Portão: ${x.portao}` : null, x.commit ? `commit ${x.commit.slice(0, 7)}` : null].filter(Boolean).join(" · ")) : null,
    x.pra_ver ? el("div", {}, el("strong", {}, "Pra ver: "), ...partesPraVer(x.pra_ver, !!raiz.dataset.corridaResumo, raiz.dataset.corridaDemo).map((p) => (p.link ? el("a", { href: p.link, target: "_blank", rel: "noopener" }, p.texto) : p.texto))) : null,
    medida(x) != null && maior ? el("div", { class: "barra" }, el("i", { style: `width:${Math.max(3, (medida(x) / maior) * 100)}%` })) : null,
    x.passos.length ? el("ol", {}, ...x.passos.slice(-8).map((p) => el("li", {}, el("span", { class: "suave" }, hora(p.hora) + " "), p.texto || ""))) : null,
  )) : [el("div", { class: "suave" }, "Nenhuma rodada nesta corrida ainda.")]));
  // ANTERIORES
  q("anteriores").replaceChildren(...(r.anteriores.length ? r.anteriores.map((c) => el("div", { class: "rodada" },
    el("strong", {}, dia(c.inicio)), ` · ${c.rodadas} rodada${c.rodadas === 1 ? "" : "s"} · ${c.tokens != null ? mil(c.tokens) + " tokens" : "crédito não medido"}`,
    c.motivo ? el("div", { class: "suave" }, c.motivo) : null)) : [el("div", { class: "suave" }, "Nenhuma ainda.")]));
}


  let ultimo = null;
  const conexao = raiz.querySelector(".cw-conexao");
  if (raiz.dataset.corridaResumo) {
    // página ESTÁTICA (GitHub Pages): sem servidor pra empurrar; relê o resumo que o `loop corrida` grava, de minuto
    // em minuto — ele muda a cada commit da corrida
    const ler = async () => {
      try { ultimo = await (await fetch(raiz.dataset.corridaResumo + "?t=" + Date.now(), { cache: "no-store" })).json(); desenhar(ultimo); conexao.textContent = "· atualiza a cada rodada"; }
      catch { conexao.textContent = "· sem o diário da corrida ainda"; if (!ultimo) q("agora").textContent = "Nenhuma corrida registrada ainda."; }
    };
    ler(); setInterval(ler, 60e3);
  } else {
    const fonte = new EventSource(base + "/ao-vivo");
    fonte.addEventListener("corrida", (e) => { ultimo = JSON.parse(e.data); desenhar(ultimo); conexao.textContent = "· ao vivo"; });
    fonte.onerror = () => { conexao.textContent = "· reconectando…"; };
  }
  // o "há X min" anda sozinho, sem esperar evento
  setInterval(() => { if (ultimo && ultimo.agora) { ultimo.minutos_sem_noticia = Math.round((Date.now() - Date.parse(ultimo.agora.hora)) / 60000); desenhar(ultimo); } }, 30e3);
}
if (typeof document === "undefined") { if (typeof module === "object") module.exports = { partesPraVer }; return; }
window.LOOP_PRA_VER = partesPraVer;
const estilo = document.createElement("style"); estilo.textContent = CSS; document.head.append(estilo);
document.querySelectorAll("[data-corrida]").forEach(montar);
})();
