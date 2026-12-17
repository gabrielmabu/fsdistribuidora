"""Migra as bases antigas da F.S. Distribuidora (relatórios "pivot" de vendas: Cliente, Data da venda, Detalhes do
item, Valor unitário, Quantidade) para a planilha do sistema: escreve um .xlsx com as abas do app (produtos, rotas,
clientes, pessoas) e o histórico, pra subir no Google Drive convertido em Planilhas Google.

    python3 scripts/migrar_bases.py SAIDA.xlsx base1.xlsx base2.xlsx ...

Os dados dos clientes NÃO entram no repositório (ele é público): só este script.
- cliente: o nome repetido com outra grafia (acento, maiúscula, espaço, ponto no fim) vira um só;
- preço de cada cliente: o MAIOR de cada marca (Crystal 20L e Iaiá 20L), em centavos — decisão do dono: "o preço não
  baixa, só aumenta, se tiver um recente mais barato, considerar o mais caro";
  o preço unitário acima do teto de cada marca (TETO) não conta: nas bases ele é o total de 2 ou mais águas lançado
  como unitário (R$ 15,20 = 2 × 7,60; R$ 28,50…). Fica no histórico e na coluna "migracao", pro dono conferir;
- preço da tabela: o mais comum entre os preços dos clientes;
- rota: as bases não dizem; o cliente entra "sem rota" e o dono põe na rota pelo app (Clientes e preços) ou na aba;
- os itens que não são Crystal 20L nem Iaiá 20L (Crystal 10L, envase…) ficam só no histórico.
"""
import collections
import re
import sys
import unicodedata

import openpyxl
from openpyxl.styles import Font

PRODUTO = {"CRYSTAL 20 L": "crystal", "IAIÁ 20 LITROS": "iaia"}
BAIRROS = ["Boa Viagem", "Pina", "Prazeres", "Imbiribeira", "Ipsep", "Vitória", "Piedade", "Barra de Jangada", "Gravatá",
           "Pombos", "Cha Grande", "Santa Maria", "Areias", "Lagoa do Araçá", "Coquinhos", "Cucurana", "Torre", "Av Recife", "Praça"]


def chave(nome):
    t = unicodedata.normalize("NFD", str(nome)).encode("ascii", "ignore").decode().lower()
    t = re.sub(r"[.\s]+$", "", t)
    return re.sub(r"\s+", " ", t).strip()


def data_iso(d):
    m = re.match(r"(\d{2})/(\d{2})/(\d{4})$", str(d or "").strip())
    return f"{m.group(3)}-{m.group(2)}-{m.group(1)}" if m else None


def ler(arquivos):
    vendas = []
    for arq in arquivos:
        ws = openpyxl.load_workbook(arq, read_only=True, data_only=True).worksheets[0]
        linhas = list(ws.iter_rows(values_only=True))
        cab = [str(c).strip() for c in linhas[0]]
        cliente = data = None
        for l in linhas[1:]:
            d = dict(zip(cab, l))
            if str(d.get("Cliente") or "").strip():
                cliente, data = str(d["Cliente"]).strip(), None
            if cliente is None or cliente == "Total geral":
                continue
            data = data_iso(d.get("Data da venda")) or data
            item = str(d.get("Detalhes do item") or "").strip()
            if not item or data is None:
                continue
            vendas.append({"cliente": cliente, "data": data, "item": item, "preco": float(d.get("Valor unitário") or 0),
                           "qtd": int(d.get("Quantidade de itens") or 0), "arquivo": arq.split("/")[-1]})
    return vendas


# o maior preço unitário de verdade em cada marca: nas bases (maio a julho de 2026) a Crystal vai até R$ 8,10 e a Iaiá
# até R$ 6,00; acima disso há um salto (R$ 10,00, 13,00, 15,20…; R$ 7,80, 8,80, 28,50…), que são totais
TETO = {"crystal": 810, "iaia": 600}


