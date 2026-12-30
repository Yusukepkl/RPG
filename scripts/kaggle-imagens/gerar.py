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
PASSOS = int(PARAMS.get("passos", 28))
CFG = float(PARAMS.get("cfg", 5))
MODELO_IMG = PARAMS.get("modelo_imagem", "cagliostrolab/animagine-xl-4.0")
MODELO_TXT = PARAMS.get("modelo_texto", "Qwen/Qwen2.5-7B-Instruct")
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
NEGATIVO_TIPO = {
    "personagens": "multiple people, 2girls, 2boys, crowd, group",
    "ilhas": "people, crowd, character focus, indoors, interior, room, ship close-up, ship focus, street level, alley, map, parchment",
    "itens": "two objects, pair, multiple objects, item sheet, reference sheet, variations, collection, multiple views, hands, holding, person, character",
    "bestiario": "human, person, chibi, plush, jar, bottle, object, cart, vehicle, building",
    "tripulacoes": "people, person, crowd, character, animal, ship, vehicle, multiple objects, collection, multiple flags, many flags, flag sheet, 3d skull, skull sculpture, real skull, skull on pole, skull object, bones, mast, rope, torn",
    "faccoes": "people, person, crowd, character, animal, ship, vehicle, multiple objects, collection, books, multiple flags, many flags, flag sheet, 3d skull, skull sculpture, skull object, mast, rope, torn",
    "poderes": "face, eyes, close-up face, multiple people, character, armor, mecha, full body, animal, food, cup, furniture",
}
ENQUADRAMENTO = {
    "personagens": "upper body, solo, looking at viewer, simple background of where they live",
    "ilhas": "scenery, wide shot from the sea, one main landmark, sky and weather, no humans",
    "itens": "still life, solo focus, one single item, whole object, centered, on parchment or dark wood, no humans",
    "bestiario": "solo, full body, wild animal, creature, in its natural habitat, no humans",
    "tripulacoes": "flag, one single rectangular pirate flag, front view, flag fills the frame, flat cloth, emblem printed flat on the cloth like a logo, flat colors, simple graphic design, no humans, plain sky background",
    "faccoes": "flag, one single rectangular banner, front view, banner fills the frame, flat cloth, emblem printed flat on the cloth like a logo, flat colors, simple graphic design, no humans, plain background",
    "poderes": "magic effect, energy in action, glowing aura, hands only, no face",
}
FOCO = {
    "personagens": "one person: if not human, first tag is what they are (fish-man, mermaid, giant, dwarf, small furry humanoid, demon, troll...); then age group, body, hair, face details, clothes, colors, one or two items they carry, background place",
    "ilhas": "the place: landmark, buildings, nature, sea, light, weather",
    "itens": "exactly one object, never two. First tag: what the object is, in 1 to 3 words. Then shape, material, colors. At most 8 tags. No game terms, no codes",
    "bestiario": "only the creature. First tag: what animal it looks like. Then body, size, skin or fur, colors, habitat. No objects",
    "tripulacoes": "only the flag. Invent ONE simple emblem that fits the description, like 'white skull with crossed oars'. Answer with exactly 3 tags: the emblem, the main cloth color, the emblem color",
    "faccoes": "only the banner. Invent ONE simple emblem that fits the description, like 'golden scales on a circle'. Answer with exactly 3 tags: the emblem, the main cloth color, the emblem color",
    "poderes": "only the energy effect: element, colors, shape and motion of the energy. No objects, animals, food, furniture or places",
}
SISTEMA = (
    "You turn Portuguese descriptions from a fantasy pirate RPG into Danbooru-style English tags "
    "for an anime image model. Write only what can be seen. Never write names of people, places, "
    "ships, groups or existing works, ranks, story, or secrets. English only, lowercase, "
    "10 to 20 short tags separated by commas, most important first.\n"
    "Answer in exactly three lines:\n"
    "SUBJECT: 1boy or 1girl or none\n"
    "YOUNG: yes or no (yes only if the text says child or teenager)\n"
    "TAGS: tag, tag, tag"
)
EXEMPLO_USER = "Kind: item\nFocus: only the single object\nDescription: Pistola de pederneira com cabo de nogueira escuro e detalhes de latão gasto, usada pelos marujos da Baía do Corvo."
EXEMPLO_RESP = "SUBJECT: none\nYOUNG: no\nTAGS: flintlock pistol, dark walnut grip, worn brass details, antique firearm, polished metal barrel, side view"
EXEMPLO2_USER = "Kind: personagens\nFocus: one person\nDescription: Mestra de cais de 45 anos, cabelo grisalho preso em coque, avental de lona manchado de piche e luvas grossas. Vive no porto de Vila Salina."
EXEMPLO2_RESP = "SUBJECT: 1girl\nYOUNG: no\nTAGS: mature female, gray hair, hair bun, stained canvas apron, thick work gloves, weathered skin, calm expression, harbor docks background"


