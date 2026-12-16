"use strict";
// A BIBLIOTECA DE PADRÕES vem dentro da ferramenta: a referência que funciona sem rede, sem chave e sem
// configuração. Um tipo de tela é uma TAREFA ("acompanhar a vez", "escolher horário"), não um nicho: a tela de
// fila de um salão, de um hospital e de um food truck resolve a mesma coisa.
// Cada item é algo que se CONFERE olhando o print, e diz de que guia público saiu. O crítico responde
// "atende" ou "não atende" item por item, com a prova no print — nunca "ficou bonito".
// Fontes: Material Design 3 (M3), Apple Human Interface Guidelines (HIG), heurísticas de Nielsen (NN),
// WCAG 2.2 (WCAG), GOV.UK Design System (GOVUK).

const PADROES = {
  "acompanhar-status": {
    nome: "Acompanhar uma espera (fila, pedido, entrega)",
    itens: [
      ["A informação que a pessoa veio ver (a posição, o status) é a MAIOR coisa da tela e aparece sem rolar", "NN: visibilidade do status"],
      ["O que acontece a seguir está dito em frase (\"faltam 3 pessoas, uns 20 minutos\"), não só um número solto", "NN: correspondência com o mundo real"],
      ["Fica claro que a tela se atualiza sozinha, e o que acontece quando a conexão cai", "NN: visibilidade do status"],
      ["Há uma saída visível e reversível (sair da fila, cancelar), longe da ação principal", "NN: controle e liberdade; HIG: ações destrutivas"],
      ["A mudança de estado importante (chegou a vez) muda a tela inteira, não só um texto", "M3: hierarquia de ênfase"],
    ],
  },
  "painel-operador": {
    nome: "Painel de quem opera (andar a fila, atender, dar baixa, uma lista de trabalho)",
    itens: [
      ["A ação mais frequente DESTA tela é a mais fácil de tocar: o maior botão, no alcance do polegar, sem rolar. Numa lista de trabalho sem ação de lote (pátio, estoque), vale abrir o item com um toque na linha inteira", "M3: botão de ênfase alta; HIG: alcance"],
      ["Cada item da lista tem UMA ação principal destacada; as outras são secundárias e menores", "M3: hierarquia de botões"],
      ["Ação que não se desfaz pede confirmação ou oferece desfazer", "NN: prevenção de erro; M3: snackbar com desfazer"],
      ["O estado atual (quem está sendo atendido, quantos esperam, quantos há em cada etapa) se lê de relance, no topo", "NN: visibilidade do status"],
      ["A lista longa não empurra a ação principal pra fora da tela", "M3: botão fixo / barra inferior"],
      ["Alvos de toque de pelo menos 48px e separados entre si", "M3; WCAG 2.5.8"],
      ["A lista é compacta: dá pra ver vários itens numa tela de celular sem rolar, e os botões grandes ficam só no item em que se está agindo agora", "M3: listas e densidade; NN: divulgação progressiva"],
    ],
  },
  // vale pra QUALQUER tela: o acabamento. Os itens com "referência" se respondem olhando as imagens de referência
  // da rodada (galeria buscada pelo código e as que o dono guardou) ao lado da tela.
  "acabamento-visual": {
    nome: "Acabamento visual (vale pra qualquer tela)",
    itens: [
      ["Uma cor de destaque só, usada nas ações principais e no que está ativo; o resto é neutro", "M3: cor de ênfase; HIG: cor de destaque"],
      ["Tem identidade: o nome e a cor da marca aparecem e se repetem iguais entre as telas", "M3: tema; NN: consistência"],
      ["Cartões, botões e etiquetas têm o mesmo arredondamento, a mesma borda ou sombra e o mesmo espaço interno", "M3: formas e elevação"],
      ["Hierarquia de texto em três níveis que se distinguem de relance (título, nome, detalhe), por peso e tamanho, não só por cor", "M3: escala tipográfica"],
      ["Ícones de UM mesmo conjunto dão contexto às ações e às informações — a tela não é só texto e botão", "M3: ícones; HIG: SF Symbols"],
      ["Tem ilustração vetorial no TEMA do negócio (as pessoas, as ferramentas e o lugar do ramo), na cor da marca, nos pontos de respiro (vazio, boas-vindas, sucesso) — não clipart genérico", "M3: ilustração; NN: estados vazios"],
      ["Ao lado das imagens de referência, a tela parece do mesmo nível de acabamento — não um formulário genérico", "comparação com as referências da rodada"],
    ],
  },
  "escolher-horario": {
    nome: "Escolher dia e horário",
    itens: [
      ["Só aparecem horários que dá pra escolher; o indisponível some ou fica claramente desligado", "NN: prevenção de erro"],
      ["O dia escolhido e o serviço escolhido continuam visíveis enquanto escolhe a hora", "NN: reconhecer em vez de lembrar"],
      ["Os horários são botões grandes em grade, não uma lista suspensa", "M3: chips; HIG: alvos de toque"],
      ["Antes de confirmar, um resumo diz o quê, quando, quanto tempo e quanto custa", "GOVUK: confira suas respostas"],
      ["Depois de confirmar, a tela diz o que foi marcado e como desmarcar", "NN: visibilidade do status"],
    ],
  },
  "formulario-curto": {
    nome: "Formulário curto (entrar numa lista, cadastro rápido)",
    itens: [
      ["Pede só o que é indispensável; o opcional diz que é opcional", "GOVUK: pergunte só o necessário"],
      ["Cada campo tem rótulo visível em cima (não só o texto de exemplo dentro)", "GOVUK; WCAG 3.3.2"],
      ["O teclado certo abre (número pra telefone) e o campo não fica atrás do teclado", "HIG: tipos de teclado"],
      ["O erro aparece junto do campo, em frase que diz como corrigir", "GOVUK: mensagens de erro; NN: ajudar a se recuperar"],
      ["Um botão principal só, com o verbo do que vai acontecer (\"Entrar na fila\")", "GOVUK: botões; M3: botão de ênfase alta"],
    ],
  },
  "tela-publica": {
    nome: "Tela de PAREDE (TV, totem de leitura a distância) — a página que o cliente abre no próprio celular é pagina-do-cliente",
    itens: [
      ["Lê-se a 3 metros: o texto principal é enorme e o contraste é alto", "WCAG 1.4.3; legibilidade a distância"],
      ["A chamada importante (próximo atendido) domina a tela e chama atenção quando muda", "M3: ênfase; NN: visibilidade do status"],
      ["Nenhum dado pessoal além do mínimo (primeiro nome e inicial)", "privacidade"],
      ["Como participar (o QR) está explicado em uma frase, perto do código", "NN: ajuda e documentação"],
      ["A tela não depende de toque e não tem nada que só funciona com mouse", "uso em parede"],
    ],
  },
  "ranking": {
    nome: "Ranking, placar ou competição (quem está na frente)",
    itens: [
      ["A posição de QUEM ESTÁ OLHANDO aparece sem rolar, mesmo que ele não esteja no topo", "NN: visibilidade do status; relevância pessoal"],
      ["Diz em frase o que conta pro ranking e de quando a quando (\"presenças dos últimos 30 dias\")", "NN: correspondência com o mundo real"],
      ["O que falta pra subir uma posição está dito (\"mais 2 treinos passa a Ana\")", "NN: ajudar a decidir o próximo passo"],
      ["Empate e quem ainda não pontuou têm tratamento claro, sem lista vazia sem explicação", "NN: estados vazios"],
      ["Os primeiros se destacam, mas a lista inteira continua legível e compacta", "M3: listas e hierarquia"],
    ],
  },
  "conteudo-detalhe": {
    nome: "Ver o detalhe de um conteúdo (plano, ficha, receita, roteiro)",
    itens: [
      ["O que a pessoa faz AGORA (o treino de hoje, o próximo passo) vem primeiro, antes do conteúdo inteiro", "NN: divulgação progressiva"],
      ["Cada parte (exercício, passo) se lê de relance: nome grande, os números (séries, repetições, tempo) juntos e alinhados", "M3: listas; escala tipográfica"],
      ["Dá pra marcar o que já foi feito, com um toque, e o progresso aparece", "NN: visibilidade do status"],
      ["Termos técnicos têm explicação curta ou exemplo", "NN: correspondência com o mundo real"],
    ],
  },
  "confirmar-presenca": {
    nome: "Confirmar presença ou registrar uma ação (check-in, vou / não vou)",
    itens: [
      ["A pergunta e as respostas cabem numa tela e se respondem com UM toque", "NN: eficiência; HIG: alvos de toque"],
      ["Depois de responder, a tela diz o que ficou registrado e deixa trocar a resposta", "NN: controle e liberdade"],
      ["Data, hora e lugar do que se está confirmando aparecem junto da pergunta", "NN: reconhecer em vez de lembrar"],
      ["Quantos já confirmaram aparece (quando faz sentido pro grupo), sem expor quem não confirmou", "privacidade; prova social"],
    ],
  },
  "ficha-editavel": {
    nome: "Editar um registro com itens e total (ordem de serviço, orçamento, pedido, comanda)",
    itens: [
      ["O cabeçalho diz de quem é e em que etapa está (cliente, veículo ou mesa, e o status), no topo, sem rolar", "NN: visibilidade do status"],
      ["Cada item da lista se lê numa linha: descrição, quantidade e valor alinhados à direita; peça e serviço se distinguem", "M3: listas; GOVUK: summary list"],
      ["O total aparece sempre, perto da lista, e muda na hora quando um item entra ou sai", "NN: visibilidade do status"],
      ["Tirar um item pede confirmação ou oferece desfazer, e o botão de tirar é menor que o de seguir", "NN: prevenção de erro; M3: hierarquia de botões"],
      ["A ação que avança a etapa (enviar, aprovar, concluir) é UMA só, destacada, e diz pra qual etapa vai", "M3: botão de ênfase alta; NN: correspondência com o mundo real"],
    ],
  },
  "pagina-do-cliente": {
    nome: "Página do cliente (ele abre um link no próprio celular, decide e confirma: aprovar orçamento, ver pedido)",
    itens: [
      ["Diz de quem vem e do que se trata no topo (o nome do negócio, o que está sendo pedido), sem login nem cadastro", "NN: correspondência com o mundo real; confiança"],
      ["O que se decide (o valor, a data, os itens) se lê inteiro antes do botão, em letra de celular", "NN: reconhecer em vez de lembrar"],
      ["A decisão são no máximo dois botões com o verbo (\"Aprovar orçamento\", \"Recusar\"), e o principal se destaca", "M3: hierarquia de botões; GOVUK: botões"],
      ["Depois de decidir, a página diz o que ficou registrado e o que acontece agora; abrir o link de novo mostra a mesma resposta", "NN: visibilidade do status; prevenção de erro"],
      ["Link vencido ou que não existe vira frase que diz o que fazer (falar com o negócio), nunca página de erro", "NN: ajudar a se recuperar"],
    ],
  },
  "linha-do-tempo": {
    nome: "Linha do tempo de leitura (histórico de um veículo, de um cliente, de um pedido)",
    itens: [
      ["O mais novo vem primeiro, e cada registro diz QUANDO em data que se lê (\"12/03/2026\", \"há 3 meses\")", "NN: correspondência com o mundo real"],
      ["Cada registro se lê de relance numa linha ou duas: o que foi feito e quanto custou, alinhados", "M3: listas; escala tipográfica"],
      ["O resumo (quantas vezes, total gasto, a última visita) aparece no topo, antes da lista", "NN: visibilidade do status"],
      ["Tocar num registro leva ao detalhe dele; a tela em si não tem botão de editar", "NN: consistência"],
      ["Sem registro nenhum, a tela diz isso em frase e o que fazer, em vez de uma lista vazia", "NN: estados vazios"],
    ],
  },
  "contagem": {
    nome: "Contagem de estoque ou de carga (contar o que tem, item por item, no celular)",
    itens: [
      ["Cada item a contar tem o número grande e botões de menos e mais de pelo menos 48px; dá pra digitar o número também", "M3: alvo de toque; WCAG 2.5.8"],
      ["Os tipos que se confundem (marca, estado: bom, avariado, vazio) ficam separados e rotulados por extenso, nunca só por cor", "WCAG 1.4.1; NN: prevenção de erro"],
      ["O que já foi contado e o que falta se veem de relance (ex.: \"3 de 5 contados\")", "NN: visibilidade do status"],
      ["Gravar a contagem é uma ação só, fixa no alcance do polegar, e diz o que foi gravado", "M3: botão fixo; NN: visibilidade do status"],
      ["Contagem gravada pode ser corrigida, e a tela diz quem contou e quando", "NN: controle e liberdade"],
    ],
  },
  "confronto": {
    nome: "Confronto do esperado com o contado (conferência, fechamento, conciliação)",
    itens: [
      ["Para cada linha, o esperado, o contado e a DIFERENÇA lado a lado, com a diferença em destaque", "NN: correspondência com o mundo real"],
      ["Bate ou não bate se lê em palavra e ícone (\"Bate\", \"Falta 1\", \"Sobra 2\"), não só em cor", "WCAG 1.4.1"],
      ["O resultado geral (tudo bate, ou quantas linhas não batem) vem no topo, antes do detalhe", "NN: visibilidade do status"],
      ["As linhas que não batem vêm primeiro, ou dá pra filtrar só elas", "NN: flexibilidade e eficiência"],
      ["Diz de onde vem o esperado (os pedidos lançados, a carga da manhã) e leva até ele", "NN: reconhecer em vez de lembrar"],
    ],
  },
  "pagina-inicial": {
    nome: "Página inicial (o que é e por onde começar)",
    itens: [
      ["Diz em uma frase o que é e pra quem é, no topo", "NN: primeira impressão"],
      ["Uma ação principal clara pra começar, sem rolar", "M3: botão de ênfase alta"],
      ["Mostra o produto funcionando (exemplo, demonstração) antes de pedir cadastro", "NN: reconhecer em vez de lembrar"],
    ],
  },
};

function padraoDe(tipo) { return PADROES[tipo] ? { tipo, ...PADROES[tipo] } : null; }

module.exports = { PADROES, padraoDe };
