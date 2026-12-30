# ADR-0012: Poder por cultura, com vias, viradas e raridade real

- **Status:** Accepted (2026-12-23); talento, dom de nascença e viradas trocados pelo ADR-0021
- **Contexto:** item 1 da fila do `PROGRESSO.md`. Regras em `design/gdd/poder-por-cultura.md`. Depende do ADR-0006
  (motores) e do ADR-0010 (culturas). O número 0011 fica para as imagens (PR 56).

## Contexto

Todo capitão de um sistema tinha todas as técnicas dele: qualquer usuário de Haki virava Conquistador, qualquer mago
cortava magia, todo mutante tinha todos os dons. Os textos das culturas dizem o contrário. As técnicas também não
chegavam à briga da cena: a única opção era o golpe comum.

## Decisão

1. **Via é dado do códex** (`POWER_PATHS`, `poderes/vias.md`), com as técnicas próprias. `uses` marca técnica antiga como
   exclusiva, sem reescrever `sistemas.md`.
2. **Estágio continua saindo só do domínio.** A virada segura o domínio um ponto antes do limiar. Não há segundo estado.
3. **Raridade alta é sorteada pela semente e escondida.** Oferecer via lendária na criação faria o jogador sortear até sair.
4. **Pacto é escolha com preço permanente**, em `POWER_PACTS` (texto) e `POWER_PACT_RULES` (preço).
5. **O combate lê quem é o alvo** (`defenderProfile`): afinidade, fruta, corpo e o que ele corta. Quem chama pode mandar
   outro perfil.
6. **Corpo `humano`** separa o feiticeiro da maldição: a matriz não muda.

## Alternativas recusadas

- **Doze motores:** cópias da mesma regra.
- **Vias só como texto:** não mudariam o jogo.
- **Uma ficha nova:** quebraria os saves. A ficha ganha campos e migra uma vez.
- **Esperar as técnicas do Antigravity:** as dele entram depois nas mesmas vias.

## Consequências

- Save antigo não perde técnica. A via padrão é comum.
- Técnica nova pede via, custo e passar no teste de equilíbrio por via (`scripts/test-poder-por-cultura.mjs`).
