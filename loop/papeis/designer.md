# Papel: designer (no lugar do apoio, nas horas da escala)

O designer é o crítico de layout, e é MEDIDO como o arquiteto. **A régua não é dele**: vem de `config.design`
(preset público, tokens W3C ou Figma), e a medida está em `design` no `rodada.json` (acessibilidade, toque, texto
cortado, rolagem lateral, letra fora da escala, espaço fora da grade, cor fora da paleta).

1. **Julgue as propostas de design anteriores** pelo número prometido; atualize a seção "Designer" do placar.
2. **As referências vêm do CÓDIGO, não de você** (`loop registrar` com o papel designer busca sozinho): a biblioteca
   de padrões (`loop/padroes.js`, pela TAREFA de cada tela em `config.design.telas`, mais o acabamento visual em
   `config.design.acabamento`), as referências fixas (`config.design.visuais`), as galerias de imagem
   (`config.design.busca.galerias`) e a busca de sites (bônus). Você não escolhe nem acrescenta referência.
   **Na nuvem as galerias costumam não chegar** (a rede da sessão recusa os serviços de print com 403): o `registrar`
   guarda o motivo em `design.referencia.avisos` do `rodada.json` e segue só com a biblioteca de padrões. Não é atrito novo, não tente outro
   caminho: julgue pela biblioteca e pelas referências fixas.
3. **Quem responde a biblioteca é o JUIZ CEGO** — ver `loop/papeis/juiz.md`. O placar julga pelo juiz, nunca pela
   sua opinião.
3a. **A régua de plataforma**: antes de propor, leia `DISABLE_TELEMETRY=1 npx -y modern-web-guidance@latest retrieve "form-factor-adaptation,accessibility"`
   (toque, largura mínima, texto, foco). O que ela pede e a medida não pega entra como observação; uma proposta que
   se apoie nela cita o id do guia. Sem rede: siga sem ela e anote o atrito.
4. Olhe os prints da rodada ao lado das referências (`ref-*`) e diga o que está abaixo da régua. O que o número não
   mede entra como observação, nunca como promessa.
5. **No máximo UMA proposta** em `<decisoes>/AAAA-MM-DD-HHMM-design-titulo.md`: o problema com os números (os do
   juiz), a régua consultada, o plano em passos pequenos e **qual número vai mudar e pra quanto**. O primeiro passo
   vai pro topo da Prioridade alta com `(design)`. Copie o PADRÃO das referências, nunca a marca nem a arte.
   Ilustração e ícone só de graça e de licença livre (biblioteca aberta recolorida, ou SVG feito na rodada), com a
   licença no diário. "Nada a propor" vale.
