"use strict";
// O PORTÃO: compara a rodada com a anterior e diz se ela pode fechar ou se VOLTA PRO DEV.
// Quem decide é a regra, nunca o agente que fez a rodada (senão ele aprovaria o próprio trabalho).
// Genérico: só olha números do rodada.json (saude, produto, front, design.total, design.juiz) — não sabe que o app é de salão.

// mais é pior; piorou = subiu
const PIORA_SE_SOBE = {
  "design.total.acessibilidade_graves": "problemas graves de acessibilidade",
  "design.total.contraste_baixo": "textos com contraste baixo",
  "design.total.alvos_pequenos": "alvos de toque pequenos",
  "design.total.textos_cortados": "textos cortados",
  "design.total.telas_com_rolagem_lateral": "telas com rolagem lateral",
  "saude.rotas_sem_teste_aparente": "rotas sem teste",
  "saude.arquivos_acima_600.length": "arquivos acima de 600 linhas",
  // a guia web (front.js): padrão antigo do navegador que a guia já tem substituto
  "front.achados": "padrões antigos do navegador (guia web)",
};
// menos é pior; piorou = desceu
const PIORA_SE_DESCE = {
  "saude.testes_servidor": "testes do servidor",
  "saude.conferencias_navegador": "conferências no navegador",
  // a medida que deixa de enxergar as rotas (montadas num laço, mudadas de arquivo) zera "rotas sem teste" de graça
  "saude.rotas_api": "rotas da API que a medida enxerga",
  // as capacidades do ramo com prova nos testes (capacidades.js): pontos absolutos — o estudo crescer não derruba;
  // cai quando uma prova some ou um "tem" volta atrás
  "produto.pontos": "pontos de capacidades do ramo (com prova)",
  "produto.essenciais_cobertas": "capacidades essenciais do ramo cobertas",
};

const ler = (o, caminho) => caminho.split(".").reduce((v, k) => (v == null ? undefined : v[k]), o);

function julgar(antes, depois) {
  const motivos = [];
  if (!antes) return { passa: true, motivos, nota: "primeira rodada: nada pra comparar" };
  const comparar = (tabela, pior) => {
    for (const [c, nome] of Object.entries(tabela)) {
      const a = ler(antes, c), d = ler(depois, c);
      if (typeof a === "number" && typeof d === "number" && pior(a, d)) motivos.push(`${nome}: ${a} → ${d}`);
    }
  };
  comparar(PIORA_SE_SOBE, (a, d) => d > a);
  comparar(PIORA_SE_DESCE, (a, d) => d < a);
  // a tela que SAIU no print da rodada anterior e não saiu nesta: o loop ficou cego nela (o app quebrou, ou o roteiro
  // depende da hora em que roda). Sem isso a rodada fecha "verde" com uma tela a menos e ninguém nota.
  const telasAntes = new Set((antes.prints || []).map((p) => p.tela));
  const telasAgora = new Set((depois.prints || []).map((p) => p.tela));
  for (const t of telasAntes) if (!telasAgora.has(t)) motivos.push(`a tela "${t}" saiu no print da rodada anterior e não saiu nesta`);
  // o juiz cego, tela a tela — só quando as duas rodadas têm juiz (senão compararia opinião com nada)
  const ja = antes.design?.juiz?.por_tela, jd = depois.design?.juiz?.por_tela;
  if (ja && jd) for (const [tela, x] of Object.entries(jd)) {
    if (ja[tela] && x.nao_atende > ja[tela].nao_atende) motivos.push(`juiz cego, ${tela}: ${ja[tela].nao_atende} → ${x.nao_atende} itens que não atendem`);
  }
  // o que foi medido, sempre — PASSA sem número é o portão pedindo confiança
  const medido = [...Object.entries(PIORA_SE_SOBE), ...Object.entries(PIORA_SE_DESCE)]
    .map(([c, nome]) => [nome, ler(antes, c), ler(depois, c)]).filter(([, a, d]) => typeof a === "number" && typeof d === "number")
    .map(([nome, a, d]) => `${nome} ${a}${a === d ? "" : ` → ${d}`}`);
  return { passa: !motivos.length, motivos, medido };
}

// A BASE da comparação: a última rodada antes desta que o portão não mandou voltar. Depois de um VOLTA, o conserto
// é comparado com a rodada que PASSOU, não com a que voltou — senão uma piora que o conserto não tirou passaria.
function base(ids, id, ler) {
  for (let j = ids.indexOf(id) - 1; j >= 0; j--) { const r = ler(ids[j]); if (!r || !/^VOLTA/.test(r.portao || "")) return ids[j]; }
  return null;
}

module.exports = { julgar, base, PIORA_SE_SOBE, PIORA_SE_DESCE };

if (require.main === module) {
  // npm run portao [-- <pasta-da-rodada>]  — compara a rodada (a última, se não disser) com a anterior.
  // Sai com código 0 e "PASSA", ou código 1 e "VOLTA PRO DEV" com os motivos — é o que a rotina lê.
  const fs = require("node:fs");
  const path = require("node:path");
// onde as rodadas são guardadas: loop.config.json → projeto.documentos.evolucao (padrão docs/evolucao)
function pastaDasRodadas(raiz) { try { return JSON.parse(require("node:fs").readFileSync(path.join(raiz, "loop.config.json"), "utf8")).projeto?.documentos?.evolucao || "docs/evolucao"; } catch { return "docs/evolucao"; } }

  const PASTA = path.join(process.cwd(), pastaDasRodadas(process.cwd()));
  const ids = fs.readdirSync(PASTA).filter((d) => fs.existsSync(path.join(PASTA, d, "rodada.json"))).sort();
  const id = process.argv[2] ? path.basename(path.resolve(process.argv[2])) : ids[ids.length - 1]; // aceita o nome ou o caminho da pasta
  const i = ids.indexOf(id);
  if (i < 0) { console.error(`não achei a rodada ${id}`); process.exit(2); }
  const ler = (d) => JSON.parse(fs.readFileSync(path.join(PASTA, d, "rodada.json"), "utf8"));
  const b = base(ids, id, ler);
  const r = julgar(b ? ler(b) : null, ler(id));
  // guarda o veredito na rodada: a próxima comparação pula as que voltaram
  const marcar = (v) => { try { const f = path.join(PASTA, id, "rodada.json"); const j = ler(id); j.portao = v; fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n"); } catch {} };
  if (r.passa) { marcar("PASSA"); console.log(`PASSA — ${id}${r.nota ? ` (${r.nota})` : ""}: nada piorou em relação a ${b || "nada"}${r.medido?.length ? `\nmedido: ${r.medido.join(" · ")}` : ""}`); process.exit(0); }
  marcar("VOLTA PRO DEV");
  console.log(`VOLTA PRO DEV — ${id} piorou em relação a ${b}:\n- ${r.motivos.join("\n- ")}`);
  process.exit(1);
}

