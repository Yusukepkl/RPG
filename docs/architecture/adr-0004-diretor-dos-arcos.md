# ADR-0004: Um diretor para os arcos 2 a 5 e um códex que cresce na partida

- **Status:** Accepted (2026-12-22)
- **Contexto:** auditoria técnica, Pacote A5. Desenho em `docs/lore/codex/mundo/arcos-2-a-5-e-a-catastrofe.md`;
  plano em `docs/superpowers/plans/2026-12-22-pacote-a5-arcos-2-a-5.md`.

## Contexto

Depois do arco 1 (`UVP_ARC1`) a história não tinha direção nenhuma. O desenho pede arcos livres (2 a 4),
que só plantam sementes, e um arco 5 de marcos fixos: uma catástrofe que não é culpa do bando, um ato
real do capitão contra o Governo e a entrada na Pior Geração. O códex só lia o banco congelado, então
nada criado na partida (tipo da catástrofe, conspirador, mistério) podia aparecer nele.

## Decisão

1. **Um dono, `UVP_ARCS` (11), com a fatia `enginesV6.arcs`.** Dados e contas puras ficam no 02
   (`ARC_DEFS`, `ARC_TUNING`, `CATASTROPHE_TYPES`, `ARC_CLIMAX_ACTS`...). Anda por dois lugares: `tick`
   dentro da transação da cena e o passo diário dentro de `advanceDays`. Save antigo ganha a fatia como
   escrita derivada da semente.
2. **Convite, nunca ordem.** `beats(cena)` diz o que oferecer. Nos arcos 2 a 4 as opções entram depois das
   normais, e nada trava quem ignora. Só na crise e na fuga (`replace: true`) a cena mostra apenas as
   saídas do diretor; a ação livre continua, e a crise espera o capitão.
3. **O arco 5 sempre chega, a forma muda.** Tipo, palco, conspirador e provas saem da semente e dos fatos
   reais da partida. Sair do palco antes adiava (desde o ADR-0008 a
   tragédia acontece sem o bando); zarpar durante a crise conta como furar o cerco.
4. **Ação tipada na cena.** `arc_voyage`, `arc_contract`, `arc_member_deed`, `arc_prep`, `arc_climax`,
   `arc_third`, `arc_escape`, `arc_rescue`, `arc_truth`, despachadas por uma tabela (07). Toda ação
   devolve `{ok, prose, note, msg}`: prosa para a cena, número só para o registro.
5. **Códex em camadas.** `UVP_WORLD_CODEX.writeDynamic` grava entradas da partida (`NPC-D001`, `EVT-D001`,
   `MYS-D001`) ao lado do banco. A verdade fica em `authorTruth`, só na Mesa do Mestre, e a auditoria
   acusa vazamento.
6. **Reaproveitar motores.** Cartazes, caçada, bloqueio, notícia, desgaste, ferimento, combate e viagem
   são os que já existem. O bando do capitão entra em `supernovaCrews` com `player: true`, e quem conta
   ou move bandos rivais ignora essa linha.
7. **Narrador:** uma linha pública (até 160 caracteres, sem número e sem a verdade) abre o
   `narratorSummary`. A IA continua só com prosa.

## Consequências

- Mesma semente e mesmas escolhas dão a mesma catástrofe. Falha no meio do clímax desfaz tudo.
- Antes do arco 5 nenhum cartaz do bando passa do limiar de Supernova.
- Os ouvintes de morte e de ilha destruída (12) agora gravam em transação própria.
- Testes: `scripts/test-arcs-2-5.mjs` (40), com a história inteira jogada pelas opções em três sementes.

## Dependências de ADR

- **ADR-0001** (relógio e barramento), **ADR-0002** (fatias com dono), **ADR-0003** (mundo vivo).

## Compatibilidade com o motor

Web (navegador), JavaScript sem biblioteca. Nenhuma API nova de navegador.
