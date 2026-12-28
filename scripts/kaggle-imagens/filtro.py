"""Decide o que entra no lote de imagens do Kaggle.

Só entra o que é criação do jogo. Fica de fora tudo que é personagem, técnica,
objeto ou símbolo de obra existente (anime, mangá, quadrinhos, League of Legends),
porque desenhar isso seria copiar o desenho de outra pessoa.
"""
import re

TIPOS_ORDEM = ["personagens", "ilhas", "itens", "bestiario", "tripulacoes", "faccoes", "poderes"]

PODERES_ORIGINAIS = re.compile(r"^(tecnicas-.*|pactos|passivas-e-tecnicas|estagios-por-cultura)\.md$")

ITENS_FORA = re.compile(
    r"inspirad|mj[oö]lnir|vibranium|batarang|la[cç]o dourado|kusanagi|enma|nichirin|automail|"
    r"kairouseki|dial|asauchi|korin|c[aá]psula|radar redondo|krakoa|log pose|haori branco|"
    r"cruz de prata|licen[cç]a de ca[cç]ador|yorknew|rel[oó]gio de prata de estado|luva branca de igni|"
    r"protetor de testa|semente verde|quimono laranja|bast[aã]o vermelho|cinto de utilidades|"
    r"broche de esquadr|mans[aã]o borboleta|visor de quartzo rubi|gl[ií]cinia",
    re.I,
)

BICHOS_FORA = re.compile(
    r"hollow|menos grande|adjuchas|vasto lorde|saibaiman|kasugai|krakoa|sentinela|macaco gigante da lua|"
    r"drag[aã]o esmeralda|kiriko|paozu|briggs|namek|oni do|morcego gigante",
    re.I,
)


def original(item, meta):
    """Entrada de obra que já ganhou versão própria (scripts/codex/originais.mjs)."""
    return "original: sim" in meta.get(item["id"], "")


def de_obra(item, meta):
    i = item["id"]
    if original(item, meta):
        return False
    if re.search(r"(^|-)(CAN|RUN)-", i) or "runeterra" in item["fonte"]:
        return True
    return "obra:" in meta.get(i, "")


def entra(arquivo, item, meta):
    """arquivo: nome do .jsonl sem extensão; meta: id -> linha de metadados do códex."""
    if de_obra(item, meta):
        return False
    if original(item, meta):
        return True
    base = item["fonte"].rsplit("/", 1)[-1]
    nome = item["nome"]
    if arquivo == "poderes":
        return bool(PODERES_ORIGINAIS.match(base))
    if arquivo == "faccoes":
        return base == "faccoes.md"
    if arquivo == "itens":
        return base != "iconicos.md" and not ITENS_FORA.search(nome)
    if arquivo == "bestiario":
        return not BICHOS_FORA.search(nome)
    return True
