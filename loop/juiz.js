"use strict";
// O JUIZ CEGO responde a biblioteca de padrões sem saber o que foi proposto. Quem propõe (o Designer) não pode
// ser quem conta os "não atende" que a proposta dele prometeu baixar — senão ele julga a si mesmo.
//
//   npm run juiz -- --preparar <pasta-da-rodada>
//       monta um PACOTE CEGO fora do repositório: só os prints da rodada (com nomes neutros) e os itens da
//       biblioteca. Nada de proposta, placar, diário, commit ou backlog. Imprime o pedido pro juiz.
//   npm run juiz -- --gravar <pasta-da-rodada> <respostas.json>
//       confere que TODO item de TODA tela foi respondido, com prova, e grava em design.juiz no rodada.json.
//   npm run juiz -- --desempate <pasta-da-rodada>
//       TIRA-TEIMA: um pacote cego só com os itens em que os dois juízes discordaram (sem as respostas deles).
//   npm run juiz -- --gravar-desempate <pasta-da-rodada> <respostas.json>
//       o terceiro voto decide por maioria (2 de 3); se ele disser uma terceira coisa, o item segue divergente.
//
// Quem roda o juiz é um agente NOVO (subagente sem o histórico da conversa), que lê só o pacote.
const fs = require("node:fs");
const path = require("node:path");
// onde as rodadas são guardadas: loop.config.json → projeto.documentos.evolucao (padrão docs/evolucao)
function pastaDasRodadas(raiz) { try { return JSON.parse(require("node:fs").readFileSync(path.join(raiz, "loop.config.json"), "utf8")).projeto?.documentos?.evolucao || "docs/evolucao"; } catch { return "docs/evolucao"; } }
const os = require("node:os");

const RAIZ = process.cwd();
const PASTA = path.join(RAIZ, pastaDasRodadas(RAIZ));

// O que a imagem enquadra: a página inteira (config.app.telas → pagina_inteira) ou só o que cabe sem rolar. Sem isso o
// juiz lia o print cortado como a página toda e juntava com o que viu em outra imagem (um botão que, rolando, já mudou).
function enquadramentos(raiz) {
  try {
    const telas = JSON.parse(fs.readFileSync(path.join(raiz, "loop.config.json"), "utf8")).app?.telas || [];
    return new Map(telas.filter((t) => t.arquivo).map((t) => [t.arquivo, !!t.pagina_inteira]));
  } catch { return new Map(); }
}
function enquadra(inteira) {
  return inteira ? "a página inteira, de cima a baixo" : "só o que cabe na tela sem rolar: o resto da página não aparece nesta imagem";
}

