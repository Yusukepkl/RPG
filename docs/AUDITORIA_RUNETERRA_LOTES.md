# Auditoria Editorial de Runeterra (`RUN-*`) — Bloco 5

Auditoria automatizada e revisão manual das **3.171 entradas `RUN-*`** no códex (`docs/lore/codex/`), executada na branch `feat/auditoria-bloco-5-runeterra-marcos`.

## 1. Diagnóstico Real (Antes vs. Estado Atual)

A estimativa anterior em `PROGRESSO.md` (~75% de texto de molde repetitivo nos PRs 60–61) **já havia sido amplamente superada** pelos 72 lotes de enriquecimento (`b7fdf13`, `0370023`, `4705311`, `d83a9d1`). A auditoria atual sobre todas as 3.171 entradas `RUN-*` apurou:

| Métrica auditada | Encontradas antes do Bloco 5 | Corrigidas no Bloco 5 | Pendentes |
|---|---:|---:|---:|
| Frases de prosa repetidas (>= 3x) em `História`, `Uso`, `Efeito narrativo`, `Custo e limite`, `Aparência`, `Voz` | **0** (0,0%) | — | **0** |
| Restos de marcação HTML (`<tag>`, `&amp;`, etc.) | **0** | — | **0** |
| Restos de inglês / camelCase (`MagicResist`) em `itens/runeterra-catalogo.md` | **7** | **7** | **0** |
| Referência a obras externas no preâmbulo de `itens/runeterra-catalogo.md` | **1** | **1** | **0** |
| Palavras gastas proibidas na prosa (`sombria`, `épico`, `lendário`, `misterioso`, `imponente`, `universo`) | **1** (`RUN-SUB-bandopolis`) | **1** | **0** |
| Pares duplicados de laços (`RUN-LAC-01..12` vs. `<PREF>-LAC-runeterra`) | **12 pares** | **12 pares deduplicados** | **0** |
| `RUN-FEI-julgamento` (`Varredura-de-Aro`) | Já reescrito com prosa concreta | Verificado e mantido | **0** |
| Padrão de origem repetido (>= 10x, 8-grama) em `personagens/runeterra.md` | **15** (`de Terraços da Cabra Alta em Monte Targon`) | — | **15** (opcional) |

## 2. Distribuição Completa das 3.171 Entradas `RUN-*` por Arquivo

| Lote | Arquivo | Entradas `RUN-*` | Situação editorial | Prioridade de polimento futuro |
|---|---|---:|---|---|
| Lote 1 | `poderes/runeterra-feiticos.md` | 566 | Prosa reescrita (0 moldes repetidos; `RUN-FEI-julgamento` limpo) | Baixa (concluído) |
| Lote 2 | `poderes/runeterra-habilidades.md` | 865 | Prosa reescrita (0 moldes repetidos) | Baixa (concluído) |
| Lote 3 | `itens/runeterra-catalogo.md` | 284 | Limpo no Bloco 5 (7 `MagicResist` e preâmbulo corrigidos) | Baixa (concluído) |
| Lote 4 | `itens/culturas/runeterra.md` | 14 | Prosa concreta e única | Baixa (concluído) |
| Lote 5 | `personagens/runeterra.md` | 899 | Prosa reescrita; 15 NPCs de Monte Targon repetem o complemento `"de Terraços da Cabra Alta em Monte Targon"` | Opcional (polimento fino) |
| Lote 6 | `bestiario/runeterra.md` | 191 | Prosa reescrita (0 moldes repetidos) | Baixa (concluído) |
| Lote 7 | `ilhas/{east,west,north,south}-blue.md`, `grand-line.md`, `novo-mundo.md`, `outros-mares.md` | 168 | Prosa concreta integrada ao mapa (`ATLAS_NOVAS`) | Baixa (concluído) |
| Lote 8 | `faccoes/runeterra.md` e `tripulacoes/runeterra.md` | 38 | Prosa concreta integrada ao mundo vivo | Baixa (concluído) |
| Lote 9 | `culturas/runeterra/{eventos-no-jogo,marcos-no-jogo,racas,subculturas}.md`, `culturas/tradicoes.md`, `culturas/lacos.md` | 77 | `RUN-TRAD-runeterra` registrada em `ISLAND_TRADITIONS`; `RUN-SUB-bandopolis` limpa; 12 laços deduplicados | Baixa (concluído) |
| Lote 10 | `misterios/runeterra.md`, `mundo/lendas-runeterra.md`, `poderes/estagios-por-cultura.md`, `poderes/vias.md` | 73 | Prosa concreta | Baixa (concluído) |

## 3. Pendências Opcionais para Rodadas Futuras (Fora do Escopo Crítico)

1. **Lote opcional A — Origem repetida em Monte Targon (15 fichas em `personagens/runeterra.md`):** variar a frase curta de origem das 15 fichas que citam `"de Terraços da Cabra Alta em Monte Targon"`.
2. **Lote opcional B — Metadado de leitura `cultura: Runeterra (League of Legends)`:** as linhas entre crases dos arquivos `.md` ainda trazem `(League of Legends)` como rótulo histórico do códex (o gerador `gerar-codex-json.mjs` já remove nomes de obras externas para o jogador em runtime via `limparParaJogador` e `CULTURAS`). Só alterar se houver decisão explícita para padronizar todas as 13 culturas nos arquivos `.md`.
