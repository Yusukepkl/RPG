# Evidência — Pacote N: Dossiê de Pessoas

- Print: `2026-12-20-dossie-pessoas.png` (Chromium, 1280×900, escala 2, depois de salvar e recarregar).
- Cenário: campanha nova (Rui Maré, só afinidade Haki). Na cena foram gerados um pescador (relação +2 com motivo), um combatente procedural e uma criança. A Capitã Vespera deixou de ser boato e ficou com relação -2 ("rival"). Os boatos iniciais (Sasuke, Gojo, Yami, Logan, Kairo) continuam como boato.
- O que conferir:
  - Só aparece quem o capitão encontrou ou de quem ouviu falar. Contador: 4 conhecidos, 5 boatos.
  - O boato mostra só o que se conta no porto e a região, sem rank e sem ficha.
  - O conhecido mostra Classe/Subclasse ou profissão, afinidade e estágio, relação em texto e número, memória e histórico.
  - A criança aparece como civil (profissão "Criança"), sem rank.
  - O que foi gravado persistiu depois do reload: 9 pessoas antes e 9 depois.
  - Nenhum erro de página.
- Testes automáticos: `scripts/test-npcs.mjs` (13/13) e `npm test` (29/29 suítes).