def texto_do_item(it):
    base = it.get("aparencia") or it.get("texto") or it.get("nome", "")
    return re.sub(r"\s+", " ", base)[:900]


TAGUEADOR = r"""
import json, sys
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer
cfg = json.load(open(sys.argv[1], encoding="utf-8"))
modelo = cfg["modelo"]
if torch.cuda.device_count() < 2 and "7B" in modelo:
    modelo = modelo.replace("7B", "3B")
print("modelo de texto:", modelo, flush=True)
tok = AutoTokenizer.from_pretrained(modelo)
tok.padding_side = "left"
mod = AutoModelForCausalLM.from_pretrained(modelo, dtype=torch.float16, device_map="auto")
mod.eval()
saida = {}
pedidos = cfg["pedidos"]
for i in range(0, len(pedidos), 16):
    parte = pedidos[i:i + 16]
    conversas = [tok.apply_chat_template(p["mensagens"], tokenize=False, add_generation_prompt=True) for p in parte]
    ent = tok(conversas, return_tensors="pt", padding=True).to(mod.device)
    with torch.no_grad():
        out = mod.generate(**ent, max_new_tokens=120, do_sample=False)
    for p, seq in zip(parte, out[:, ent["input_ids"].shape[1]:]):
        saida[p["id"]] = tok.decode(seq, skip_special_tokens=True)
    print("tags", min(i + 16, len(pedidos)), "/", len(pedidos), flush=True)
json.dump(saida, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False)
"""


def gerar_tags(itens):
    """Roda o modelo de texto num processo à parte, para a memória da GPU voltar inteira."""
    pip("-U", "transformers>=4.45", "accelerate")
    pedidos = [
        {"id": it["id"], "mensagens": [
            {"role": "system", "content": SISTEMA},
            {"role": "user", "content": EXEMPLO_USER},
            {"role": "assistant", "content": EXEMPLO_RESP},
            {"role": "user", "content": EXEMPLO2_USER},
            {"role": "assistant", "content": EXEMPLO2_RESP},
            {"role": "user", "content": f"Kind: {it['_arq']}\nFocus: {FOCO[it['_arq']]}\n"
                                        + (f"Object or creature name (Portuguese): {it.get('nome', '')}\n"
                                           if it["_arq"] in ("itens", "bestiario") else "")
                                        + f"Description: {texto_do_item(it)}"},
        ]}
        for it in itens
    ]
    entrada = os.path.join(TRABALHO, "tags_entrada.json")
    saida = os.path.join(TRABALHO, "tags_saida.json")
    script = os.path.join(TRABALHO, "tagueador.py")
    json.dump({"modelo": MODELO_TXT, "pedidos": pedidos}, open(entrada, "w", encoding="utf-8"), ensure_ascii=False)
    open(script, "w", encoding="utf-8").write(TAGUEADOR)
    r = subprocess.run([sys.executable, script, entrada, saida])
    brutos = json.load(open(saida, encoding="utf-8")) if r.returncode == 0 and os.path.exists(saida) else {}
    for it in itens:
        bruto = brutos.get(it["id"], "")
        it["_bruto"] = bruto[:500]
        limite = {"itens": 8, "tripulacoes": 3, "faccoes": 3}.get(it["_arq"], 20)
        nome = "" if it["_arq"] in ("itens", "bestiario") else it.get("nome", "")
        it["_tags"], it["_sujeito"], it["_jovem"] = ler_tags(bruto, nome, limite)
    log(f"tags prontas: {sum(1 for it in itens if it['_tags'])}/{len(itens)}")


# Idade avançada que o Animagine ignora e desenha jovem (parte 1, 28 dez).
# Raça que não é humana, tirada da Aparência da ficha (o modelo de texto às vezes esquece).
# (padrão, tags que vão na frente, se o corpo deixa de ser de gente)
RACAS = [
    (r"\b(sereias?|trit[ãa]o|trit[õo]es)\b", "mermaid, fish tail, fins on arms", False),
    (r"\b(hom(em|ens)|mulher(es)?)[- ]peixe\b", "fishman, fish-like face, gills, fins on arms, scaled skin", False),
    (r"\bminks?\b", "furry, anthro, animal ears, animal nose, fur", True),
    (r"\byordles?\b", "small furry humanoid, very short stature, large animal ears, fur, big eyes", True),
    (r"\bvastaya\b", "animal ears, animal tail, feathers", False),
    (r"\bdarkin\b", "demon, horns, red glowing eyes, dark spiked armor", True),
    (r"\bdem[ôo]nios?\b", "demon, horns, glowing eyes", False),
    (r"\btrolls?\b", "troll, large tusks, gray skin, huge body", True),
    (r"\bminotauros?\b", "minotaur, bull head, horns", True),
    (r"\bcentauros?\b", "centaur, horse lower body", True),
    (r"\bfantasmas?\b", "ghost, translucent body, pale glow", False),
    (r"\b(ciborgues?|androides?)\b", "cyborg, mechanical parts, metal limbs", False),
    (r"\b(an[ãa]o|an[ãa]s|an[õo]es)\b", "dwarf, short stature, stocky", False),
    (r"\belf[oa]s?\b", "elf, pointy ears", False),
    (r"\borcs?\b", "orc, green skin, tusks", True),
    (r"\bgigantes?\b", "giant, huge body, towering", False),
    (r"\bgigantesc[oa]\b", "huge muscular body, very tall", False),
]


