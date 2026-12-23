# ADR-0006: Todo motor tem um uso no jogo e uma prova

- **Status:** Accepted (2026-12-23)
- **Contexto:** auditoria técnica, Pacote G (seção 4.4). Plano em
  `docs/superpowers/plans/2026-12-23-pacote-g-motores.md`.

## Contexto

O jogo expunha 83 globais `UVP_*` com 807 funções públicas, e 347 delas não eram chamadas por nada. Parte
repetia motores que funcionam. Outra parte era recurso único que nunca chegou ao jogador: som sem áudio,
preferências salvas e nunca aplicadas, relação que não mudava por ato, receita com material impossível,
ilha que caía no arco 5 e continuava inteira. O pedido do Jhon é reconstruir o que não funciona, e não só
apagar.

## Decisão

1. **Critério único.** Recurso único e quebrado é reconstruído com teste. Cópia de motor que funciona sai.
   Não nasce motor paralelo: o recurso volta para o dono da fatia (ADR-0002).
2. **O jogador alcança pelo jogo.** A ação nova entra pela cena (07) ou pela tela da área (08), tem linha
   em `ACTION_RULES` e passa por `playerGate` (ADR-0005).
3. **Som.** `UVP_AUDIO` (06) tem um só `AudioContext`, com barramentos de voz, ambiente e efeitos. Ele escuta
   o `UVP_EVENT_BUS` e nunca escreve em `state`.
4. **Preferência e marca são coisas diferentes.** Tema, fonte e volume ficam no aparelho. Cena marcada,
   favorito do Códex, marcador de ilha e etiqueta de lugar ficam em `state.playerMarks` e viajam no save.
5. **Quem afeta quem vem da regra do combate.** `UVP_POWER_ENGINE.describeInteractionRules()` descreve a
   mesma regra que o combate aplica. As matrizes paralelas saíram. Nenhum poder anula todos os outros.
6. **Assentos se ganham em cena.** O trono de Imperador vem de vencer o dono na mesma ilha. O assento de
   Corsário vem por convite do Governo depois do arco 5 (`WARLORD_RULES`), com ordens, prazo e quebra.
7. **Uma prova por global.** ENG-01 falha se um motor não faz o que promete. ORF-01 falha se nascer função
   pública sem uso; a exceção exige motivo escrito em `READ_ONLY_API`.

## O que ficou de fora de propósito

- Não há faixa de música: o repositório ainda não tem arquivos de trilha. O ambiente e os efeitos são
  sintetizados na hora.
- `POWER_ENGINE_50` (50 fórmulas soltas que nenhuma ação chamava) saiu. As ideias servem de entrada para o
  pacote de poderes completos por cultura.
- Vetores de memória e cartões de "melhorias" continuam como estavam, para o Pacote F.

## Consequências

- Função pública nova sem uso quebra a suíte.
- O Corsário exige o estágio 3 de domínio, e não o rank B, que nem o capitão no máximo alcançava.
- Save antigo sem `playerMarks` abre com marcas vazias.
- Romper o pacto aumenta o cartaz a partir do valor atual, mesmo no topo da faixa.
- Testes: `scripts/test-pacote-g.mjs` (49; `G_ONLY=ID` roda só alguns).

## Dependências de ADR

- **ADR-0001** (relógio e barramento), **ADR-0002** (fatias com dono), **ADR-0003** (mundo vivo),
  **ADR-0004** (diretor dos arcos), **ADR-0005** (porteiro das ações).

## Compatibilidade com o motor

Web (navegador), JavaScript sem biblioteca. O som usa Web Audio e só começa depois de um gesto do jogador.
Sem Web Audio, o jogo segue mudo e sem erro (SND-06).

## Requisitos atendidos

- Pedido do Jhon de 2026-12-20: motor que não funciona é reconstruído, e poder não anula todos os outros.
- `docs/audio/trilha-e-efeitos-sonoros.md`: ambiente, efeitos, mudo e volume. A música depende das faixas.
- `design/gdd/mundo-vivo.md` e `design/gdd/arcos-2-a-5.md`: ilha destruída, assentos e consequências.
