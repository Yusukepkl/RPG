"""Um ciclo da geração de imagens no Kaggle. Roda dentro do GitHub Actions.

Uso: python scripts/kaggle-imagens/ciclo.py --acao ciclo|teste|iniciar|pausar [--lote N]

- O estado fica em fila/estado.json (branch fila-imagens, checado em ./fila).
- Se há uma parte rodando no Kaggle, olha o status. Quando termina, baixa o zip,
  põe as imagens num branch imagens/parte-NNN (a partir da main) e anota o que ficou pronto.
- Se não há nada rodando e o lote está ligado, manda a próxima parte.
"""
import argparse
import datetime
import glob
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import filtro  # noqa: E402

FILA = os.environ.get("FILA_DIR", "fila")
ESTADO = os.path.join(FILA, "estado.json")
SLUG = "codex-imagens-rpg"
USUARIO = os.environ.get("KAGGLE_USERNAME", "").strip()
KERNEL = f"{USUARIO}/{SLUG}"


def agora():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%MZ")


def sh(*args, check=False, cwd=None):
    r = subprocess.run(args, capture_output=True, text=True, cwd=cwd)
    saida = (r.stdout or "") + (r.stderr or "")
    print("$", " ".join(args[:4]), "->", r.returncode, "\n", saida[-2000:], flush=True)
    if check and r.returncode:
        raise SystemExit(f"falhou: {' '.join(args)}")
    return r.returncode, saida


def ler_estado():
    if os.path.exists(ESTADO):
        return json.load(open(ESTADO, encoding="utf-8"))
    return {"ativo": False, "parte": 0, "atual": None, "feitos": [], "falhas": 0, "historico": []}