def raca_de(it):
    """Tags da raça, lidas só na Aparência (o resto do texto cita outros povos)."""
    t = it.get("aparencia") or it.get("texto") or ""
    i = t.find("Aparência:")
    t = t[i + 10:i + 130].strip() if i >= 0 else t[:120]
    for padrao, tags, fera in RACAS:
        if re.search(padrao, t, re.I):
            return tags, fera
    return "", False


VELHO = re.compile(r"\b(elderly|old man|old woman|old age|aged|wrinkl\w*|white hair|gray hair|grey hair|white beard|gray beard|grey beard)\b")

# Tons de pele que o Animagine desenha errado (rosto todo preto ou vermelho; parte 1, 28 dez).
TROCAS = {"black skin": "dark brown skin", "red skin": "ruddy cheeks", "reddish skin": "ruddy cheeks",
          "very dark skin": "dark brown skin"}

PROIBIDAS = re.compile(r"^(1boy|1girl|1other|2girls|2boys|solo|multiple|group|crowd|subject|young|tags)\b", re.I)


def ler_tags(bruto, nome="", limite=20):
    sujeito, jovem, tags = "", False, ""
    for linha in bruto.splitlines():
        k, _, v = linha.partition(":")
        k = k.strip().upper()
        if k == "SUBJECT":
            v = v.strip().lower()
            sujeito = v if v in ("1boy", "1girl") else ""
        elif k == "YOUNG":
            jovem = v.strip().lower().startswith("y")
        elif k == "TAGS":
            tags = v
    if not tags:
        tags = bruto
    palavras_nome = {w.lower() for w in re.findall(r"\w{3,}", nome)}
    limpas = []
    for t in re.split(r"[,\n]", tags):
        t = t.strip().strip(".").replace("_", " ")
        # Resposta fora do formato (ex.: "emblem: ...", "main color: ..."): fica só o valor.
        chave, sep, valor = t.partition(":")
        if sep and re.fullmatch(r"(main |cloth |main cloth |emblem |flag )?(emblem|colou?r|symbol)", chave.strip().lower()):
            t = valor.strip()
        if not (1 < len(t) < 40) or PROIBIDAS.match(t) or ":" in t or "|" in t:
            continue
        if any(ch.isupper() for ch in t[:1]) and t.lower() not in ("red", "blue"):
            t = t.lower()
        if palavras_nome & set(re.findall(r"\w{3,}", t.lower())):
            continue
        if not re.fullmatch(r"[a-z '\-]+", t.lower()) or re.search(r"\b(npc|concept|design|stage|rare|prestige|symbol of|scale|jug|jar|bottle|cart|wagon|vehicle)\b", t.lower()):
            continue
        t = TROCAS.get(t.lower(), t.lower())
        limpas.append(t)
    return ", ".join(list(dict.fromkeys(limpas))[:limite])[:350], sujeito, jovem


def montar_prompt(it):
    partes = []
    if it["_arq"] in ("tripulacoes", "faccoes") and it.get("_tags"):
        # O emblema vai na frente, onde pesa mais no desenho.
        emblema = it["_tags"].split(",")[0].strip()
        partes.append(f"flag with a flat {emblema} logo printed in the center")
    if it["_arq"] == "personagens":
        sujeito = it.get("_sujeito") or "1boy"
        raca, fera = raca_de(it)
        partes.append(sujeito)
        if raca:
            partes.append(raca)
        if not fera:
            partes.append(("male focus" if sujeito == "1boy" else "female focus") + ("" if raca else (", man" if sujeito == "1boy" else ", woman")))
    partes.append(ENQUADRAMENTO[it["_arq"]])
    if it.get("_tags"):
        partes.append(it["_tags"])
    if it["_arq"] == "personagens" and VELHO.search(it.get("_tags", "")):
        partes.append("old man, elderly, wrinkles" if (it.get("_sujeito") or "1boy") == "1boy" else "old woman, elderly, wrinkles")
    if it["_arq"] == "personagens" and it.get("_jovem"):
        partes.append("casual clothes, fully clothed, everyday pose")
    elif charme(it):
        # Toque de charme (pedido do Jhon, 29 dez): só adulto declarado no códex, onde combina.
        partes.append(("mature female, adult woman, glamorous, form-fitting outfit, low neckline, confident pose, charming smile"
                       if it.get("_sujeito") == "1girl" else
                       "mature male, adult man, handsome, open collar, confident pose, charming smile"))
    partes += [ESTILO, QUALIDADE]
    return ", ".join(partes)


