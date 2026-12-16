# Montagem: pra quem é, as tarefas e o nome

**Decidido pelo loop — o dono pode trocar em `produto.decidido_pelo_dono` e escrevendo a `docs/visao.md`.**
A visão ainda está só com as perguntas, então a montagem decidiu com critério de mercado.

## O que o mercado faz (buscas de 14/12/2026)

- Apps de banho e tosa no Brasil (4Pets Business, Peti, PetZen & Spa, Bable Pet): agendamento, perfil do pet,
  histórico do último banho, lembrete, e **acompanhar o status do pet durante o serviço**.
- Lá fora (PawOps, Doastly, Twin Tails, TablesReady): check-in na recepção e **aviso de "pronto pra buscar"** — a
  pergunta que mais chega no WhatsApp do pet shop é "já está pronto?".

## Pra quem é

O pet shop de bairro com banho e tosa. Quem abre o app todo dia é a **recepção** (o celular do balcão), do começo
ao fim do expediente; o **tutor** abre um link no celular dele enquanto espera o pet.

## As tarefas (o "Serve: tarefa N" do backlog)

1. A recepção vê os banhos do dia e anda cada pet de estado: agendado → chegou → no banho → pronto pra buscar → entregue.
2. O tutor acompanha pelo link em que pé está o banho do pet dele, sem ligar pro pet shop.
3. O tutor marca banho ou tosa num horário livre.
4. A recepção cadastra o pet com raça, porte e cuidados (alergia, medo de secador, morde).
5. O histórico do pet: quando foi o último banho e o que foi feito.

## O que NÃO é

Loja de produtos, pagamento, prontuário veterinário/vacina, aviso por WhatsApp ou SMS (pede serviço pago ou
cadastro: vira `[!]` se aparecer), câmera ao vivo.

## O nome: **Patinha Pronta**

Opções: "Banho Marcado" (diz só o agendamento), "Pet no Ponto" (ambíguo), **"Patinha Pronta"** — diz o momento que
o tutor espera ("está pronto?"), é curto, fácil de falar e de digitar. Busca por "Patinha Pronta" app pet shop não
achou produto com esse nome.

## A montagem entrega

As telas das tarefas 1 e 2: o **Painel do dia** (`/painel#k=<chave>`) e o **Acompanhar o banho** (`/pet/<código>`),
mais a página inicial. A tela pública do tutor mostra só o nome do pet, o serviço, o horário e o estado — nunca o
nome nem o telefone do tutor (régua, item 4).
