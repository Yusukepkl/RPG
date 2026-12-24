# ADR-0013: Luta nos dois sentidos, navio de verdade e ação livre

- **Status:** Accepted (2026-12-24)
- **Contexto:** diagnóstico jogado no celular em 2026-12-23. Plano em
  `docs/superpowers/plans/2026-12-24-correcoes-diagnostico.md`. Depende do ADR-0005 (regras) e do ADR-0007 (telas).

## Contexto

O chefe do cais caía sem revidar, a viagem saía sem navio até para o Inferno, a ação escrita pelo jogador não fazia
nada, e as telas mostravam códigos e painéis de conferência a quem só queria jogar.

## Decisões

1. **Luta.** `UVP_COMBAT_RESOLVER.exchange` faz o golpe e a resposta. Quem fica de pé responde, menos quando a guarda foi
   aberta. A luta mora em `scene.combatState` e prende a cena até alguém cair, recuar ou pagar. Cair custa dinheiro, horas
   e uma lesão curta; a campanha segue. `canFace` diz quem pode virar alvo: gente das obras, amigos, civis, candidatos e
   quem já caiu, não.
2. **Navio.** `hasOwnShip()` (nome em `state.meta.shipName`) é a fonte única. Sem navio, o capitão vai de passagem, paga
   ou trabalha, e só dentro do próprio mar (`NO_SHIP`). O barco vem do fim do arco 1 ou é comprado. O Inferno só abre
   pelo portal (`HELL_GATE`). Save antigo de quem já navegou ganha navio (`grantOldSaveShip`).
3. **Ação livre.** `UVP_NARRATIVE_ENGINE.readFreeMove` só lê: devolve uma ação que já existe, uma pergunta, ou uma cena
   sem número nenhum. Quem muda o estado continua sendo `advanceScene`.
4. **Modo mestre.** Um interruptor em Opções (`UVP_A11Y.setMasterMode`). A Mesa do Mestre e tudo que tem a classe
   `gm-only` só aparecem com ele ligado.
5. **Texto para quem joga.** Os dados guardam os códigos, porque as ligações da enciclopédia são montadas com eles.
   `textForPlayer` troca o código pelo nome só no texto desenhado.
6. **Enciclopédia sob demanda.** `npm run codex` grava dois arquivos: `00-codex-dados.js` (regras e catálogos, na abertura)
   e `codex/textos.js` (leitura), que `UVP_CODEX_UNICO.carregar()` busca ao abrir a enciclopédia ou com a IA ligada.

## Consequências

- Teste que conserta casco, navega para outro mar ou gasta água precisa de `state.meta.shipName`.
- Teste que abre a Mesa do Mestre liga o modo mestre antes.
- Teste em VM que lê a enciclopédia roda `public/js/codex/textos.js` na mesma VM.
- A água parada contra corpo de elemento só aparece contra quem não é das obras, porque `canFace` barra os canônicos.
- O duelo com o capitão rival segue mudando só a relação: não há golpe trocado nele.
