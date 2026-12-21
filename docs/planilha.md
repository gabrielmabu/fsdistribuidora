# O banco na planilha Google: como ligar (uma vez)

O sistema roda de graça no GitHub Pages, em **https://gabrielmabu.github.io/fsdistribuidora/sistema/**, e guarda tudo
numa planilha Google sua. Nada pago, nenhuma chave. A planilha já foi criada no seu Google Drive com os clientes das
bases antigas: **"F.S. Distribuidora — banco do sistema"**.

## 1. Ligar o script na planilha (5 minutos, no computador)

1. Abra a planilha "F.S. Distribuidora — banco do sistema" no Google Drive.
2. Menu **Extensões › Apps Script**. Apague o que estiver no editor e cole o arquivo inteiro
   [`planilha/Codigo.gs`](../planilha/Codigo.gs) (no GitHub, botão "Copy raw file"). Salve (ícone de disquete).
3. No alto do editor, escolha a função **configurar** e toque em **Executar**. O Google pede autorização: escolha
   sua conta › "Avançado" › "Acessar F.S. Distribuidora (não seguro)" › Permitir. (É o seu próprio script; o aviso
   aparece pra todo script que não passou pela loja do Google.) Ele pede a planilha e o Drive: o Drive é pra guardar
   as fotos dos comprovantes dos vales.
4. **Implantar › Nova implantação** › tipo **App da Web**:
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**

   Toque em Implantar e copie o **URL do app da Web** (começa com `https://script.google.com/macros/s/` e termina
   com `/exec`).

## 2. Ligar o primeiro celular e entrar como dono

1. Abra **https://gabrielmabu.github.io/fsdistribuidora/sistema/** no celular.
2. Cole o endereço do passo 1.4 e toque em **Ligar**.
3. É o primeiro acesso: escreva o seu nome e toque em **Criar e entrar**. Você vira o dono.
4. Dali em diante, cada um escolhe o próprio nome na entrada: **dono, financeiro e conferente** usam a senha
   **fs2027**; o **motorista** entra direto, sem senha (o aparelho lembra o último nome escolhido).

## 3. Arrumar o cadastro

- **Rotas:** na aba `rotas` da planilha, troque "Rota 1", a placa e o motorista de cada uma pelos de verdade
  (ou deixe pra fazer pelo próprio app depois — hoje é pela planilha).
- **Clientes sem rota:** as bases antigas não dizem a rota de ninguém. No app, **Clientes e preços** abre já nos
  "sem rota": em cada cliente, escolha a rota e confira o preço. A coluna `bairro_pelo_nome` da aba `clientes` ajuda
  (ela só lê o bairro que estava no nome, ex.: "BIRA PINA" → Pina). Também dá pra preencher a coluna `rota_id` (1 a 7)
  direto na planilha.
- **Pessoas:** no app, **Pessoas**: cadastre o financeiro, o conferente e cada motorista (com a rota dele). Lá
  embaixo aparece o **link pra mandar à equipe**: quem abre esse link já fica ligado à planilha e só escolhe o nome.

## Bom saber

- A planilha é o banco: dá pra olhar e corrigir à mão (um preço, a rota de um cliente). **Não mude os nomes das
  colunas** nem a coluna A (o id). Os celulares veem a correção na próxima vez que conversarem com a planilha.
- A aba `_log` guarda cada gravação (quem e quando). Não apague.
- Os preços estão em **centavos** (760 = R$ 7,60). O preço do cliente vazio usa o da aba `produtos`.
- A aba `historico_vendas` é só consulta (maio a julho de 2026, das bases antigas); o app não mexe nela.
- **Risco aceito pelo dono (21/12):** o site já abre ligado à planilha (o endereço está em `planilha/endereco.txt` e
  vai pro `docs/sistema/js/modo.js`). Como o código é público, o motorista entra sem senha e a senha fs2027 também
  está no código, qualquer pessoa que olhar o repositório consegue entrar. Pra fechar isso sem pedir link: tirar a
  senha do código (guardada só na planilha) e o dono aprovar cada celular novo de motorista. Endereço novo da
  planilha: troque o `planilha/endereco.txt` e rode `npm run sistema`.
- Mudou o `Codigo.gs` no GitHub? Cole de novo no editor e faça **Implantar › Gerenciar implantações › editar ›
  Versão: nova versão** (o endereço continua o mesmo).
- A demonstração com dados de exemplo continua em **/app/**: ela não mexe na planilha.