def salvar_estado(e):
    json.dump(e, open(ESTADO, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


def metadados():
    meta = {}
    for f in glob.glob("docs/lore/codex/**/*.md", recursive=True):
        linhas = open(f, encoding="utf-8").read().splitlines()
        for i, l in enumerate(linhas):
            m = re.match(r"^## (\S+) — ", l)
            if m and i + 1 < len(linhas):
                meta[m.group(1)] = linhas[i + 1]
    return meta


def candidatos(estado):
    meta = metadados()
    feitos = set(estado["feitos"])
    # Imagens que ficaram ruins na conferência: entram primeiro, mesmo já existindo no repo.
    refazer = set(estado.get("refazer", []))
    por_tipo = {}
    for arq in filtro.TIPOS_ORDEM:
        caminho = os.path.join(FILA, f"{arq}.jsonl")
        lista = []
        for linha in open(caminho, encoding="utf-8"):
            if not linha.strip():
                continue
            it = json.loads(linha)
            if it["id"] in refazer:
                lista.insert(sum(1 for x in lista if x in refazer), it["id"])
                continue
            if it["id"] in feitos or os.path.exists(os.path.join("public", it["arquivo"])):
                continue
            if filtro.entra(arq, it, meta):
                lista.append(it["id"])
        por_tipo[arq] = lista
    return por_tipo


def escolher(estado, lote, teste):
    por_tipo = candidatos(estado)
    print("faltam:", {k: len(v) for k, v in por_tipo.items()}, flush=True)
    ids = {}
    if teste:
        # 3 de cada tipo, espalhados pela lista (começo, meio e fim), para ver variedade.
        for arq, lista in por_tipo.items():
            if lista:
                ids[arq] = sorted({lista[0], lista[len(lista) // 2], lista[-1]}, key=lista.index)
        return ids
    resto = lote
    for arq in filtro.TIPOS_ORDEM:
        if resto <= 0:
            break
        pega = por_tipo[arq][:resto]
        if pega:
            ids[arq] = pega
            resto -= len(pega)
    return ids


def empurrar(ids, horas):
    pasta = tempfile.mkdtemp()
    fonte = open(os.path.join(AQUI, "gerar.py"), encoding="utf-8").read()
    params = {"ids": ids, "limite_horas": horas}
    fonte = fonte.replace("PARAMS = {}  # __PARAMS__", "PARAMS = " + json.dumps(params, ensure_ascii=False), 1)
    open(os.path.join(pasta, "gerar.py"), "w", encoding="utf-8").write(fonte)
    meta = {
        "id": KERNEL,
        "title": SLUG,
        "code_file": "gerar.py",
        "language": "python",
        "kernel_type": "script",
        "is_private": True,
        "enable_gpu": True,
        "enable_internet": True,
        "dataset_sources": [],
        "competition_sources": [],
        "kernel_sources": [],
        "model_sources": [],
    }
    json.dump(meta, open(os.path.join(pasta, "kernel-metadata.json"), "w"), indent=1)
    acel = os.environ.get("ACELERADOR", "").strip() or "NvidiaTeslaT4"
    extra = ["--accelerator", acel] if acel and acel != "padrao" else []
    code, out = sh("kaggle", "kernels", "push", "-p", pasta, *extra)
    ok = code == 0 and "error" not in out.lower()
    return ok, out


def status():
    code, out = sh("kaggle", "kernels", "status", KERNEL)
    t = out.lower()
    for chave in ("complete", "running", "queued", "error", "cancel"):
        if chave in t:
            return chave
    return "desconhecido"


def buscar(estado, atual, ok_final):
    destino = tempfile.mkdtemp()
    sh("kaggle", "kernels", "output", KERNEL, "-p", destino, "-o")
    nome = atual["nome"]
    os.makedirs(os.path.join(FILA, "partes"), exist_ok=True)
    for lg in glob.glob(os.path.join(destino, "*.log")):
        texto = open(lg, encoding="utf-8", errors="replace").read()
        open(os.path.join(FILA, "partes", f"{nome}.log"), "w", encoding="utf-8").write(texto[-200000:])
    zipp = os.path.join(destino, "saida.zip")
    if not ok_final or not os.path.exists(zipp):
        return 0
    descompacta = tempfile.mkdtemp()
    with zipfile.ZipFile(zipp) as z:
        z.extractall(descompacta)
    manifesto = [json.loads(l) for l in open(os.path.join(descompacta, "manifesto.jsonl"), encoding="utf-8") if l.strip()]
    shutil.copy(os.path.join(descompacta, "manifesto.jsonl"), os.path.join(FILA, "partes", f"{nome}.jsonl"))
    prontos = [r for r in manifesto if "erro" not in r]
    if not prontos:
        return 0
    branch = f"imagens/{nome}"
    sh("git", "switch", "-C", branch, check=True)
    for r in prontos:
        origem = os.path.join(descompacta, "public", r["arquivo"])
        alvo = os.path.join("public", r["arquivo"])
        os.makedirs(os.path.dirname(alvo), exist_ok=True)
        shutil.copy(origem, alvo)
    sh("git", "add", "public/assets/img", check=True)
    sh("git", "commit", "-q", "-m", f"Imagens do códex geradas no Kaggle ({nome}, {len(prontos)} imagens)", check=True)
    sh("git", "push", "-f", "-u", "origin", branch, check=True)
    sh("git", "switch", "-", check=True)
    if not atual.get("teste"):
        estado["feitos"] = sorted(set(estado["feitos"]) | {r["id"] for r in prontos})
        estado["refazer"] = sorted(set(estado.get("refazer", [])) - {r["id"] for r in prontos})
    return len(prontos)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--acao", default="ciclo", choices=["ciclo", "teste", "iniciar", "pausar"])
    ap.add_argument("--lote", type=int, default=2400)
    ap.add_argument("--horas", type=float, default=10.5)
    a = ap.parse_args()
    if not USUARIO:
        raise SystemExit("Falta o segredo KAGGLE_USERNAME.")

    e = ler_estado()
    if a.acao == "pausar":
        e["ativo"] = False
    if a.acao == "iniciar":
        e["ativo"] = True
        e["falhas"] = 0

    atual = e.get("atual")
    if atual:
        s = status()
        print("status da parte", atual["nome"], "=", s, flush=True)
        if s in ("running", "queued", "desconhecido"):
            salvar_estado(e)
            return
        if s == "complete":
            n = buscar(e, atual, True)
            e["historico"].append({"parte": atual["nome"], "fim": agora(), "imagens": n, "pedidas": atual["qtd"]})
            e["falhas"] = 0 if n else e["falhas"] + 1
        else:
            buscar(e, atual, False)
            e["historico"].append({"parte": atual["nome"], "fim": agora(), "erro": s})
            e["falhas"] += 1
        e["atual"] = None
        if e["falhas"] >= 3:
            e["ativo"] = False
            print("três falhas seguidas: lote pausado", flush=True)

    if not e.get("atual") and (a.acao == "teste" or e["ativo"]):
        teste = a.acao == "teste"
        ids = escolher(e, a.lote, teste)
        qtd = sum(len(v) for v in ids.values())
        if not qtd:
            print("nada a gerar: lote terminado", flush=True)
            e["ativo"] = False
        else:
            nome = f"teste-{e['parte'] + 1:03d}" if teste else f"parte-{e['parte'] + 1:03d}"
            ok, out = empurrar(ids, a.horas)
            if ok:
                e["parte"] += 1
                e["atual"] = {"nome": nome, "inicio": agora(), "qtd": qtd, "teste": teste}
                print("enviada", nome, qtd, flush=True)
            else:
                e["historico"].append({"parte": nome, "fim": agora(), "erro": "envio: " + out[-300:]})
    salvar_estado(e)


if __name__ == "__main__":
    main()
