// "A mesma tela": o ruído do JPEG espalha pixels diferentes soltos; uma mudança de verdade (uma borda que trocou de
// cor, um texto novo) junta pixels diferentes no mesmo pedaço da imagem. Por isso a conta é por bloco de 8×8 (o bloco
// do JPEG): um bloco mudou quando 8 ou mais pixels dele mudaram de verdade; a tela é a mesma quando nenhum bloco mudou.
// Uma porcentagem da imagem inteira escondia mudança pequena numa página longa (a borda de 4 botões ficava abaixo de 0,2%).
// Função pura, sem dependência: roda no Node (teste) e dentro do Chromium (page.evaluate, pela fonte).
function mesmaTela(da, db, largura, altura) {
  const LADO = 8, PIXELS_POR_BLOCO = 8, LIMIAR = 60;
  if (da.length !== db.length || da.length !== largura * altura * 4) return false;
  const colunas = Math.ceil(largura / LADO);
  const contagem = new Map();
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      const k = (y * largura + x) * 4;
      if (Math.abs(da[k] - db[k]) + Math.abs(da[k + 1] - db[k + 1]) + Math.abs(da[k + 2] - db[k + 2]) <= LIMIAR) continue;
      const bloco = Math.floor(y / LADO) * colunas + Math.floor(x / LADO);
      const n = (contagem.get(bloco) || 0) + 1;
      if (n >= PIXELS_POR_BLOCO) return false;
      contagem.set(bloco, n);
    }
  }
  return true;
}

module.exports = { mesmaTela };
