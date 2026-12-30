# Criação do capitão e classes do bando (GDD curto)

O jogador diz quem é em menos de um minuto e a história faz o resto. Não há nome de bando, navio nem ordem
de recrutas prontos. Fonte de lore: `docs/lore/codex/mundo/doze-universos-e-tripulacao.md`, seção 5.

## Criação
| Campo | Regra |
| --- | --- |
| Nome | obrigatório, até 40 letras |
| Idade | 14 a 60, começa em 18, e fica travada |
| Descrição | opcional, até 280 letras |
| Raça | uma das 37 do códex; sem escolha, humano (`raca-e-elementos.md`) |
| Classe | uma das 11 (Capitão é cargo, não classe); Combatente pede subclasse |
| Poder | 1 afinidade, ou 1 Akuma no Mi e 1 afinidade |

- **Afinidade:** um dos 12 sistemas de poder. Diz o que o capitão aprende, sem anular os outros.
- **Fruta:** 9 sorteadas, 3 Logias, 3 Paramecias e 3 Zoans. A de rank mais alto aparece menos. O jogador pode
  sortear de novo. Ela é achada no fim do arco 1; quem não escolheu fruta acha uma peça da classe.

## Classes e o que cada uma faz
| Classe | Efeito no jogo |
| --- | --- |
| Combatente | +6% no dano do capitão |
| Artilheiro | +4% no dano, 15% menos emboscada |
| Navegador | viagem 15% mais curta, 40% menos risco de tempo ruim |
| Inventor | armas se gastam 50% menos, +3% no dano |
| Carpinteiro Naval | +10% em cada reparo, reparo 30% mais barato, 40% menos dano de incidente |
| Cozinheiro | 25% menos comida, 1 de fadiga a menos por dia, +3 de coesão |
| Médico | cada dia conta por dois na cura |
| Timoneiro | 20% menos emboscada, 25% menos dano de incidente, 1 de fadiga a menos por dia |
| Vigia | 40% menos emboscada |
| Músico | 2 de fadiga a menos por dia, +6 de coesão |
| Especialista | +1 pista ao investigar |

## Regras do bando
- Até 12 pessoas, contando o capitão, sem ordem e sem teto de combatentes.
- Classe com a mesma subclasse não se repete, e no máximo 2 pessoas dividem uma classe. O capitão conta.
- Subclasse que também é classe rende metade. Lesão grave também corta o efeito pela metade. O apoio no dano
  para em 24%.
- Ninguém é contratado por menu: a pessoa aparece numa cena, e o convite é uma escolha.
- Na ficha, o capitão pode pedir quatro tarefas que gastam estamina: pescar, cuidar do casco, cozinhar um
  banquete ou descansar. Sem pedido, cada um escolhe o próprio dia.

## Casos de borda
- Nome vazio ou fruta fora do sorteio: a criação diz o que falta e não começa.
- Dois toques em "Começar": só uma campanha nasce.
- Bando cheio ou função repetida: a pessoa não entra e a cena diz o motivo.

## Ajuste
`CREATION_RULES`, `CREW_CLASSES`, `CREW_CLASS_TUNING`, `CREW_COMPOSITION_RULES` e `CREW_ACTIVITIES` (02).

## Critérios de aceite
`scripts/test-creation-and-story-locks.mjs`, `scripts/test-crew-classes.mjs` e `TAR-01` em
`scripts/test-pacote-f.mjs`.