# Nota CLIP abaixo da qual a imagem é refeita uma vez (medida nos testes de 26 e 27 dez).
CORTE = {"personagens": 0.26, "ilhas": 0.21, "itens": 0.20, "bestiario": 0.26,
         "tripulacoes": 0.20, "faccoes": 0.20, "poderes": 0.19}


def charme(it):
    """Só personagem marcado na fila (adulto declarado, papel que combina) e que o leitor não viu como jovem."""
    return it["_arq"] == "personagens" and it.get("charme") and not it.get("_jovem")


def negativo_de(it):
    neg = NEGATIVO + ", " + NEGATIVO_TIPO[it["_arq"]]
    if charme(it):
        # Decote leve pode; nudez, transparência, lingerie, pose sexual e aparência jovem não.
        neg = neg.replace("cleavage, ", "") + (", nude, see-through, lingerie, underwear, swimsuit, sexual pose, "
                                               "lewd, exposed breasts, child, teenager, loli, shota, young, petite")
    if it["_arq"] == "personagens":
        # Homem saindo como mulher e vice-versa (parte 1, 28 dez).
        neg += ", 1girl, female" if (it.get("_sujeito") or "1boy") == "1boy" else ", 1boy, male, beard"
        if raca_de(it)[0]:
            neg += ", normal human, plain human"
        if VELHO.search(it.get("_tags", "")):
            neg += ", young, teenager, child, smooth skin"
    return neg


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

# Nota de fidelidade: quanto a imagem combina com as tags da descrição (CLIP).
try:
    from transformers import CLIPModel, CLIPProcessor
    clip = CLIPModel.from_pretrained("openai/clip-vit-large-patch14", dtype=torch.float16).to(f"cuda:{gpu}").eval()
    clip_proc = CLIPProcessor.from_pretrained("openai/clip-vit-large-patch14")
except Exception as e:
    print("sem nota de fidelidade:", e, flush=True)
    clip = None

def nota(img, texto):
    if clip is None or not texto:
        return None
    with torch.no_grad():
        ent = clip_proc(text=[texto], images=img, return_tensors="pt", padding=True, truncation=True, max_length=77)
        ent = {k: (v.to(f"cuda:{gpu}").half() if v.dtype == torch.float32 else v.to(f"cuda:{gpu}")) for k, v in ent.items()}
        out = clip(**ent)
        a = out.image_embeds / out.image_embeds.norm(dim=-1, keepdim=True)
        b = out.text_embeds / out.text_embeds.norm(dim=-1, keepdim=True)
        return round(float((a * b).sum()), 4)
with open(manifesto, "a", encoding="utf-8") as man:
    for it in itens:
        if time.time() - t0 > limite:
            print(f"gpu{gpu}: limite de tempo, parando", flush=True)
            break
        try:
            def desenhar(semente):
                g = torch.Generator(device=f"cuda:{gpu}").manual_seed(semente)
                return pipe(prompt=it["prompt"], negative_prompt=it.get("neg", negativo), width=it["gw"], height=it["gh"],
                            guidance_scale=cfg, num_inference_steps=passos, generator=g).images[0]
            img = desenhar(it["semente"])
            fid = nota(img, it.get("tags", ""))
            tentativas = 1
            # Nota baixa: desenha de novo com outra semente e fica com a melhor das duas.
            if fid is not None and fid < it.get("corte", 0):
                img2 = desenhar(it["semente"] + 1)
                fid2 = nota(img2, it.get("tags", ""))
                tentativas = 2
                if fid2 is not None and fid2 > fid:
                    img, fid = img2, fid2
            img = recortar(img, it["fw"], it["fh"])
            destino = os.path.join(saida, "public", it["arquivo"])
            os.makedirs(os.path.dirname(destino), exist_ok=True)
            img.save(destino, "WEBP", quality=80, method=6)
            r = {"id": it["id"], "arq": it["arq"], "arquivo": it["arquivo"], "nome": it["nome"],
                 "prompt": it["prompt"], "bruto": it.get("bruto", ""), "fidelidade": fid, "tentativas": tentativas, "semente": it["semente"], "bytes": os.path.getsize(destino)}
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
                         "prompt": montar_prompt(it), "neg": negativo_de(it), "bruto": it.get("_bruto", ""), "tags": it.get("_tags", ""), "corte": CORTE[it["_arq"]], "semente": semente(it),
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
