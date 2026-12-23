# ADR-0007: As telas só desenham, e o jogo abre sem internet

- **Status:** Accepted (2026-12-23)
- **Contexto:** auditoria técnica, Pacote F (seção 4.4). Plano em
  `docs/superpowers/plans/2026-12-23-pacote-f-interface.md`.

## Contexto

Abrir uma aba mudava a partida. As telas de 08 e 09 completavam campos que faltavam, enriqueciam a cena,
marcavam o porto de uma ilha só revelada como visitado e gravavam registro de saúde. O mesmo save podia
andar diferente conforme as abas que o jogador abria. Painéis antigos eram montados, escondidos pelo CSS e
apagados pelo 13. Estilo, ícones e letras vinham de CDN, então sem internet a página abria crua. O Banco e a
Mesa anunciavam centenas de "melhorias" e motores (FAISS, Chroma) que não existiam.

## Decisão

1. **Uma preparação só.** `hydrateGameState()` (01) completa o estado e liga relógio e fatias. Roda ao abrir a
   página, ao carregar, importar ou reler um save e ao zerar. Repetir não muda nada.
2. **Desenho é leitura.** `render*`, `updateHeader`, `runAudit` e as funções de leitura que eles chamam não
   escrevem em `state`, nem dentro de transação. Quem precisa de valor padrão usa uma vista (`questView`,
   `islandPlacesView`, `getIslandLiveState`). Quem escreve é o motor (`recordIslandArrival`,
   `touchIslandLiveState`, `enrichScene`, `syncStoryQuestsFromWorld`).
3. **Um caminho por aba.** `_uvpRenderTabById` chama um renderizador. Tela antiga sai do código em vez de
   ser escondida.
4. **Nada de anúncio vazio.** A tela só cita o que funciona. Recrutamento continua sendo só pela cena.
5. **Tudo local.** `scripts/build-game-assets.mjs` gera `public/css`, `public/fonts` e `public/vendor`. O tema
   mora em `scripts/lib/game-tailwind-theme.mjs`. O estilo gerado entra depois do `<style>` da página, na mesma
   ordem da versão de CDN.
6. **Save de despedida cuidadoso.** `saveStateOnLeave()` grava ao fechar a página só se o save do aparelho
   ainda é o que esta aba conhece. Assim uma aba velha não apaga o que outra jogou.

## Alternativas recusadas

- **Preparar o estado em cada tela, mas dentro de transação:** a partida ainda dependeria das abas abertas.
- **Usar o Tailwind 4 que o React do projeto já usa:** muda nomes e cores das classes do jogo. A versão 3.4.17
  entra só como ferramenta de desenvolvimento (`tailwindcss-v3`).

## Consequências

- Classe nova do Tailwind pede `node scripts/build-game-assets.mjs`; `OFF-02` falha se alguém esquecer. O nome
  da classe tem de estar inteiro no código, sem montagem por pedaços.
- Teste que carrega os módulos sem abrir a página chama `hydrateGameState()` antes de ler o estado.
- Save antigo com campos faltando abre completo (`HID-02`).
- Testes: `scripts/test-pacote-f.mjs` (`F_ONLY=ID` roda só alguns) e `scripts/test-visual-identity.mjs` (8 a 10).

## Dependências de ADR

- **ADR-0001** (relógio e barramento), **ADR-0002** (fatias com dono), **ADR-0005** (porteiro das ações),
  **ADR-0006** (toda função pública tem uso).

## Compatibilidade com o motor

Web (navegador), JavaScript sem biblioteca. Letras em WOFF2 variável; Lucide 0.460.0; Tailwind 3.4.17.

## Requisitos atendidos

- Auditoria, seção 4.4, Pacote F.
- Pedido do Jhon de 2026-12-20: "quero que funcione, direito, limpo e funcional".
