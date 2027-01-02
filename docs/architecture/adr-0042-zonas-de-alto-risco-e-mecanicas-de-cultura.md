# ADR-0042: Zonas de alto risco e mecânicas de cultura

- **Status:** Accepted (2027-01-01, PR 417, feito pelo Antigravity). Registro escrito depois, a partir do código na main.
- **Contexto:** `TAREFAS.md` pedia motor para as 36 zonas perigosas (`*-ZNP-*`), para o Portal do Vazio (`RUN-VZ-001` a `009`) e para as técnicas
  especiais de cada cultura. Até aqui uma zona caía na regra geral do Novo Mundo. GDDs: `design/gdd/mundo-vivo.md` e `design/gdd/poder-por-cultura.md`.

## Decisões: zonas (`UVP_HIGH_RISK_ZONES`, 15)

1. **Um motor só para os quatro tipos:** 36 zonas perigosas, 9 pontos do Portal do Vazio, `GL-013` e `IF-001`. São 47, lidas de `ALL_ISLANDS`.
2. **Faixa de rank da própria zona**, até SSS (`regionRankRange` em 01), no lugar da faixa da região.
3. **Contenção de 0 a 100**, com base em cada zona. Estado opcional em `living.highRiskZones[id]`, criado no primeiro dia conferido.
4. **Invasão pela semente:** a zona é conferida a cada 7 a 10 dias (`stepHighRiskZones`, dentro de `stepLiving`). A chance vem da contenção e do rank. A
   invasão vai para `living.codexMoves` e para o histórico da ilha.
5. **Criatura da própria cultura:** `beastHere` (11) usa `nativeBestiary` quando o capitão está numa zona.

## Decisões: mecânicas de cultura

1. **Conta pura em `evaluateCultureMechanics` (15):** recebe a situação e devolve multiplicadores, custo, cansaço, ferida e avisos. Nunca anula tudo.
2. **Estado em `powerSheet.cultureState`**, opcional no save, dono `UVP_POWER_ENGINE` (11).
3. **Parâmetros também no códex** (`MECANICA_CULTURA` em `scripts/codex/especiais-regras.mjs`). Hoje os números da conta estão escritos em 15: mudar só o
   códex não muda o jogo.

## O que falta ligar

- Nenhuma cena ou tela chama `breakNenVow`, `breakBankai`, `advanceDarkinCorruption`, `useGreenSeed`, `useDial` nem `setCultureState`.
- `useTechnique` é chamada na luta só com fruta calada e esforço além do limite. Chuva, submersão, Domínio, Cortina, Kidō, Senjutsu, Zetsu, En, Marca
  Solar, Automail e Escala Ômega não chegam à conta. Como o estado começa neutro, a partida hoje segue igual.
- `specialsOf` (11) só usa a conta quando alguém carrega peça com regra especial, e a corrupção Darkin não sobe sozinha.
- O capitão não tem como reforçar ou abalar a contenção (`adjustZoneContainment` não tem botão nem escolha).

## Problemas conhecidos no commit 369e0dd

- `ensureCultureState` cria o estado padrão fora de transação (`test-tx-coverage-combat-econ-voyage`).
- `UVP_HIGH_RISK_ZONES` sem prova (ENG-01) e nove funções públicas sem uso (ORF-01) em `test-pacote-g`.
- Nomes antigos de sistema em 11, 15 e em `test-bloco6-poderes-culturas` (SPT-03).

## Testes

`scripts/test-bloco6-zonas-alto-risco.mjs` (4) e `scripts/test-bloco6-poderes-culturas.mjs` (9). Chamam o motor direto, sem passar pela cena.
