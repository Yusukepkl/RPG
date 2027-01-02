# ADR-0045: Luta de grupo, até 6 contra 6

- **Status:** Proposed (2027-01-02). Pedido pelo Jhon: até 6 inimigos por luta, o capitão e até 5 aliados escolhidos antes, e "nem toda luta deve ser 6x6, deve ir de acordo com bando e pessoa local".
- **Contexto:** a luta em rodadas (ADR 0018) conhece um inimigo só (`fight.foeId`), e quase todo o motor, as telas e o save leem esse campo. O placar (UI-2) já sabia desenhar até seis barras.

## Decisões

1. **Um alvo por vez, e troca de foco.** `fight.foeId` continua sendo em quem o capitão bate. Os inimigos ficam em `fight.band`; o que é de cada um (guarda, fôlego, intenção, ânimo, leitura, fase, status) fica guardado com ele e entra na luta quando ele vira o foco (`focusOn`, `withFocus`, 11). Assim, golpes, status, elementos, chefes e navio seguem com uma regra só.
2. **Sem gente junto, nada muda.** Luta de um contra um não tem `fight.band` e passa pelo caminho de antes. Save antigo no meio de uma luta continua de um só.
3. **Quantos vêm é do mundo (`bandFor`, `GROUP_RULES.size`).** O tipo de gente sorteia com a semente do dia: patrulha, caçador, cobrador, escolta, cerco, chefe, briga de rua. O mato tem menos gente, o porto de dia tem mais Marinha, e gente conhecida da ilha, do mesmo lado e de mal com o capitão, entra antes dos capangas. O teto é o menor entre seis e o grupo do capitão mais uma folga. Antes de o arco 1 acabar não há folga, e o capitão sozinho encontra um só (dois, se vieram atrás do cartaz). Duelo combinado, civil e gente da história continuam um contra um.
4. **Quem puxou a briga responde por ela (`fight.lead`).** Fama, rixa, dívida, saque, chefe e porto usam o nome dele. A luta acaba quando não sobra ninguém de pé.
5. **Capanga é de passagem.** Vive só em `fight.band[i].rec`, com 45% da vida, e some quando a luta acaba. Se derruba o capitão depois de quem manda já ter caído, vira gente do mundo (`creditFoe`).
6. **Quem vai é o capitão que escolhe, antes (`combat.grupo`, `setParty`).** São até cinco. Sem escolha, o bando se organiza. Depois do primeiro golpe o grupo está fechado. Na luta cada tripulante age sozinho, como sempre.
7. **O bando segura gente.** Cada um que bate pega um inimigo livre e apanha dele: a firmeza (0 a 100) cai, vira ferida e, no zero, a pessoa sai da luta. Com a ordem de avançar, todos vão no alvo. Além do alvo, só dois inimigos acham espaço no capitão por rodada.
8. **Mirar não gasta a vez.** Um toque no placar (`setTarget` no motor, `retarget` na cena) muda o alvo e refaz as escolhas; o nome escrito na ação livre também escolhe.
9. **Alguém pode se oferecer (`volunteers`, `answerVolunteer`).** Pedido do Jhon em 2027-01-02. A oferta sai da semente do dia e do que a pessoa sente, sem mudar nada ao ser lida. A resposta mora em `combat.oferta`, separada de `combat.grupo`, e acaba no primeiro golpe; quem foi por vontade própria entra em `fight.brio`.
10. **Quem já está na frente não muda de número.** `bandFor` respeita o placar da cena antes do primeiro golpe, mesmo que o capitão mexa no grupo.

## Alternativas descartadas

- Uma luta separada por inimigo: o capitão teria vários fôlegos e guardas, e a cena viraria várias cenas.
- Trocar `foeId` por uma lista no motor inteiro: mexeria em todas as regras e no save de uma vez, sem ganho para quem joga.

## Consequências

- Campo novo de inimigo precisa entrar em `FOE_FRESH`; sem isso, ele vaza de um para o outro na troca de foco.
- Eventos novos: `COMBAT_FOE_LEFT`, `COMBAT_TARGET_CHANGED`, `FIGHT_PARTY_CHANGED`, `FIGHT_VOLUNTEER_ANSWERED`.

## Testes

`scripts/test-luta-em-grupo.mjs` (LG-01 a LG-26). As suítes de luta antigas usam gente com `sozinho: true`. Regras e números: `design/gdd/luta-em-grupo.md`.
