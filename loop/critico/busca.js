"use strict";
// O CÓDIGO escolhe a referência visual, não o agente: uma busca na web por TAREFA ("acompanhar a vez numa fila
// pelo celular"), e os primeiros sites viram print ao lado das telas do app. Quem decide o que buscar é a
// configuração do projeto (loop.config.json → design.busca), nunca o crítico que vai ser julgado pela comparação.
//
// PLUG AND PLAY: nenhuma chave, nenhum cadastro. A busca é a versão HTML do DuckDuckGo, e ela é um BÔNUS:
// em casa costuma responder; de servidor em nuvem ele pede "prove que é humano" (202). Quando não vem, vira
// aviso e a crítica segue com a biblioteca de padrões (loop/padroes.js), que vem dentro da ferramenta.
// CONFERIR: é página, não API — se o HTML mudar, a busca volta vazia e vira aviso, nunca referência inventada.

// O que nunca serve de referência de tela: rede social, loja de app, vídeo, enciclopédia, arquivo.
const FORA = /(^|\.)(facebook|instagram|twitter|x|tiktok|linkedin|youtube|youtu|pinterest|reddit|wikipedia|play\.google|apps\.apple|duckduckgo|bing|google)\.(com|be|org|br)|\.pdf($|\?)/i;

function linksDoDuckDuckGo(html) {
  const out = [];
  for (const m of html.matchAll(/class="result__a"[^>]*href="([^"]+)"/g)) {
    const href = m[1].replace(/&amp;/g, "&");
    if (/\/y\.js\?/.test(href)) continue; // anúncio
    const uddg = href.match(/[?&]uddg=([^&]+)/);
    const url = uddg ? decodeURIComponent(uddg[1]) : href.startsWith("http") ? href : null;
    if (url) out.push(url);
  }
  return out;
}

async function buscarNaWeb(consulta) {
  const base = process.env.DDG_BASE || "https://html.duckduckgo.com";
  const r = await fetch(`${base}/html/?q=${encodeURIComponent(consulta)}&kl=br-pt`, { headers: { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) loop-critico" } });
  if (!r.ok) throw new Error(`o DuckDuckGo respondeu ${r.status}`);
  const html = await r.text();
  if (r.status === 202 || /anomaly-modal|challenge-form/.test(html)) throw new Error("o DuckDuckGo pediu prova de que é humano (comum em servidor de nuvem); a crítica segue com a biblioteca de padrões");
  return linksDoDuckDuckGo(html);
}

// busca = { provedor, quantas_por_tela, telas: { "Nome da tela": "a tarefa que ela resolve, em palavras de busca" } }
// Devolve itens no formato de config.visuais ({ site, nome, consulta }), um site por domínio no total.
async function referenciasDaWeb(busca = {}) {
  const quantas = busca.quantas_por_tela || 1;
  const vistos = new Set(), itens = [], avisos = [];
  for (const [tela, consulta] of Object.entries(busca.telas || {})) {
    try {
      let achou = 0;
      for (const url of await buscarNaWeb(consulta, busca)) {
        let host; try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { continue; }
        if (FORA.test(host) || FORA.test(url) || vistos.has(host)) continue;
        vistos.add(host);
        itens.push({ site: url, nome: `${tela} — ${host}`, consulta });
        if (++achou >= quantas) break;
      }
      if (!achou) avisos.push(`a busca "${consulta}" não trouxe site que sirva de referência`);
    } catch (e) { avisos.push(`a busca "${consulta}" falhou (${e.message})`); }
  }
  // GALERIAS de design (Dribbble e parecidas): a página de busca delas, pela consulta, vira um print — sem chave.
  // Bing Imagens e Dribbble respondem ao serviço de print sem chave; Google Imagens pede "não sou um robô" e o
  // Pinterest pede login por cima da página — por isso eles não entram aqui (o dono guarda o que achou lá em design.visuais).
  for (const g of busca.galerias || []) {
    try {
      // {q} = palavras com "+" (Bing Imagens), {q-} = com "-" (Dribbble)
      const url = String(g.modelo).replace("{q-}", encodeURIComponent(g.consulta).replace(/%20/g, "-")).replace("{q}", encodeURIComponent(g.consulta).replace(/%20/g, "+"));
      const host = new URL(url).hostname.replace(/^www\./, "");
      itens.push({ site: url, nome: `Galeria — ${host}`, consulta: g.consulta });
    } catch (e) { avisos.push(`a galeria ${g.modelo} não montou o endereço (${e.message})`); }
  }
  return { itens, avisos };
}

module.exports = { buscarNaWeb, referenciasDaWeb, linksDoDuckDuckGo };
