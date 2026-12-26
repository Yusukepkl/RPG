"""Gera imagens do códex no Kaggle (GPU T4 x2) com o Animagine XL 4.0.

Quem roda isto é a automação .github/workflows/imagens-kaggle.yml: ela troca a linha
PARAMS abaixo pela parte da fila a gerar e manda o script para o Kaggle.

Etapas:
1. Baixa a fila (branch fila-imagens) e separa os ids desta parte.
2. Um modelo de texto pequeno (Qwen2.5-3B-Instruct) tira da descrição em português
   só o que se vê e escreve tags em inglês, que é o que o Animagine entende.
3. O Animagine desenha em cada GPU metade da parte.
4. Cada imagem sai cortada no tamanho da fila, em WebP, no caminho do repositório,
   e tudo vai para /kaggle/working/saida.zip com um manifesto.
"""
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.request
import zipfile

PARAMS = {}  # __PARAMS__

T0 = time.time()
LIMITE_S = float(PARAMS.get("limite_horas", 10.5)) * 3600
FILA_URL = PARAMS.get(
    "fila_url", "https://raw.githubusercontent.com/Yusukepkl/RPG/fila-imagens/{arq}.jsonl"
)
IDS = PARAMS.get("ids", {})  # {"personagens": [...], ...}
PASSOS = int(PARAMS.get("passos", 24))
CFG = float(PARAMS.get("cfg", 5))
MODELO_IMG = PARAMS.get("modelo_imagem", "cagliostrolab/animagine-xl-4.0")
MODELO_TXT = PARAMS.get("modelo_texto", "Qwen/Qwen2.5-3B-Instruct")
TRABALHO = "/kaggle/working"
SAIDA = os.path.join(TRABALHO, "saida")


def log(*a):
    print(f"[{(time.time() - T0) / 60:6.1f} min]", *a, flush=True)


def pip(*pacotes):
    subprocess.run([sys.executable, "-m", "pip", "install", "-q", *pacotes], check=False)


# ---------------------------------------------------------------- fila
def carregar_fila():
    itens = []
    for arq, ids in IDS.items():
        quero = set(ids)
        with urllib.request.urlopen(FILA_URL.format(arq=arq), timeout=120) as r:
            for linha in r.read().decode("utf-8").splitlines():
                if not linha.strip():
                    continue
                it = json.loads(linha)
                if it["id"] in quero:
                    it["_arq"] = arq
                    itens.append(it)
    log(f"fila: {len(itens)} itens nesta parte")
    return itens


# ---------------------------------------------------------------- prompts
ESTILO = (
    "anime style, adventure, cel shading, two-tone shadows, thick dark brown outlines, "
    "warm colors against deep blue, expressive, original design, safe"
)
QUALIDADE = "masterpiece, high score, great score, absurdres"
NEGATIVO = (
    "lowres, bad anatomy, bad hands, extra fingers, missing fingers, fused fingers, extra limbs, "
    "text, letters, words, watermark, signature, logo, frame, border, photo, realistic, 3d, "
    "nsfw, nudity, cleavage, blood, gore, worst quality, low quality, low score, bad score, "
    "jpeg artifacts, blurry"
)
ENQUADRAMENTO = {
    "personagens": "upper body, solo, looking at viewer, simple background of where they live",
    "ilhas": "scenery, wide shot from the sea, one main landmark, sky and weather, no humans",
    "itens": "still life, single object, whole object, centered, on parchment or dark wood, no humans, no hands",
    "bestiario": "solo, full body, creature, in its habitat, no humans",
    "tripulacoes": "single cloth pirate flag in the wind, simple bold symbol, no text, sky background",
    "faccoes": "single cloth banner flag, simple bold emblem, no text, plain background",
    "poderes": "magic effect, close-up, energy in action, faceless figure, dynamic",
}

SISTEMA = (
    "You turn Portuguese descriptions from a fantasy pirate RPG into Danbooru-style English tags "
    "for an anime image model. Use only what can be seen: body, age group, clothes, colors, "
    "object shape and material, place, light, weather. Never write proper names, ranks, story, "
    "secrets or names of existing works. 12 to 25 short tags, comma separated, most important first. "
    "Answer with one JSON object and nothing else: "
    '{"subject":"1boy|1girl|1other|none","young":true|false,"tags":"tag, tag, ..."}. '
    'Use "young" true only if the text says the person is a child or teenager.'
)


def texto_do_item(it):
    base = it.get("aparencia") or it.get("texto") or it.get("nome", "")
    return re.sub(r"\s+", " ", base)[:900]