function preparar(id, soEstes) {
  const rodada = JSON.parse(fs.readFileSync(path.join(PASTA, id, "rodada.json"), "utf8"));
  const padroes = rodada.design?.padroes || {};
  if (!Object.keys(padroes).length) throw new Error("esta rodada não tem design.padroes (rode o npm run evolucao com loop.config.json → design.telas)");
  const pacote = fs.mkdtempSync(path.join(os.tmpdir(), "juiz-cego-"));
  const telas = [];
  const inteiras = enquadramentos(RAIZ);
  let n = 0;
  for (const [tela, pd] of Object.entries(padroes)) {
    // a tela parada e os MOMENTOS depois do toque (o que acontece ao tocar, com a janela de confirmação anotada)
    const prints = (rodada.prints || []).filter((p) => p.tela === tela || p.tela_base === tela);
    if (!prints.some((p) => p.tela === tela)) continue;
    const imagens = prints.map((p) => {
      n++;
      const arquivo = `tela-${n}${path.extname(p.arquivo)}`;
      fs.copyFileSync(path.join(PASTA, p.caminho || `${id}/${p.arquivo}`), path.join(pacote, arquivo)); // a tela igual à da rodada anterior mora lá
      const visto = enquadra(inteiras.get(p.arquivo));
      return p.momento ? { arquivo, momento: p.tela.replace(/^.*?—\s*/, ""), nota: p.nota, enquadra: visto } : { arquivo, momento: "a tela parada", enquadra: visto };
    });
    const itens = pd.itens.map(([texto], i) => ({ item: i, texto })).filter((x) => !soEstes || soEstes.has(`${tela}#${x.item}`));
    if (!itens.length) { n -= imagens.length; imagens.forEach((im) => fs.rmSync(path.join(pacote, im.arquivo))); continue; }
    telas.push({ tela, imagens, tarefa: pd.nome, itens });
  }
  // as REFERÊNCIAS da rodada (galerias buscadas pelo código e as que o dono guardou), com nome neutro — o juiz
  // compara a tela com elas nos itens que falam em referência, sem saber de onde vieram
  const referencias = [];
  if (telas.some((t) => t.itens.some((x) => /referência/i.test(x.texto)))) {
    (rodada.design?.referencias_visuais || []).forEach((r, i) => {
      const origem = path.join(PASTA, id, r.arquivo);
      if (!fs.existsSync(origem)) return;
      const arquivo = `referencia-${i + 1}${path.extname(r.arquivo)}`;
      fs.copyFileSync(origem, path.join(pacote, arquivo));
      referencias.push({ arquivo });
    });
  }
  fs.writeFileSync(path.join(pacote, "itens.json"), JSON.stringify({ telas, referencias }, null, 2));
  const pedido = `Você é um avaliador de interface. Leia SÓ os arquivos da pasta ${pacote}: itens.json e as imagens tela-N.
Não abra nenhum outro arquivo, repositório ou página. Você não sabe quem fez as telas nem o que mudou nelas.
As imagens referencia-N (quando houver, listadas em "referencias") são apps de mercado do mesmo ramo: abra todas e
use-as pra responder os itens que falam em "referência". Sem referência no pacote, esses itens são "nao_se_ve".
Cada tela tem uma ou mais imagens: "a tela parada" e, quando houver, MOMENTOS depois de um toque (o que aparece
ao tocar). Uma janela do navegador (confirmação ou aviso) não sai na imagem: quando ela apareceu, a "nota" da imagem diz
o texto dela — trate a nota como parte do que se vê. O campo "enquadra" de cada imagem diz se ela mostra a página
inteira ou só o que cabe sem rolar: numa imagem cortada, o que fica abaixo dela pode ter mudado com o toque — não
complete o que ela não mostra com o que viu em outra imagem. Para cada tela de itens.json, abra TODAS as imagens dela e responda CADA item: atende (true), não atende (false), ou
"nao_se_ve" quando o item depende de algo que uma imagem parada não mostra (a tela mudando, o que vem depois de um
toque). Sempre com a prova — o que se vê na imagem que decide (ex.: "o botão Chamar tem a mesma cor e tamanho do
Começar"). Se a imagem mostra o bastante pra decidir e você está em dúvida, é false, e diga por quê. Escreva o resultado em ${path.join(pacote, "respostas.json")} no formato:
{"respostas":[{"tela":"<nome da tela>","item":<número>,"atende":true|false|"nao_se_ve","prova":"<frase>"}]}`;
  fs.writeFileSync(path.join(pacote, "PEDIDO.txt"), pedido + "\n");
  console.log(`pacote cego em ${pacote}\n\n${pedido}`);
  return pacote;
}

// O TIRA-TEIMA: onde os dois juízes discordaram, um terceiro agente novo olha SÓ aqueles itens, sem saber o que
// os outros disseram (senão ele escolheria um lado em vez de olhar a imagem). Decide por maioria de três.
function desempate(id) {
  const rodada = JSON.parse(fs.readFileSync(path.join(PASTA, id, "rodada.json"), "utf8"));
  const juiz = rodada.design?.juiz;
  if (!juiz || juiz.juizes < 2) throw new Error("esta rodada não tem os dois juízes gravados — rode o --gravar com as duas respostas antes");
  const soEstes = new Set();
  for (const [tela, t] of Object.entries(juiz.por_tela)) t.itens.forEach((x, i) => { if (x.atende === "divergente") soEstes.add(`${tela}#${i}`); });
  if (!soEstes.size) { console.log("os dois juízes concordaram em tudo — não há o que desempatar"); return null; }
  return preparar(id, soEstes);
}

