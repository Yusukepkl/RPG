# Evidência: clima e mar do mundo vivo (Pacote V, etapa 1)

- **Data:** 2026-12-20
- **Branch:** claude/project-thread-58zh4h (PR 7), Pacote V
- **Telas:** Mecânicas › "Clima & Sobrevivência Naval", East Blue, Dia 1.
  - `2026-12-20-clima-sem-navegador.png`: céu aberto; a previsão dos dias 2 a 4 diz "Incerto",
    com a nota "Sem navegador a bordo, o tempo de amanhã é palpite."
  - `2026-12-20-clima-com-navegador.png`: com um Navegador no bando, a previsão mostra as frentes
    de verdade (Nevoeiro, Brisa firme, Brisa firme). O selo do card é o texto da frente na hora
    do dia ("Névoa grossa sobre a água").
- **O que mudou na tela:** saiu o botão que sorteava o tempo ("avançar dia" do painel); o tempo
  vem da frente da região no relógio único. O risco de tempestade vem do perigo da frente.
- **Fluxo:** criação rápida (nome "Vesper") → aba Mecânicas. Na segunda foto, um Navegador
  entra no bando antes do render. As duas campanhas têm sementes diferentes, por isso o tempo
  do Dia 1 difere. Erros de página: 0.
- **Observação:** no container o CDN do Tailwind e do Lucide é bloqueado; o CSS foi gerado com
  tailwindcss 3.4.17 e a configuração do `game.html`, e o Lucide veio do npm (0.460.0).
- **Testes:** `scripts/test-pacote-v.mjs` (11/11), `npm test` (34/34).
