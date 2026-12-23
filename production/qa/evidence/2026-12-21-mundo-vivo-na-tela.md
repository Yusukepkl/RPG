# Evidência: o mundo vivo na cena e na tela (Pacote V, etapa 6)

- **Data:** 2026-12-21
- **Branch:** claude/project-thread-58zh4h (PR 7), Pacote V
- **Telas:**
  - `2026-12-21-cena-passo-faccao.png`, Jogar: a facção que vai agir na ilha do capitão (aqui a
    Rede do Lacre de Chumbo, abrindo um leilão discreto) vira três escolhas com Rumo, Risco e
    Preço: dar uma mão, atrapalhar ou lucrar com a confusão. Ficar de fora é escolher outra opção.
  - `2026-12-21-mundo-faccoes.png`, Mundo Vivo: cada facção com meta, próximo passo (e o que ela
    espera, quando espera um marco), calor em palavras e como vê o bando. A última linha da facção
    sabotada mostra "agenda atrasada ... por gente do bando do capitão".
  - `2026-12-21-mundo-jornal.png`, Mundo Vivo: a edição que chegou ao navio (manchete, colunas e
    notas com a fonte), o cartaz BNT do bando e a faixa de cada facção com o bando.
  - `2026-12-21-local-rotina.png`, Local Atual de manhã com maré boa: os pescadores conhecidos estão
    "No mar" (fora da ilha), a lavradora "Nos campos", a taberneira "Em casa".
  - `2026-12-21-local-movimento.png`, Local Atual: o movimento de cada lugar na hora (cais cheio,
    taberna vazia de manhã).
- **Fluxo:** criação rápida ("Vesper") → dias até uma facção marcar uma ilha do East Blue → o navio
  vai para lá → cena gerada → escolha "Atrapalhar" pela cena (motor, 2 h de relógio) → fim do arco 1
  e uma vitória sobre a Marinha (primeiro cartaz) → 4 dias → telas. Para a rotina, cinco civis são
  conhecidos na ilha e todos os lugares visitados. Erros de página: 0.
- **Observação:** no container o CDN do Tailwind e do Lucide é bloqueado; o CSS foi gerado com
  tailwindcss 3.4.17 e a configuração do `game.html`, e o Lucide veio do npm (0.460.0). O cabeçalho
  fixo e os avisos foram desligados só para a foto.
- **Testes:** `scripts/test-pacote-v.mjs` (68/68), `src/server/narrativeService.test.ts`.
