"""Liga as imagens de uma parte do Kaggle às fichas do acervo (public/assets/img/fichas).

Uso: python3 scripts/kaggle-imagens/fichas.py manifesto.jsonl
- Ficha que já existe (mesmo id, ou mesmo tipo e nome) e ainda está sem imagem ganha o arquivo.
- O resto vira ficha nova em fichas/kaggle-<tipo>.json.
Criatura, poder e bandeira ficam com o código do códex na ficha: é por ele que o jogo acha a imagem, mesmo que o nome mude.
Imagem que não está na pasta (as bandeiras antigas, com letras) é pulada.
"""
import json, sys, unicodedata, re
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
FICHAS = RAIZ / "public/assets/img/fichas"
TIPO = {"personagens": "personagem", "ilhas": "ilha", "itens": "item",
        "bestiario": "criatura", "poderes": "poder", "tripulacoes": "bandeira", "faccoes": "bandeira"}
GRUPO = {"personagem": "pessoa", "pessoa": "pessoa", "ilha": "ilha", "item": "item",
         "criatura": "criatura", "poder": "poder", "bandeira": "bandeira"}
PELO_CODIGO = {"criatura", "poder", "bandeira"}


def normal(s):
    s = unicodedata.normalize("NFD", str(s)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]", " ", s)).strip()


def main(manifesto):
    linhas = [json.loads(l) for l in open(manifesto, encoding="utf-8") if l.strip()]
    arquivos = {p: json.loads(p.read_text(encoding="utf-8")) for p in sorted(FICHAS.glob("*.json"))}
    por_id, por_nome = {}, {}
    for p, lista in arquivos.items():
        for f in lista:
            por_id.setdefault(f.get("id"), []).append(f)
            por_nome.setdefault((GRUPO.get(f.get("tipo")), normal(f.get("nome", ""))), []).append(f)
    novas, ligadas, puladas = {}, 0, 0
    for m in linhas:
        tipo = TIPO.get(m.get("arq"))
        caminho = m.get("arquivo", "")
        if not tipo or not (RAIZ / "public" / caminho).exists():
            puladas += 1
            continue
        alvo = por_id.get(m["id"]) or por_nome.get((GRUPO[tipo], normal(m["nome"]))) or []
        sem = [f for f in alvo if not f.get("arquivo")]
        if tipo in PELO_CODIGO:
            sem = sem[:1]  # dois bichos de culturas diferentes podem ter o mesmo nome: uma imagem para cada
        if alvo:
            for f in sem:
                f["arquivo"] = caminho
                if tipo in PELO_CODIGO:
                    f["id"] = m["id"]
            ligadas += bool(sem)
            continue
        novas.setdefault(tipo, []).append({"id": m["id"], "nome": m["nome"], "tipo": tipo, "fonte": "kaggle",
                                            "aparencia": "", "arquivo": caminho})
    for p, lista in arquivos.items():
        p.write_text(json.dumps(lista, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for tipo, lista in novas.items():
        p = FICHAS / f"kaggle-{tipo}.json"
        velhas = json.loads(p.read_text(encoding="utf-8")) if p.exists() else []
        ids = {f["id"] for f in velhas}
        velhas += [f for f in lista if f["id"] not in ids]
        p.write_text(json.dumps(velhas, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"fichas ligadas: {ligadas}, novas: {sum(map(len, novas.values()))}, puladas: {puladas}")


if __name__ == "__main__":
    main(sys.argv[1])
