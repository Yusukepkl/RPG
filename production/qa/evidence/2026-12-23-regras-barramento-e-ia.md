# Evidência: regras, barramento e trava da IA (Pacote E)

- **Data:** 2026-12-23
- **Branch:** jhonatan/project-thread-btmh0z
- **Telas:**
  - `2026-12-23-porto-barrado-no-mar.png`, Regras e Mecânicas: navio em viagem, clique em "Reabastecer
    no porto". Aparece o recado "Abastecer o navio só com o navio no porto." no canto. Dinheiro (500.000)
    e mantimentos (60) ficaram iguais antes e depois do clique.
  - `2026-12-23-porto-barrado-no-mar-celular.png`, o mesmo clique no Pixel 7. O recado agora fica acima do
    botão Topo e da barra de baixo; antes ele saía atrás dos dois.
  - `2026-12-23-banco-sem-teste-de-cenas.png`, Banco e Vozes: a bateria de continuidade ficou só com
    "Rodar Bateria Agora". "Testar 2 Cenas" e "Limpar Testes" não existem mais.
- **Resultado:** computador 1280×900 e celular Pixel 7, zero erro de página.
- **Observação:** no container o CDN do Tailwind e do Lucide é bloqueado; o CSS foi gerado com
  tailwindcss 3.4.17 e a configuração do `game.html`, e o Lucide veio do npm (0.460.0). As fontes do
  Google também não carregam, então os títulos aparecem na fonte reserva.
- **Testes:** `scripts/test-pacote-e.mjs` (23: REG-01 a 13, BUS-01 a 03, SCN-01 a 03, IA-01 a 04).
- **Suíte inteira:** 36 de 36 suítes, `npx tsc --noEmit` e `npx vite build` sem erro.
