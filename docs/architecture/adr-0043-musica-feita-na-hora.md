# ADR-0043: Música feita na hora

- **Status:** Accepted (2027-01-01, PR 418, feito pelo Antigravity). Registro escrito depois, a partir do código na main. **Provisório:** o
  Jhon confirmou em 2027-01-01 que a música vem de faixas de bibliotecas livres (`docs/audio/trilha-e-efeitos-sonoros.md`, seções 1, 10 e 14). A
  sintetizada toca até as faixas entrarem; barramento, volume, botão e escolha do clima pelo estado podem ser aproveitados.
- **Contexto:** o ADR 0006 ligou ambiente e efeitos sintetizados, mas a música ficou sem barramento porque não havia arquivos de faixa.

## Decisões

1. **Quarto barramento, `music`, em `UVP_AUDIO` (06):** -14 dB, e mais 9 dB a menos enquanto alguém fala, como o guia pede.
2. **Dez climas de acordes** (`MUSIC_PROFILES`): porto, mar aberto, noite, tempestade, gelo, forja, floresta, abismo, inferno e combate. Nada é baixado.
3. **O clima sai do estado** (`musicStateFor`), nesta ordem: luta, Inferno, tempestade, guerra, lugar, noite. O áudio só lê.
4. **Um acorde por vez:** os osciladores do anterior são desligados antes do próximo, e ao pausar, calar ou sair da aba.
5. **Escolha do jogador no aparelho:** volume e botão "Música" em Opções (`ui:toggleMusic`), fora do save. Ligada por padrão, com o som geral.
6. **iPhone:** o som também se libera no `touchend`.

## O que o guia pede e ainda não existe

Camadas por tensão, tema por região e tema do bando que ganha um instrumento a cada tripulante.

## Problema conhecido no commit 369e0dd

Três `catch` vazios em `disposeMusicVoice` quebram `test-block5-ui-hygiene` e `test-block8-stress`.

## Testes

`scripts/test-bloco7-audio-musica.mjs` (5) e `G_ONLY=SND` em `scripts/test-pacote-g.mjs`.