def gerar_tags(itens):
    pip("-U", "transformers>=4.45", "accelerate")
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    tok = AutoTokenizer.from_pretrained(MODELO_TXT)
    tok.padding_side = "left"
    mod = AutoModelForCausalLM.from_pretrained(MODELO_TXT, torch_dtype=torch.float16).to("cuda:0")
    mod.eval()
    lote = 24
    for i in range(0, len(itens), lote):
        parte = itens[i : i + lote]
        conversas = [
            tok.apply_chat_template(
                [
                    {"role": "system", "content": SISTEMA},
                    {"role": "user", "content": f"Kind: {it['_arq']}\nDescription: {texto_do_item(it)}"},
                ],
                tokenize=False,
                add_generation_prompt=True,
            )
            for it in parte
        ]
        ent = tok(conversas, return_tensors="pt", padding=True).to("cuda:0")
        with torch.no_grad():
            out = mod.generate(**ent, max_new_tokens=160, do_sample=False)
        for it, seq in zip(parte, out[:, ent["input_ids"].shape[1] :]):
            bruto = tok.decode(seq, skip_special_tokens=True)
            it["_tags"], it["_sujeito"], it["_jovem"] = ler_tags(bruto)
        log(f"tags {min(i + lote, len(itens))}/{len(itens)}")
    del mod
    torch.cuda.empty_cache()


def ler_tags(bruto):
    m = re.search(r"\{.*\}", bruto, re.S)
    try:
        d = json.loads(m.group(0)) if m else {}
    except Exception:
        d = {}
    tags = d.get("tags") or re.sub(r"[{}\"]", " ", bruto)
    tags = ", ".join(t.strip() for t in re.split(r"[,\n]", tags) if 1 < len(t.strip()) < 40)[:400]
    sujeito = d.get("subject") if d.get("subject") in ("1boy", "1girl", "1other") else ""
    return tags, sujeito, bool(d.get("young"))


def montar_prompt(it):
    partes = []
    if it["_arq"] == "personagens":
        partes.append(it.get("_sujeito") or "1other")
    partes.append(ENQUADRAMENTO[it["_arq"]])
    if it.get("_tags"):
        partes.append(it["_tags"])
    if it["_arq"] == "personagens" and it.get("_jovem"):
        partes.append("casual clothes, fully clothed, everyday pose")
    partes += [ESTILO, QUALIDADE]
    return ", ".join(partes)


# ---------------------------------------------------------------- imagens
def semente(it):
    return int(hashlib.sha1(it["id"].encode()).hexdigest()[:8], 16)


def tamanhos(it):
    w, h = (int(v) for v in it.get("tamanho", "512x512").split("x"))
    if w > h:
        return (1344, 768), (w, h)
    return (1024, 1024), (w, h)


TRABALHADOR = r'''
import json, os, sys, time
import torch
from diffusers import EulerAncestralDiscreteScheduler, StableDiffusionXLPipeline
from PIL import Image

gpu, entrada, manifesto, t0, limite, modelo, passos, cfg, negativo, saida = sys.argv[1:11]
gpu, t0, limite, passos, cfg = int(gpu), float(t0), float(limite), int(passos), float(cfg)
itens = json.load(open(entrada, encoding="utf-8"))

def recortar(img, fw, fh):
    w, h = img.size
    alvo = fw / fh
    if w / h > alvo:
        nw = int(h * alvo)
        img = img.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = int(w / alvo)
        img = img.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    return img.resize((fw, fh), Image.LANCZOS)

try:
    pipe = StableDiffusionXLPipeline.from_pretrained(modelo, torch_dtype=torch.float16, use_safetensors=True,
        custom_pipeline="lpw_stable_diffusion_xl", add_watermarker=False)
except Exception as e:
    print("lpw indisponivel:", e, flush=True)
    pipe = StableDiffusionXLPipeline.from_pretrained(modelo, torch_dtype=torch.float16, use_safetensors=True,
        add_watermarker=False)
pipe.scheduler = EulerAncestralDiscreteScheduler.from_config(pipe.scheduler.config)
pipe.to(f"cuda:{gpu}")
pipe.set_progress_bar_config(disable=True)
with open(manifesto, "a", encoding="utf-8") as man:
    for it in itens:
        if time.time() - t0 > limite:
            print(f"gpu{gpu}: limite de tempo, parando", flush=True)
            break
        try:
            g = torch.Generator(device=f"cuda:{gpu}").manual_seed(it["semente"])
            img = pipe(prompt=it["prompt"], negative_prompt=negativo, width=it["gw"], height=it["gh"],
                       guidance_scale=cfg, num_inference_steps=passos, generator=g).images[0]
            img = recortar(img, it["fw"], it["fh"])
            destino = os.path.join(saida, "public", it["arquivo"])
            os.makedirs(os.path.dirname(destino), exist_ok=True)
            img.save(destino, "WEBP", quality=80, method=6)
            r = {"id": it["id"], "arq": it["arq"], "arquivo": it["arquivo"], "nome": it["nome"],
                 "prompt": it["prompt"], "semente": it["semente"], "bytes": os.path.getsize(destino)}
        except Exception as e:
            r = {"id": it["id"], "arq": it["arq"], "erro": str(e)[:300]}
        man.write(json.dumps(r, ensure_ascii=False) + "\n")
        man.flush()
'''


