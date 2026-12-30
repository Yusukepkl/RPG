# Raça na criação e elementos na luta (GDD curto)

Raça é corpo, não destino. Elemento é um detalhe que recompensa quem observa. Nenhum dos dois ganha a luta sozinho. Decisões no ADR 0020.

## Raça

A criação tem um bloco "Raça", fechado e já em Humano. Quem não quer pensar nisso não toca nele. As 84 raças vêm do códex, agrupadas por
cultura. Todas têm regra própria. Raça nova no códex entra neutra até ganhar a linha dela em `scripts/codex/racas-regras.mjs`, e o teste RE-01 avisa quais são.

| Raça | Bom | Ruim |
|---|---|---|
| Humano | Serve em qualquer lugar | Não se destaca em nenhum |
| Humano das Pontes | Conversa e acordo | Escuro e neblina |
| Coralino | Nado, golpe de água | Calor, frio, fogo, preço de porto |
| Alado de Barlavento | Esquiva com vento e no convés | Vida, chuva, calor, golpe de água |
| Pelamar | Neblina, golpe de raio | Calor, golpe de água |
| Gigante das Correntes | Vida | Esquiva, fome no mar |
| Frestante | Esquiva, escuro | Vida, convés |
| Vergueiro | Usar o lugar, convés | Vida, ruína e mata |
| Brumano | Nado, neblina, frio | Calor, golpe de fogo |
| Casulino | Vida, escuro | Vento, convés, golpe de fogo |
| Argilense | Vida, calor | Nado, frio, chuva, golpe de água |
| Anilado | Observar no escuro e na neblina | Vida |
| Garapeno | Chuva, mata, golpe de água | Vida, calor |
| Humano dos Atóis | Conversa e acordo | Noite, frio |
| Nacarado | Frio, golpe de luz | Calor, enganar no sol |
| Grotense | Escuro, ruína | Sol forte, convés |
| Courino | Vida, neblina | Nado, fome no mar, conversa |
| Ferrino | Esquiva | Golpe de raio, convés |
| Mudante | Enganar de noite | Vida, fome no mar, frio |
| Humano dos Dojôs | Frio | Noite e neblina |
| Gessano | Escuro, golpe de gelo | Vida, calor |
| Salitrino | Vida, calor | Chuva, golpe de água, enganar |
| Tencino | Convés, neblina | Vida, ruína, calor |
| Limalho | Vida, convés | Chuva |
| Vadeiro | Chuva, convés | Calor, golpe de fogo |
| Humano dos Templos | Calor e frio | Vida |
| Verdante | Usar o lugar | Vida, esquiva, calor |
| Caudano | Vida, convés | Fome no mar, enganar, conversa |
| Buziano | Vida, frio, golpe de gelo | Esquiva, calor |
| Pulsano | Esquiva | Vida, usar o lugar, frio |
| Faunino | Convés, golpe de fogo | Calor, ruína |
| Humano das Serras | Frio | Noite, golpe de fogo |
| Basaltino | Calor, golpe de fogo | Nado, convés, frio, chuva |
| Breuno | Escuro, frio | Sol forte, golpe de luz |
| Cristeiro | Convés, frio, golpe de vento | Vida, ruína, calor |
| Cedrino | Mata | Calor, vento, golpe de fogo |
| Brasado | Vida, frio | Fome no mar, calor |
| Humano dos Conventos | Chuva | Noite e neblina |
| Cerreno | Vida, escuro | Golpe de fogo e de raio |
| Cantarino | Conversa e ordem, mesmo com vento | Enganar, calor |
| Lacrino | Vida | Frio, calor |
| Limino | Noite e neblina | Vida, sol forte, golpe de luz |
| Alcatrino | Vida, frio | Esquiva, calor, golpe de fogo |
| Humano das Guildas | Conversa e acordo | Noite e neblina |
| Quitinoso | Vida | Nado, esquiva, frio |
| Carmínio | Vida, escuro | Enganar, calor e frio |
| Dobrino | Esquiva, ruína | Frio, golpe de fogo |
| Copino | Mata, convés, neblina | Vida |
| Manguino | Chuva, mata, golpe de água | Vida, calor |
| Humano das Oficinas | Usar o lugar | Vida, calor e frio |
| Ocreno | Calor, golpe de luz | Frio, chuva, neblina |
| Latonado | Vida | Golpe de raio, frio, convés |
| Calcino | Vida, calor | Nado, esquiva, frio, golpe de gelo |
| Enxertado | Escuro, convés, ruína | Vida, preço de porto |
| Juncano | Esquiva, ruína | Vida, frio |
| Humano das Fortalezas | Vento | Vida, noite |
| Folino | Vida, calor | Chuva, frio, fome no mar |
| Alveno | Frio, vento, neblina | Vida, calor |
| Dunano | Calor | Frio, preço no North Blue |
| Musguino | Mata | Vida, vento, calor |
| Cornado | Vida, ruína, chuva | Nado, esquiva, conversa |
| Humano dos Portos | Enganar no porto, neblina | Vida, noite, frio |
| Noitino | Noite, chuva | Vida, sol forte, golpe de luz |
| Lajino | Vida, frio | Esquiva, calor |
| Drenano | Nado, chuva, frio, golpe de água | Vida, calor, vento |
| Fuligino | Neblina, ruína | Vida, calor, golpe de fogo |
| Diquense | Vida, chuva | Esquiva, fome no mar |
| Humano dos Grimórios | Usar o lugar | Vida, calor |
| Folhano | Vento, noite, convés | Vida, golpe de raio |
| Broquino | Vida, convés, calor | Nado, usar o lugar, frio |
| Seivado | Chuva, mata | Fome no mar, calor, golpe de fogo |
| Gizeno | Escuro, enganar de noite | Vida, sol forte, frio, golpe de luz |
| Turfense | Vida, chuva, frio | Convés, calor |
| Humano de Runeterra | Conversa e acordo | Calor, frio, neblina |
| Felpudo | Esquiva, mata | Vida, nado, vento |
| Encantado | Mata, convés, escuro | Porto, golpe de fogo |
| Guelreiro | Nado, chuva, golpe de água | Calor, vento, golpe de fogo |
| Geadino | Frio, vento, golpe de gelo | Calor, golpe de fogo |
| Penedão | Vida, frio | Nado, esquiva, ruína, calor, fome no mar |
| Areano | Vida, calor, golpe de luz | Convés, frio, chuva |
| Embainhado | Vida | Esquiva, conversa, preço de porto |
| Fendeiro | Vida, escuro | Sol forte, conversa, golpe de luz e de fogo, preço de porto |
| Brumoso | Noite, neblina, frio | Vida, sol forte, golpe de luz |
| Calhau | Vida, escuro | Nado, esquiva, frio, golpe de gelo |

