# Proposta do Designer: um conjunto de ícones da F.S. Distribuidora (SVG feito no projeto)

Data: 2026-12-16 18:40 · Rodada: caixa em módulo (Dev + Designer)

## O problema, com os números do juiz cego

Última medição (`docs/evolucao/2026-12-16-1516-dev/rodada.json` → `design.juiz`, 3 juízes): **35 itens não atendem**.

- **"Ícones de UM mesmo conjunto dão contexto às ações e às informações — a tela não é só texto e botão" falha nas 7
  telas** (7 dos 35). Os juízes: "Não há nenhum ícone; a tela é só texto e cartões"; "produtos, pagamento e tipos de
  vale são só texto".
- "Ilustração vetorial no tema do negócio" também falha nas 7, e "o mesmo nível de acabamento das referências" nas 7:
  as duas dependem de a tela deixar de ser só texto, e ícones são o primeiro degrau.
- Nos prints (`4-rotas-conferente.jpg`, `2-pedido.jpg`): sete cartões de rota iguais, só texto; os papéis da tela
  inicial sem nada que diga "motorista" ou "conferente" de relance.

## A régua consultada

- Biblioteca de padrões (`config.design.telas`): todas as tarefas pedem o conjunto de ícones.
- Guia web `accessibility` (Modern Web Guidance): ícone decorativo ao lado de texto leva `aria-hidden="true"`; ícone
  sozinho num botão precisa de nome acessível; nunca `aria-hidden` em quem recebe foco.
- Guia web `form-factor-adaptation`: o ícone não diminui o alvo de toque (continua ≥ 44px, o app usa 48px).

## O plano, em passos pequenos

1. **(design)** `public/icones.svg`: um sprite com ~10 símbolos feitos no projeto (traço 2px, cantos redondos, 24×24,
   `currentColor`, azul #0a56bd da logo): garrafão 20L, caminhão, prancheta (conferente), cifrão/caixa (financeiro),
   pessoa (dono), pix, recibo (vale), câmera (foto), cliente/casa, alerta. Entram, decorativos ao lado do texto, nos
   4 papéis da tela inicial, nos cartões das rotas (caminhão + etapa), nos botões "Lançar pedido"/"Lançar vale", nas
   marcas Crystal/Iaiá do pedido e no resumo do dia. Licença: feitos na rodada (sem terceiro); se usar biblioteca
   aberta (ex.: Lucide, ISC), recolorida e com a licença no diário.
2. Ilustração do ramo (caminhão com garrafões, em linha com a logo) nos pontos de respiro: boas-vindas, lista vazia,
   caixa fechado.
3. As listas (pedidos, rotas, extrato) com o valor alinhado à direita e o ícone da situação na frente, no lugar da
   faixa amarela/verde/vermelha de fundo — a cor de destaque volta a ser só o azul.

## O número que vai mudar

- **Juiz cego `nao_atende`: 35 → no máximo 28** ao fim do passo 1 (o item de ícones passa nas 7 telas).
- Ao fim do passo 2: **no máximo 21** (a ilustração do tema passa nas 7).

Copiar o padrão (ícone de traço de um conjunto só, ao lado do rótulo), nunca a marca nem a arte das referências.

**Veredito (2026-12-16, pelo arquiteto da rodada dos padrões comuns):** cumpriu em parte — o item de ícones caiu de
11 telas pra 0 (o juiz de `docs/evolucao/2026-12-16-1859-dev`), mas o total foi de 50 → 43 nas 11 telas, não ≤ 28:
a ilustração, que entrou só nos respiros, continua falhando em 8 telas. O resto vira a proposta
`2026-12-16-1925-padroes-comuns-de-tela.md` (a ilustração no cabeçalho comum de toda tela).