def checar_ambiente():
    """Para logo se faltar GPU ou internet, em vez de gastar a cota esperando."""
    gpus = subprocess.run(["nvidia-smi", "-L"], capture_output=True, text=True).stdout.strip()
    try:
        urllib.request.urlopen("https://huggingface.co", timeout=15)
        internet = True
    except Exception:
        internet = False
    log(f"GPU: {gpus or 'nenhuma'} | internet: {'sim' if internet else 'não'}")
    if not gpus or not internet:
        raise SystemExit(
            "SEM_GPU_OU_INTERNET: confirme o celular em kaggle.com/settings (Phone Verification); "
            "sem isso o Kaggle não libera GPU nem internet."
        )


def main():
    log("início", json.dumps({k: len(v) for k, v in IDS.items()}))
    checar_ambiente()
    pip("-U", "diffusers>=0.31", "accelerate", "safetensors")
    import torch

    n_gpu = torch.cuda.device_count()
    log(f"GPUs: {n_gpu}", [torch.cuda.get_device_name(i) for i in range(n_gpu)])
    if n_gpu == 0:
        raise SystemExit("Sem GPU: ligue o acelerador T4 x2 no Kaggle.")

    itens = carregar_fila()
    gerar_tags(itens)

    from huggingface_hub import snapshot_download

    snapshot_download(MODELO_IMG, allow_patterns=["*.json", "*.txt", "*.safetensors"],
                      ignore_patterns=["animagine-xl-4.0*.safetensors"])
    log("modelo de imagem baixado")

    if os.path.exists(SAIDA):
        shutil.rmtree(SAIDA)
    os.makedirs(SAIDA)
    trab = os.path.join(TRABALHO, "trabalhador.py")
    open(trab, "w", encoding="utf-8").write(TRABALHADOR)
    procs, manifestos = [], []
    for g in range(n_gpu):
        lote = []
        for it in itens[g::n_gpu]:
            (gw, gh), (fw, fh) = tamanhos(it)
            lote.append({"id": it["id"], "arq": it["_arq"], "arquivo": it["arquivo"], "nome": it["nome"],
                         "prompt": montar_prompt(it), "semente": semente(it),
                         "gw": gw, "gh": gh, "fw": fw, "fh": fh})
        entrada = os.path.join(TRABALHO, f"lote_gpu{g}.json")
        json.dump(lote, open(entrada, "w", encoding="utf-8"), ensure_ascii=False)
        man = os.path.join(TRABALHO, f"manifesto_gpu{g}.jsonl")
        open(man, "w").close()
        manifestos.append(man)
        procs.append(subprocess.Popen([sys.executable, trab, str(g), entrada, man, str(T0), str(LIMITE_S),
                                       MODELO_IMG, str(PASSOS), str(CFG), NEGATIVO, SAIDA]))

    total = len(itens)
    def contar():
        return sum(sum(1 for _ in open(m, encoding="utf-8")) for m in manifestos)
    visto = -1
    while any(p.poll() is None for p in procs):
        time.sleep(60)
        n = contar()
        if n != visto:
            log(f"imagens {n}/{total}")
            visto = n
    log("códigos de saída:", [p.returncode for p in procs])

    feitos = []
    for m in manifestos:
        feitos += [json.loads(l) for l in open(m, encoding="utf-8") if l.strip()]
        os.remove(m)
    with open(os.path.join(SAIDA, "manifesto.jsonl"), "w", encoding="utf-8") as f:
        for r in feitos:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    zip_path = os.path.join(TRABALHO, "saida.zip")
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_STORED) as z:
        for raiz, _, arqs in os.walk(SAIDA):
            for a in arqs:
                c = os.path.join(raiz, a)
                z.write(c, os.path.relpath(c, SAIDA))
    shutil.rmtree(SAIDA)
    ok = sum(1 for x in feitos if "erro" not in x)
    log(f"fim: {ok} imagens, {len(feitos) - ok} erros, zip {os.path.getsize(zip_path) / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