- **Água:** quem nada bem bate 10% mais dentro d'água e traz uma comida a mais da pescaria. Quem come uma fruta afunda, seja de que raça for.
- **O mundo:** algumas lojas cobram mais ou menos, e o preço diz o motivo. Alguns ofícios começam um passo mais perto ou mais longe, uma vez só.
  De vez em quando o porto repara no corpo do capitão.
- **Equilíbrio medido (30/12, 84 raças):** 240 lutas de até 6 rodadas por raça, com as mesmas sementes. A diferença para o humano, na média da
  vida tirada menos a perdida, vai de 2,2 pontos a menos a 2,5 a mais em cada cem. O teste RE-17 faz 60 lutas por raça e segura isso em 5;
  `RE_LUTAS=240` faz a conta longa. Raça que passar de 2,5 na conta longa pede ajuste. O que só vale num lugar ou num
  tempo (mata, frio, noite) aparece pouco nessa conta; ali cada peso para em 8 pontos, e o RE-01 confere.
- **Cuidado ao ajustar:** enganar e usar o lugar dão certo ou não por uma marca fixa, então +1 e +5 podem pesar igual. Raça com um dos dois paga em vida.

## Elementos

| Contra | Fere mais (×1,25) | Fere menos (×0,75) |
|---|---|---|
| Fogo | água, terra | fogo, gelo, vento, luz |
| Água | gelo, raio | fogo, água |
| Gelo | fogo | gelo |
| Raio | terra | raio, vento |
| Vento | fogo, gelo, raio | água, terra |
| Terra | água, gelo, vento | fogo, raio |
| Luz | sombra | luz |
| Sombra | luz | sombra |

- Vale para o capitão, para o bando e para o inimigo. Técnica que não fere não conta elemento.
- **Lugar e tempo:** a chuva segura o fogo e ajuda água e raio; o frio ajuda o gelo; o calor ajuda fogo e luz; a noite ajuda a sombra; a neblina
  segura a luz; o vento ajuda o vento. Tudo somado fica entre ×0,7 e ×1,3.
- **Observar** mostra o elemento do inimigo, o que o fere mais e menos, e a tabela inteira. Só depois disso a escolha da técnica avisa que ela
  fere mais ou menos.
