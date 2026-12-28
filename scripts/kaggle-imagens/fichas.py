"""Liga as imagens de uma parte do Kaggle às fichas do acervo (public/assets/img/fichas).

Uso: python3 scripts/kaggle-imagens/fichas.py manifesto.jsonl
- Ficha que já existe (mesmo id, ou mesmo tipo e nome) e ainda está sem imagem ganha o arquivo.
- O resto vira ficha nova em fichas/kaggle-<tipo>.json.
Só personagens, ilhas e itens: o jogo ainda não lê criaturas, bandeiras e poderes.
"""
import json, sys, unicodedata, re
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
FICHAS = RAIZ / "public/assets/img/fichas"
TIPO = {"personagens": "personagem", "ilhas": "ilha", "itens": "item"}
GRUPO = {"personagem": "pessoa", "pessoa": "pessoa", "ilha": "ilha", "item": "item"}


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
        if alvo:
            for f in sem:
                f["arquivo"] = caminho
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
