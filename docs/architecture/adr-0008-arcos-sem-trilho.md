# ADR-0008: Arcos sem trilho

- **Status:** Accepted (2026-12-23)
- **Contexto:** regra 5 do Jhon (2026-12-20): o narrador nunca força marco, as escolhas mudam as sementes e a
  forma dos marcos, e existe plano para quando o jogador sai do caminho. Plano em
  `docs/superpowers/plans/2026-12-23-arcos-sem-trilho.md`.

## Contexto

Os marcos do arco 1 e do arco 5 são decisão do Jhon e continuam. O trilho estava em volta deles. O arco 1
prendia o navio no mar inicial e só aceitava luta. As sementes dos arcos 2 a 4 eram iguais para qualquer
bando. No arco 5, sair do palco fazia a tragédia seguir o bando de porto em porto, quem ficava nos Blues
nunca via o mundo andar, e quem tinha menos de três a bordo esperava para sempre.

## Decisão

1. **O marco é fixo; quem, onde, quando e como, não.** Nenhum marco depende de um lugar em que o jogador
   precise estar.
2. **Fama do bando.** `arcPathOf` (02, função pura) conta só atos que alguém viu e devolve defensor, temido,
   negociante, colaborador ou discreto. Ela é calculada na hora, sem campo próprio, e fica travada em
   `arcs.pathId` na catástrofe. Dá forma a S2-a, S3-a e S4-a, pesa no tipo da catástrofe e muda C6.
3. **Arco 1 sem trava.** Sai `ARC1_ACTIVE`. O antagonista cai por luta, porto unido, acordo, rival ou outra
   mão (`UVP_ARC1.dealWithAntagonist` e `arc1WorldMoves`). Sair do mar inicial vale o marco `gancho`, e o arco
   fecha onde o último marco se cumprir. O mar inicial fica em `arc1.homeSea`, porque `meta.startingSea` é o
   mar atual.
4. **Tragédia à distância.** A fase `longe` guarda a data; no dia, C1, C2 e C8 acontecem no palco sem o bando.
   `arcs.siege` é o porto onde o jornal o alcança, e a crise e a fuga rodam ali. `arcsPlace` devolve o lugar
   do cerco; `arcs.stage` segue sendo o lugar da tragédia. A tela não conta nada antes de o jornal chegar.
5. **Prazos em vez de espera.** `ARC_TUNING.offPathDays` e `shortCrewDays`, com um sinal na metade.
   (O ADR-0021 tirou `shortCrewDays`: com menos de três a bordo a catástrofe espera.)
6. **Silêncio é escolha do jogador.** `holdStill` só roda pela opção da cena. A ação livre nunca vira recusa.
7. **O narrador não empurra.** Regra nova em `narratorVoice.ts` e no guia. O convite de viagem fica raro para
   quem fica no porto.

## Alternativas recusadas

- **Cancelar o arco 5 para quem sai do caminho:** contraria a decisão de que ele é marco fixo.
- **Mostrar a fama como escolha de alinhamento:** viraria menu. Ela é consequência, e o cartão só a informa.
- **Manter o adiamento:** a tragédia perseguia o jogador, que é o contrário de um mundo vivo.

## Consequências

- Save antigo abre igual. Para ele, o prazo fora do caminho começa no dia em que abre, não no início do arco.
- `ARCS-15` mudou de sentido: antes esperava o adiamento, agora espera o cerco à distância.
- Testes: `scripts/test-arcos-sem-trilho.mjs` (23, `ST_ONLY=ID` roda só alguns).

## Dependências de ADR

- **ADR-0002** (retira a trava de viagem), **ADR-0004** (troca o adiamento), **ADR-0005** (ações no porteiro),
  **ADR-0006** (toda função pública tem uso).

## Compatibilidade com o motor

Web (navegador), JavaScript sem biblioteca. Nenhuma dependência nova.

## Requisitos atendidos

- Regra do Jhon de 2026-12-20: arcos sem trilho.
