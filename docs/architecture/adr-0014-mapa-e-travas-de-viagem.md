# ADR-0014: Mapa completo e travas de viagem

- **Status:** Accepted (2026-12-29)
- **Contexto:** tarefa 3 das quatro do Jhon (28/12). Depende do ADR-0002 (mapa só do atlas) e do ADR-0013 (navio).

## Contexto

O Atlas, as culturas e Runeterra tinham ilhas escritas no códex que não existiam no jogo. Quem tinha navio ia de uma
ponta à outra da Grand Line sem agulha, descia à Ilha dos Homens-Peixe sem revestimento, e o mapa mostrava seis mares.

## Decisões

1. **Ilhas pelo id do códex.** `npm run codex` lê as fichas `atlas-*` e `*-ILH-*` e gera a coleção `ATLAS_NOVAS`. O código
   (GL-405...) e a posição no mar ficam em `scripts/codex/ilhas-do-mapa.json` e não mudam, porque vão no save. Nome e texto
   podem mudar no códex à vontade. Monumentos, zonas de perigo e o Portal do Vazio não são ilhas e ficam de fora.
2. **Posição separada do código.** `atlasPos` usa `pos` nas ilhas novas. Sorteio pela semente usa `baseIslandsOfRegion`, só
   com as ilhas antigas: o save de quem já joga conta a mesma história.
3. **Runeterra** usa as regras da cultura mais parecida (`culture`) e guarda o povo próprio em `people`. Não virou a 13ª.
4. **Travas em um lugar só.** `voyageBlockFor(leg, navio, equipamento)` é pura e decide tudo; os números estão em
   `NAV_RULES`. Sem agulha, 20 posições; com ela, 90; com a Pose Eterna, qualquer distância. A descida pede revestimento e sai
   do fim da Grand Line ou do começo do Novo Mundo; o revestimento estoura na volta à superfície.
5. **Ninguém fica preso.** Sempre há ilha à vista e porto que vende. `nextStopToward` dá a próxima parada, e é dela que a
   história se serve quando manda o bando para longe. Aliado que convida manda uma Pose Eterna. Save antigo recebe a agulha
   do mar onde já estava (`grantOldSaveNeedle`).
6. **Clima.** Tempestade, neblina, ciclone e anomalia podem tirar o navio do rumo (até 2 dias por viagem). O contorno leva
   mais dias e pega metade do tempo ruim. Navegador e agulha certa seguram a proa.
7. **Ilha por partes.** Ruína (2 dias), gruta (1) e vila escondida (3), de 1 a 3 por ilha, sempre as mesmas. Cada uma rende
   uma vez, pelos motores que já existiam. Não há motor novo.
8. **O mapa é desenho.** `seaReport` e `planVoyage` respondem; `08-ui-renderers.js` só mostra.

## Consequências

- `REGION_DIFFICULTY` não mudou. O gerador do códex tem a mesma tabela, e o teste MAP-12 confere as duas.
- Teste que atravessa a Grand Line põe `state.logPose` e, para saltos longos, uma Pose Eterna em `voyage.nav.eternal`.