def migrar(saida, arquivos):
    vendas = ler(arquivos)
    grafias = collections.defaultdict(collections.Counter)
    for v in vendas:
        grafias[chave(v["cliente"])][v["cliente"]] += 1
    # a grafia que mais aparece; no empate, a com acento (mais letras fora do ASCII) e a mais longa
    nome = {k: max(c.items(), key=lambda x: (x[1], sum(ord(ch) > 127 for ch in x[0]), len(x[0])))[0] for k, c in grafias.items()}
    ids = {k: i + 1 for i, k in enumerate(sorted(nome, key=lambda k: chave(nome[k])))}
    ultimo = {}  # (cliente, marca) → (data, ordem, preço): o maior preço (o preço não baixa, só aumenta)
    resumo = collections.defaultdict(lambda: {"compras": set(), "ultima": "", "agua": 0})
    fora = collections.defaultdict(set)  # (cliente, marca) → preços acima do teto (não contam)
    for ordem, v in enumerate(vendas):
        k = chave(v["cliente"])
        marca = PRODUTO.get(v["item"])
        r = resumo[k]
        r["compras"].add(v["data"]); r["ultima"] = max(r["ultima"], v["data"])
        if marca:
            r["agua"] += v["qtd"]
            p = round(v["preco"] * 100)
            if p > TETO[marca]:
                fora[(k, marca)].add(p)
            elif p > 0 and ((k, marca) not in ultimo or p > ultimo[(k, marca)][2]):
                ultimo[(k, marca)] = (v["data"], ordem, p)
    tabela = {}
    for marca in ("crystal", "iaia"):
        precos = collections.Counter(p for (k, m), (_, _, p) in ultimo.items() if m == marca)
        tabela[marca] = precos.most_common(1)[0][0] if precos else 0

    wb = openpyxl.Workbook()
    def aba(titulo, cab, linhas):
        ws = wb.create_sheet(titulo)
        ws.append(cab)
        for c in ws[1]: c.font = Font(bold=True)
        for l in linhas: ws.append(["" if x is None else str(x) for x in l])
        for col in ws.iter_cols():
            for c in col: c.number_format = "@"
        ws.freeze_panes = "A2"
        return ws
    wb.remove(wb.active)
    leia = aba("LEIA-ME", ["F.S. Distribuidora — a planilha do sistema"], [
        ["Cada aba com nome em minúsculo é uma tabela do app: a coluna A é o id e a linha 1 são os nomes das colunas. Não mude os nomes das colunas."],
        ["Clientes vieram das bases antigas de maio a julho de 2026: o preço de cada um é o maior que ele já pagou em cada marca (o preço não baixa, só aumenta) (em centavos: 760 = R$ 7,60)."],
        ["As bases não dizem a rota de ninguém: os clientes estão sem rota. Ponha cada um na rota pelo app (Clientes e preços) ou na coluna rota_id (1 a 7)."],
        ["Na aba rotas, troque o nome, a placa e o motorista de cada uma pelos de verdade."],
        ["A aba historico_vendas é só consulta: o app não lê nem grava nela."],
        ["Pra ligar o app: Extensões › Apps Script, cole o Codigo.gs, rode configurar e implante como App da Web (passo a passo em docs/planilha.md no GitHub)."],
    ])
    leia.column_dimensions["A"].width = 120
    aba("produtos", ["id", "nome", "preco_centavos"], [["crystal", "Crystal 20L", tabela["crystal"]], ["iaia", "Iaiá 20L", tabela["iaia"]]])
    aba("rotas", ["id", "nome", "placa", "motorista"], [[i, f"Rota {i}", f"ABC-1D2{i}", f"Motorista da rota {i}"] for i in range(1, 8)])
    def bairro(n):
        s = chave(n)
        return next((b for b in BAIRROS if chave(b) in s), "")
    clientes = []
    for k in sorted(ids, key=ids.get):
        r = resumo[k]
        outras = [g for g in grafias[k] if g != nome[k]]
        nota = f"{len(r['compras'])} dias de compra, a última em {'/'.join(reversed(r['ultima'].split('-')))}, {r['agua']} águas de 20L"
        if outras: nota += "; também escrito " + " / ".join(outras)
        for marca, nm in (("crystal", "Crystal"), ("iaia", "Iaiá")):
            if fora[(k, marca)]:
                nota += f"; CONFERIR: {nm} lançada a " + ", ".join(f"R$ {p / 100:.2f}".replace(".", ",") for p in sorted(fora[(k, marca)])) + " (não contou no preço)"
        clientes.append([ids[k], nome[k], "", "", "", 0, 0,
                         ultimo.get((k, "crystal"), (0, 0, None))[2], ultimo.get((k, "iaia"), (0, 0, None))[2], bairro(nome[k]), nota])
    aba("clientes", ["id", "nome", "rota_id", "endereco", "telefone", "comodato_inicial_crystal", "comodato_inicial_iaia",
                     "preco_crystal_centavos", "preco_iaia_centavos", "bairro_pelo_nome", "migracao"], clientes)
    aba("pessoas", ["id", "nome", "papel", "rota_id", "pin_hash", "ativo", "criado_em"], [])
    aba("historico_vendas", ["cliente_id", "cliente", "data", "item", "preco_centavos", "quantidade", "arquivo"],
        [[ids[chave(v["cliente"])], nome[chave(v["cliente"])], v["data"], v["item"], round(v["preco"] * 100), v["qtd"], v["arquivo"]]
         for v in sorted(vendas, key=lambda v: (v["data"], chave(v["cliente"])))])
    wb.save(saida)
    return {"vendas": len(vendas), "clientes": len(clientes), "grafias_juntadas": sum(len(c) - 1 for c in grafias.values()),
            "tabela": tabela, "com_crystal": sum(1 for c in clientes if c[7]), "com_iaia": sum(1 for c in clientes if c[8]),
            "com_bairro": sum(1 for c in clientes if c[9]), "periodo": (min(v["data"] for v in vendas), max(v["data"] for v in vendas)),
            "conferir": sorted((nome[k], m, sorted(ps)) for (k, m), ps in fora.items() if ps),
            "outros_itens": collections.Counter(v["item"] for v in vendas if v["item"] not in PRODUTO)}


if __name__ == "__main__":
    print(migrar(sys.argv[1], sys.argv[2:]))