// os votos dos dois primeiros: gravados em "votos"; nas rodadas de antes, lidos da prova ("juiz 1: false — …")
function votosDe(x) {
  if (Array.isArray(x.votos)) return x.votos;
  const m = /^juiz 1: (true|false|nao_se_ve) — [\s\S]* \/ juiz 2: (true|false|nao_se_ve) — /.exec(x.prova || "");
  const v = (s) => (s === "nao_se_ve" ? s : s === "true");
  return m ? [v(m[1]), v(m[2])] : null;
}

function gravarDesempate(id, arquivoRespostas) {
  const f = path.join(PASTA, id, "rodada.json");
  const rodada = JSON.parse(fs.readFileSync(f, "utf8"));
  const juiz = rodada.design?.juiz;
  if (!juiz || juiz.juizes < 2) throw new Error("esta rodada não tem os dois juízes gravados");
  const { respostas } = JSON.parse(fs.readFileSync(arquivoRespostas, "utf8"));
  if (!Array.isArray(respostas)) throw new Error(`${arquivoRespostas} precisa de {"respostas": [...]}`);
  const faltando = [], decisoes = [];
  for (const [tela, t] of Object.entries(juiz.por_tela)) t.itens.forEach((x, i) => {
    if (x.atende !== "divergente") return;
    const r = respostas.find((y) => y.tela === tela && Number(y.item) === i);
    if (!r || !(typeof r.atende === "boolean" || r.atende === "nao_se_ve") || !String(r.prova || "").trim()) { faltando.push(`${tela} #${i}`); return; }
    decisoes.push({ x, r, votos: votosDe(x) });
  });
  if (faltando.length) throw new Error(`o tira-teima não respondeu (ou respondeu sem prova): ${faltando.join(", ")} — nada foi gravado`);
  let decididos = 0;
  for (const { x, r, votos } of decisoes) {
    x.desempate = { atende: r.atende, prova: r.prova };
    if (votos) x.votos = votos;
    if (votos && votos.includes(r.atende)) { x.atende = r.atende; x.decidido_por = "desempate"; decididos++; } // 2 de 3
  }
  for (const t of Object.values(juiz.por_tela)) {
    t.nao_atende = t.itens.filter((x) => x.atende === false).length;
    t.nao_se_ve = t.itens.filter((x) => x.atende === "nao_se_ve").length;
    t.divergentes = t.itens.filter((x) => x.atende === "divergente").length;
  }
  const soma = (k) => Object.values(juiz.por_tela).reduce((s, t) => s + t[k], 0);
  juiz.nao_atende = soma("nao_atende"); juiz.nao_se_ve = soma("nao_se_ve"); juiz.divergentes = soma("divergentes");
  juiz.juizes = 3; juiz.desempatados = decididos; juiz.desempate_quando = new Date().toISOString();
  rodada.design.total.padroes_nao_atende_juiz = juiz.nao_atende;
  fs.writeFileSync(f, JSON.stringify(rodada, null, 2) + "\n");
  console.log(`tira-teima gravado em ${id}: ${decididos} de ${decisoes.length} divergência(s) decidida(s) por maioria; agora ${juiz.nao_atende} não atendem, ${juiz.divergentes} ainda divergentes`);
  require("node:child_process").execFileSync(process.execPath, [path.join(__dirname, "evolucao.js"), "--so-indice"], { stdio: "inherit" });
}

// DOIS juízes independentes (dois agentes novos, o mesmo pacote): o item só conta quando os dois concordam.
// Um juiz sozinho tem ruído — a mesma TV já deu "não atende" numa rodada e "atende" na seguinte, sem mudar nada.
function juntar(a, b) {
  if (!b) return a;
  if (a.atende === b.atende) return { ...a, prova: a.prova === b.prova ? a.prova : `${a.prova} / ${b.prova}` };
  return { atende: "divergente", votos: [a.atende, b.atende], prova: `juiz 1: ${a.atende} — ${a.prova} / juiz 2: ${b.atende} — ${b.prova}` };
}

