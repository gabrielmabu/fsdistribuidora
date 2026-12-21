"use strict";
// A entrada no Chromium a 327px (decisão do dono: escolhe o nome; dono, financeiro e conferente com a senha padrão
// "fs2027", o motorista direto): a tela de entrada diz o que é no topo e tem "Entrar" como a ação principal sem
// rolar; o motorista entra sem senha e cai direto na rota dele, não abre o caixa da empresa e sai; o dono entra com a
// senha, cadastra uma pessoa e fica dentro pro resto do e2e. Chamado pelo test/e2e.js, no app de verdade e na demonstração.
const QUEM = { dono: "1", financeiro: "2", motorista1: "4" };
const SENHA = "fs2027";

async function entrarCom(pagina, id, senha) {
  await pagina.waitForSelector("#form-entrar");
  await pagina.selectOption("#quem-entra", id);
  if (senha) await pagina.fill("#senha", senha);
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
  // sem entrar, qualquer tela pede pra entrar
  await pagina.goto(base + "/#/financeiro");
  await pagina.waitForSelector("#form-entrar");
  conferir(`${rotulo}: sem entrar o caixa pede pra entrar`, (await pagina.locator("#form-pedido, #form-fechar, .rotas").count()) === 0);
  conferir(`${rotulo}: a senha só aparece depois de escolher o nome`, await pagina.isHidden("#campo-senha"));
  await pagina.selectOption("#quem-entra", QUEM.dono);
  conferir(`${rotulo}: o dono escolhe o nome e a senha aparece`, await pagina.isVisible("#senha"));
  await pagina.fill("#senha", "fs2026");
  await pagina.click("#form-entrar button[type=submit]");
  await pagina.waitForSelector("#erro-entrar:not([hidden])");
  conferir(`${rotulo}: senha errada avisa com frase inteira`, (await txt("#erro-entrar")).includes("Essa senha não confere"));
  // o motorista da Rota 1 entra (veio pela tela do financeiro, mas o caixa não é dele)
  await pagina.goto(base + "/#/");
  await pagina.selectOption("#quem-entra", QUEM.motorista1);
  conferir(`${rotulo}: o motorista não precisa de senha`, await pagina.isHidden("#campo-senha"));
  await entrarCom(pagina, QUEM.motorista1);
  await pagina.waitForSelector("#form-pedido");
  conferir(`${rotulo}: motorista entra sem senha e cai direto na rota dele`, (await txt("h1")).startsWith("Rota 1") && (await txt("#quem-nome")).includes("Josué"));
  await pagina.goto(base + "/#/financeiro/7");
  await pagina.waitForSelector(".aviso[role=alert]");
  conferir(`${rotulo}: motorista não abre o caixa da empresa`, (await txt(".aviso")).includes("Essa parte do sistema é só do dono e do financeiro: você entrou como motorista (Josué)"));
  await pagina.goto(base + "/#/motorista/2");
  await pagina.waitForSelector(".aviso[role=alert]");
  conferir(`${rotulo}: motorista não abre a rota dos outros`, (await txt(".aviso")).includes("só vê e lança o que é da sua rota"));
  await pagina.click("#sair");
  await pagina.waitForSelector("#form-entrar");
  conferir(`${rotulo}: sair volta pra entrada`, await pagina.isHidden("#quem"));
  // o dono entra e vê os 4 papéis; cadastra uma conferente e fica dentro
  conferir(`${rotulo}: o aparelho lembra o último nome escolhido`, (await pagina.inputValue("#quem-entra")) === QUEM.motorista1);
  // o financeiro cuida dos clientes (decisão do dono): cadastra com rota e preço, muda o cadastro, passa de rota e inativa
  await entrarCom(pagina, QUEM.financeiro, SENHA);
  await pagina.goto(base + "/#/financeiro");
  await pagina.click("#ir-clientes-fin");
  await pagina.waitForSelector(".cliente-novo summary");
  conferir(`${rotulo}: o financeiro abre Clientes e preços, sem a tabela de preços do dono`, (await pagina.locator("#form-tabela").count()) === 0);
  await pagina.locator(".cliente-novo summary").click();
  await pagina.fill("#n-nome", "Mercearia Nova");
  await pagina.fill("#n-tel", "(81) 97777-0000");
  await pagina.selectOption("#n-rota", "2");
  await pagina.fill("#n-pc", "12,50");
  conferir(`${rotulo}: o cadastro do cliente cabe em 327px`, await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
  await pagina.click("#form-novo-cli button[type=submit]");
  await pagina.waitForSelector("#aviso .sucesso");
  conferir(`${rotulo}: o financeiro cadastra o cliente com a rota e o preço`, (await txt("#aviso")).includes("Mercearia Nova cadastrado: Rota 2")
    && (await txt("#aviso")).includes("Crystal R$ 12,50") && (await txt(".clientes-lista")).includes("Mercearia Nova"));
  let linha = pagina.locator(".cliente-linha", { hasText: "Mercearia Nova" });
  await linha.locator("summary").click();
  await linha.locator("input[name=endereco]").fill("Rua da Feira, 10");
  await linha.locator("select[name=rota_id]").selectOption("3");
  await linha.locator("button[type=submit]").click();
  await pagina.waitForFunction(() => document.querySelector("#aviso").textContent.includes("Rota 3"));
  conferir(`${rotulo}: o financeiro muda o cadastro e passa o cliente pra outra rota`, (await txt("#aviso")).includes("Mercearia Nova: Rota 3"));
  linha = pagina.locator(".cliente-linha", { hasText: "Mercearia Nova" });
  await linha.locator("summary").click();
  await linha.locator(".alternar-ativo").click();
  await pagina.waitForFunction(() => document.querySelector("#aviso").textContent.includes("inativado"));
  conferir(`${rotulo}: o financeiro inativa o cliente e ele sai da lista`, (await pagina.locator(".cliente-linha", { hasText: "Mercearia Nova" }).count()) === 0
    && (await txt("#c-rota")).includes("Inativos (1)") && await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
  await pagina.click("#sair");
  await entrarCom(pagina, QUEM.dono, SENHA);
  await pagina.waitForSelector(".papel");
  await pagina.click("#ir-pessoas");
  await pagina.waitForSelector("#form-pessoa");
  await pagina.fill("#p-nome", "Rita");
  await pagina.check("#form-pessoa input[name=papel][value=conferente]");
  conferir(`${rotulo}: a rota só aparece pro motorista`, await pagina.isHidden("#campo-rota"));
  await pagina.click("#form-pessoa button[type=submit]");
  await pagina.waitForSelector("#aviso .sucesso");
  conferir(`${rotulo}: dono cadastra uma pessoa`, (await txt("#aviso")).includes("Rita cadastrado como conferente de carga")
    && (await txt(".pessoas")).includes("Rita") && await pagina.evaluate(() => document.documentElement.scrollWidth <= 327));
  await pagina.goto(base + "/#/");
  await pagina.waitForSelector(".papel");
};
module.exports.entrarCom = entrarCom;
