"use strict";
// A SAÚDE DO CÓDIGO em números, pela configuração (loop.config.json → saude) — nada aqui sabe qual é o app.
//   arquivos, pastas, extensoes, ignorar: o que entra na conta de linhas (as pastas contam as subpastas também;
//     node_modules e pastas que começam com "." ficam de fora; `ignorar` vale pro nome do arquivo ou da subpasta)
//   limite_linhas: acima disso o arquivo é "grande demais"
//   testes: a pasta dos testes; contar: { nome: "regex" } — contado no texto dos testes (ex.: quantos test( há)
//   rotas (opcional): { arquivo, padrao (o 1º grupo é o caminho), prefixo, pedacos_ignorados } — ou { lista: ["/api/…"] }
//     pra app que atende a API por um despachante só (sem app.get uma a uma); arquivo+padrao e lista somam — a rota "tem teste"
//     se o último pedaço fixo dela aparece nos testes (aproximação: serve pra tendência, não pra auditoria)
const fs = require("node:fs");
const path = require("node:path");

function medirSaude(raiz, cfg = {}) {
  const ler = (f) => { try { return fs.readFileSync(path.join(raiz, f), "utf8"); } catch { return ""; } };
  const ext = new RegExp(`\\.(${(cfg.extensoes || ["js"]).join("|")})$`);
  const ign = new Set(cfg.ignorar || []);
  const daPasta = (d) => {
    let itens; try { itens = fs.readdirSync(path.join(raiz, d), { withFileTypes: true }); } catch { return []; }
    return itens.flatMap((e) => {
      if (ign.has(e.name) || e.name.startsWith(".") || e.name === "node_modules") return [];
      if (e.isDirectory()) return daPasta(`${d}/${e.name}`);
      return ext.test(e.name) ? [`${d}/${e.name}`] : [];
    });
  };
  const arquivos = [...new Set([...(cfg.arquivos || []), ...(cfg.pastas || []).flatMap(daPasta)])];
  const linhas = Object.fromEntries(arquivos.map((f) => [f, ler(f).split("\n").length]));
  const maior = Object.entries(linhas).sort((a, b) => b[1] - a[1])[0] || ["-", 0];
  const pastaTestes = cfg.testes || "test";
  const testes = fs.existsSync(path.join(raiz, pastaTestes)) ? fs.readdirSync(path.join(raiz, pastaTestes)).map((f) => ler(`${pastaTestes}/${f}`)).join("\n") : "";
  const limite = cfg.limite_linhas || 600;
  const out = {
    linhas_total: Object.values(linhas).reduce((a, b) => a + b, 0),
    maior_arquivo: `${maior[0]} (${maior[1]})`,
    [`arquivos_acima_${limite}`]: Object.entries(linhas).filter(([, n]) => n > limite).map(([f]) => f),
  };
  for (const [nome, rx] of Object.entries(cfg.contar || {})) out[nome] = (testes.match(new RegExp(rx, "gm")) || []).length;
  if (cfg.rotas) {
    const r = cfg.rotas;
    const doArquivo = r.arquivo && r.padrao ? [...ler(r.arquivo).matchAll(new RegExp(r.padrao, "g"))].map((m) => m[1]) : [];
    const rotas = [...new Set([...doArquivo, ...(r.lista || [])])].filter((x) => x.startsWith(r.prefixo || "/"));
    const ign = new Set(r.pedacos_ignorados || []);
    const semTeste = rotas.filter((rota) => {
      const fixos = rota.split("/").filter((x) => x && !x.startsWith(":") && !ign.has(x));
      return fixos.length ? !new RegExp("/" + fixos[fixos.length - 1] + "(?![a-z])").test(testes) : !testes.includes(rota.split(":")[0]);
    });
    Object.assign(out, { rotas_api: rotas.length, rotas_sem_teste_aparente: semTeste.length, quais_sem_teste: semTeste });
  }
  return out;
}

module.exports = { medirSaude };
