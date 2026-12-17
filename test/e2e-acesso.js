"use strict";
// A entrada com o PIN, no Chromium a 327px: a tela de entrada diz o que é no topo e tem o PIN como a ação principal
// sem rolar; o motorista entra e cai direto na rota dele, não abre o caixa da empresa e sai; o dono entra, cadastra
// uma pessoa e fica dentro pro resto do e2e. Chamado pelo test/e2e.js, no app de verdade e na demonstração.
const PIN = { dono: "1212", motorista1: "4001" };

async function entrarCom(pagina, pin) {
  await pagina.waitForSelector("#form-entrar");
  await pagina.fill("#pin", pin);
  await pagina.click("#form-entrar button[type=submit]");
  await pagina.waitForFunction(() => document.body.dataset.pronto && document.body.dataset.pronto !== "#/entrar");
}

module.exports = async function acesso(pagina, base, conferir, rotulo) {
  const txt = async (sel) => (await pagina.textContent(sel)).replace(/\s+/g, " ").trim();
  await pagina.goto(base + "/#/");
  await pagina.evaluate(() => localStorage.clear());
  await pagina.reload();
  await pagina.waitForSelector("#form-entrar");
  const topo = await pagina.evaluate(() => {
    const h = innerHeight, frase = document.querySelector("#o-que-e").getBoundingClientRect(), botao = document.querySelector("#form-entrar button[type=submit]").getBoundingClientRect();
    const cheios = [...document.querySelectorAll(".botao.primario")].filter((b) => b.offsetParent);
    return { fraseNoTopo: frase.top < 200, botaoSemRolar: botao.bottom <= h, umaAcao: cheios.length === 1, rola: document.documentElement.scrollWidth > 327,
      frase: document.querySelector("#o-que-e").textContent };
  });
  conferir(`${rotulo}: a tela inicial diz o que é no topo e tem uma ação principal sem rolar`, topo.fraseNoTopo && topo.botaoSemRolar && topo.umaAcao && !topo.rola
    && /7 rotas/.test(topo.frase));
  // sem entrar, qualquer tela pede o PIN
  await pagina.goto(base + "/#/financeiro");
  await pagina.waitForSelector("#form-entrar");
  conferir(`${rotulo}: sem PIN o caixa pede pra entrar`, (await pagina.locator("#form-pedido, #form-fechar, .rotas").count()) === 0);
  await pagina.fill("#pin", "9081");
  await pagina.click("#form-entrar button[type=submit]");
  await pagina.waitForSelector("#erro-entrar:not([hidden])");
  conferir(`${rotulo}: PIN errado avisa com frase inteira`, (await txt("#erro-entrar")).includes("Esse PIN não confere"));
  // o motorista da Rota 1 entra (veio pela tela do financeiro, mas o caixa não é dele)
  await pagina.goto(base + "/#/");
  await entrarCom(pagina, PIN.motorista1);
  await pagina.waitForSelector("#form-pedido");
  conferir(`${rotulo}: motorista entra com o PIN e cai direto na rota dele`, (await txt("h1")).startsWith("Rota 1") && (await txt("#quem-nome")).includes("Josué"));
  await pagina.goto(base + "/#/financeiro/7");
  await pagina.waitForSelector(".aviso[role=alert]");
  conferir(`${rotulo}: motorista não abre o caixa da empresa`, (await txt(".aviso")).includes("Essa parte do sistema é só do dono e do financeiro: você entrou como motorista (Josué)"));
  await pagina.goto(base + "/#/motorista/2");
  await pagina.waitForSelector(".aviso[role=alert]");
  conferir(`${rotulo}: motorista não abre a rota dos outros`, (await txt(".aviso")).includes("só vê e lança o que é da sua rota"));
  await pagina.click("#sair");
  await pagina.waitForSelector("#form-entrar");
  conferir(`${rotulo}: sair volta pro PIN`, await pagina.isHidden("#quem"));
  // o dono entra e vê os 4 papéis; cadastra uma conferente e fica dentro
  await entrarCom(pagina, PIN.dono);
  await pagina.waitForSelector(".papel");
  await pagina.click("#ir-pessoas");
  await pagina.waitForSelector("#form-pessoa");
  await pagina.fill("#p-nome", "Rita");
  await pagina.check("#form-pessoa input[name=papel][value=conferente]");
  conferir(`${rotulo}: a rota só aparece pro motorista`, await pagina.isHidden("#campo-rota"));
  await pagina.fill("#p-pin", "5820");
  await pagina.click("#form-pessoa button[type=submit]");
  await pagina.waitForSelector("#aviso .sucesso");
  conferir(`${rotulo}: dono cadastra uma pessoa com PIN`, (await txt("#aviso")).includes("Rita cadastrado como conferente de carga")
    && (await txt(".pessoas")).includes("Rita") && await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
  await pagina.goto(base + "/#/");
  await pagina.waitForSelector(".papel");
};
module.exports.entrarCom = entrarCom;