function gravar(id, arquivoRespostas, arquivoRespostas2) {
  const f = path.join(PASTA, id, "rodada.json");
  const rodada = JSON.parse(fs.readFileSync(f, "utf8"));
  const padroes = rodada.design?.padroes || {};
  const ler = (f) => { const { respostas } = JSON.parse(fs.readFileSync(f, "utf8")); if (!Array.isArray(respostas)) throw new Error(`${f} precisa de {"respostas": [...]}`); return respostas; };
  const juizes = [ler(arquivoRespostas), ...(arquivoRespostas2 ? [ler(arquivoRespostas2)] : [])];
  const por_tela = {}, faltando = [];
  for (const [tela, pd] of Object.entries(padroes)) {
    if (!(rodada.prints || []).some((p) => p.tela === tela)) continue;
    const itens = pd.itens.map(([texto], i) => {
      const rs = juizes.map((resp, j) => {
        const r = resp.find((x) => x.tela === tela && Number(x.item) === i);
        if (!r || !(typeof r.atende === "boolean" || r.atende === "nao_se_ve") || !String(r.prova || "").trim()) faltando.push(`${tela} #${i}${juizes.length > 1 ? ` (juiz ${j + 1})` : ""}`);
        return r || {};
      });
      const r = juntar(rs[0], rs[1]);
      return { texto, atende: r.atende ?? null, prova: r.prova ?? null, ...(r.votos ? { votos: r.votos } : {}) };
    });
    // "não dá pra ver no print" fica registrado e FORA da conta: contar como falha puniria a tela pelo limite do print
    por_tela[tela] = { nao_atende: itens.filter((x) => x.atende === false).length, nao_se_ve: itens.filter((x) => x.atende === "nao_se_ve").length, divergentes: itens.filter((x) => x.atende === "divergente").length, itens };
  }
  if (faltando.length) throw new Error(`o juiz não respondeu (ou respondeu sem prova): ${faltando.join(", ")} — nada foi gravado`);
  const total = Object.values(por_tela).reduce((s, t) => s + t.nao_atende, 0);
  const naoSeVe = Object.values(por_tela).reduce((s, t) => s + t.nao_se_ve, 0);
  const divergentes = Object.values(por_tela).reduce((s, t) => s + t.divergentes, 0);
  rodada.design.juiz = { cego: true, juizes: juizes.length, quando: new Date().toISOString(), por_tela, nao_atende: total, nao_se_ve: naoSeVe, divergentes };
  rodada.design.total.padroes_nao_atende_juiz = total;
  fs.writeFileSync(f, JSON.stringify(rodada, null, 2) + "\n");
  console.log(`juiz gravado em ${id}: ${total} item(ns) não atendem, ${naoSeVe} não dá pra ver no print, ${divergentes} em que os juízes discordaram — ` + Object.entries(por_tela).map(([t, x]) => `${t} ${x.nao_atende}`).join(" · "));
  require("node:child_process").execFileSync(process.execPath, [path.join(__dirname, "evolucao.js"), "--so-indice"], { stdio: "inherit" });
}

const [modo, idDado, arq] = process.argv.slice(2);
// aceita o nome da pasta da rodada OU o caminho até ela (docs/evolucao/<pasta>, com ou sem barra no fim)
const id = idDado && path.basename(path.resolve(idDado));
try {
  if (modo === "--preparar" && id) preparar(id);
  else if (modo === "--gravar" && id && arq) gravar(id, arq, process.argv[5]);
  else if (modo === "--desempate" && id) desempate(id);
  else if (modo === "--gravar-desempate" && id && arq) gravarDesempate(id, arq);
  else { console.error("uso: npm run juiz -- --preparar <pasta> | --gravar <pasta> <juiz-1.json> [<juiz-2.json>] | --desempate <pasta> | --gravar-desempate <pasta> <tira-teima.json>"); process.exit(1); }
} catch (e) { console.error(e.message); process.exit(1); }
