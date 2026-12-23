# Evidência — criação rápida de personagem (Pacote C)

Data: 2026-12-20 · Story: Pacote C (criação rápida + fim das travas de história)

Arquivos:
- `2026-12-20-criacao-rapida.png`: tela inicial sem campanha. O cabeçalho mostra "Sem navio próprio" e "Sem tripulação": não há nome fixo de bando ou navio.
- `2026-12-20-criacao-rapida-poder.png`: formulário com nome, idade (14–60), descrição de até 280 caracteres e escolha de poder. As opções são "1 Akuma no Mi + 1 afinidade" (3 frutas sorteadas por tipo, com botão "Sortear de novo") ou "Só 1 afinidade". As 12 afinidades são os sistemas de poder dos universos.

Como foi capturado: Chromium headless (Playwright), viewport 1280×900, deviceScaleFactor 2, `npm run dev` em localhost:3000.
O container bloqueia `cdn.tailwindcss.com` e `unpkg.com`, então os scripts foram servidos a partir dos pacotes npm
(`@tailwindcss/browser@4` no lugar do CDN 3.4 e `lucide@0.460.0`). Com o Tailwind 4, o `hidden` do modal perde para o `flex`;
na captura foi forçado `.hidden{display:none}`. No navegador do jogador, com o CDN 3.4, isso não acontece.

Esperado e observado: 9 frutas (3 Logia, 3 Paramecia, 3 Zoan), 12 afinidades, 2 modos de poder e nenhum texto de ordem fixa de recrutas.
