# ADR-0023: Tripulante que cresce

- **Status:** Accepted (2026-12-30)
- **Contexto:** o tripulante entrava com rank, caminho e estágio e ficava parado neles. O treino por conta própria dava um peso de até 1,2 e
  mais nada, a fruta e o Haki só existiam no registro com que a pessoa nasceu, e qualquer um, forte ou fraco, entrava com um convite.
  Regras do Jhon: progressão lenta, ninguém escolhido, sem dom de nascença, custo real. GDD em `design/gdd/tripulante-que-cresce.md`.

## Decisões

1. **A ficha mora em `enginesV6.crewLife.growth`, por tripulante**, e nasce do registro que a pessoa já tinha. Save antigo não precisa de
   migração: sem ficha, `growthOf` calcula a de partida, com o mesmo rank e o mesmo estágio, e ela só é gravada quando muda.
2. **O dossiê copia a ficha, nunca o contrário.** `mirrorGrowth` escreve rank, estágio, afinidade e tipo de fruta no registro da pessoa. Se a vida
   dos habitantes mexer nele, no dia seguinte a ficha do bando volta a valer.
3. **Mesmos muros do capitão.** O tripulante usa `POWER_GATES` e `gateLessons`: treino sozinho para no topo do estágio, e só passa com vitória contra gente à
   altura ou com dias de aula com quem está acima. O rank também para no topo até um feito, e o mar onde o bando está põe o teto.
4. **Fruta só em ocasião da história.** Saque, vitória contra gente de rank A ou mais, ou ruína; nunca antes de o arco 1 acabar e nunca duas em menos de 150 dias. Sai
   do catálogo, sem dono, dentro da força do mar. Não há compra nem botão: aparece uma escolha na cena, sem volta.
5. **Haki não se ensina.** Cada tipo conta as próprias marcas, só em luta contra gente mais forte, com uma semana entre uma marca e outra.
6. **Escola é lugar.** Os dias só contam com o bando na ilha, e quem estuda fica fora do serviço. O mestre usa os limites de `POWER_MASTER_RULES`.
7. **Prova no lugar do sorteio de convite.** `trialGate` fica na frente de `recruitCandidate`. Ficam de fora o arco 1, os aliados que a história traz
   e quem procura o bando no arco 5, para nenhum arco travar.
8. **O motor devolve frases, o narrador escolhe.** `crewAct` e `news` entregam prosa sem número e a conta vai numa nota separada, pelo `freshLine`.

## Alternativas recusadas

- **Migrar o save criando a ficha de todos ao abrir:** escrita sem necessidade, e um save aberto só para olhar mudaria.
- **Fruta e Haki novos também para o capitão:** a criação e os muros dele já são o caminho; dar outro seria o mundo girando em volta dele.
- **Fruta no Mercado Negro:** compra tira o peso da escolha. O bando pode vender a que achou, nunca comprar.

## Consequências

- `UVP_NPC_ENGINE` não foi tocado. Enquanto a pessoa está a bordo, o registro dela ainda passa pela vida dos habitantes; a cópia diária cobre isso.
- Não há coleção no códex para estas falas. As que existem são poucas, neutras e originais, e podem ir para lá quando o Antigravity as escrever.
