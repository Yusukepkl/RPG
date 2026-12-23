# Arcos sem trilho

Execução nativa, em etapas, na branch `jhonatan/project-thread-xpu80e` (saída da main cf16508, com o Pacote F).

**Meta:** o narrador nunca força um marco; as escolhas mudam as sementes e a forma dos marcos; quem sai do caminho encontra um mundo que seguiu sem ele.

**Arquitetura:** nenhum motor novo. Dados e contas puras em 02, `UVP_ARC1` e `UVP_ARCS` em 11, opções em 07, cartões em 08, regra de voz do narrador no servidor.

**Spec:** regra 5 do Jhon (2026-12-20); `docs/lore/codex/mundo/arcos-2-a-5-e-a-catastrofe.md`; ADR-0004.

## O que ainda é trilho hoje
1. Arco 1: não dá para sair do mar inicial (`ARC1_ACTIVE`), e só a luta tira o antagonista. Ele é oferecido até em outra ilha.
2. Arcos 2 a 4: as sementes são sempre as mesmas; aceitar, recusar ou largar o serviço quase não muda nada.
3. Arco 5: sair do palco faz a tragédia correr atrás do bando de porto em porto. Quem volta aos Blues ou fica neles nunca vê o mundo andar. Com menos de três a bordo, a espera é eterna.
4. Crise e fuga: não há como não agir nem como se esconder.
5. O convite de viagem repete no mesmo ritmo para quem já mostrou que quer ficar.

## Decisões
- **Marcos continuam existindo** (arco 1 e arco 5, decisões do Jhon). Muda quem faz, onde, quando e como.
- **Fama do bando** (`arcPathOf`): defensor, temido, negociante, colaborador ou discreto, tirada só do que o bando fez. Ela dá a forma das sementes S2-a, S3-a, S4-a, pesa no tipo da catástrofe e muda a reação do mundo (C6). Fica travada na catástrofe.
- **Arco 1:** viagem livre. O antagonista cai por luta, pelo porto unido (3 passos), por acordo pago, ou pela rival quando o capitão deixa para lá por 12 cenas (o cofre fica com ela). Quem muda de ilha é seguido por ele depois de 3 cenas. Sair do mar inicial vale o marco do gancho, e o arco fecha onde os outros marcos se cumprirem.
- **Serviço:** recusado, largado sem entrega e aceito viram fatos diferentes no inquérito.
- **Tragédia à distância:** quem vai embora antes não a carrega junto. Ela acontece no palco 3 dias depois, e o cerco chega ao porto onde o bando estiver, com o jornal. O preparo já feito salva gente do mesmo jeito.
- **Fora do caminho:** 120 dias só nos Blues, 45 dias de volta neles depois do arco 2, ou 45 dias sem pisar num lugar que sirva de palco: a tragédia acontece longe. Na metade do prazo a cena dá um sinal.
- **Bando pequeno:** 30 dias com menos de três e a história segue com os nomes que houver; no máximo 3 convites de recrutamento.
- **Crise:** "não responder" existe; na segunda vez, ficar de pé diante da ordem de rendição é o ato. Ação livre nunca conta como recusa. **Fuga:** esconder-se até 3 vezes (casco sofre menos, risco de captura maior).
- **Convite de viagem:** depois de 6 cenas na mesma ilha, cai de 1 a cada 2 cenas para 1 a cada 6.

## Regras globais
- Escrita em transação; ação passa por `playerGate`; sorteio pela semente; prosa sem número nem nome de sistema.
- Save antigo sem os campos novos abre igual.
- Classe nova do Tailwind pede `node scripts/build-game-assets.mjs`; hashes do registro no fim.

## Interfaces
- 02: `ARC_PATHS`, `ARC_PATH_WEIGHTS`, `arcPathOf(tally) → id`, `WITNESS_ENTRANCES`, `ARC_FAR_ACTS`, `ARC_OFFPATH_SIGNS`, `ARC1_RULES.antagonist.ways`.
- 11: `UVP_ARC1.dealWithAntagonist('povo'|'acordo')`; `UVP_ARCS.holdStill()`, `UVP_ARCS.hide()`; `status().path`, `status().far`; `beats().far`, `.hold`, `.hide`.
- 07: ações `arc_antagonist`, `arc_hold`, `arc_hide`.

## Foco de revisão
1. Save no meio da escalada ou da crise, sem os campos novos.
2. Palco da ilha que cai com o bando longe, ou viajando para ela.
3. Capitão sozinho no arco 5: cartaz só dele, textos sem "três".
4. Bando no mar quando a tragédia acontece longe: o cerco espera o porto.
5. Antagonista morto ou vencido enquanto seguia o bando.

## Etapas (teste primeiro, em `scripts/test-arcos-sem-trilho.mjs`, `ST_ONLY=ID`)
- [x] 1. Fama e sementes: ST-01 a ST-05.
- [x] 2. Arco 1 sem trava: ST-06 a ST-11.
- [x] 3. Tragédia à distância e fora do caminho: ST-12 a ST-17.
- [x] 4. Crise, fuga e convites: ST-18 a ST-20.
- [x] 5. Telas, narrador, ADR 0008, GDD, evidência, suítes, `PROGRESSO.md`, PR: ST-21 a ST-23.
