# Luta em rodadas, as onze melhorias: evidência (2026-12-29)

Tela de 390 x 844 no Chromium, com campanha de teste e três tripulantes. Cada imagem é de uma luta própria, jogada pelos botões e pelo campo
de frase livre. A situação de partida (dia, lugar, vida, fôlego) foi preparada pelo teste. Não foi vista em celular de verdade.

| Imagem | O que mostra |
|---|---|
| `2026-12-29-luta-melhorias-01-cenario.png` | Luta na mata: o capitão usa a moita, e o placar diz o lugar e o tempo |
| `2026-12-29-luta-melhorias-02-objetivo.png` | Dona Benta tirada do meio da briga: luta vencida sem derrubar o inimigo |
| `2026-12-29-luta-melhorias-03-aprende.png` | O mesmo golpe pela quarta vez: o inimigo já decorou |
| `2026-12-29-luta-melhorias-04-marcas.png` | Cena seguinte à luta: a dor continua no alto da tela, com os dias que faltam |
| `2026-12-29-luta-melhorias-05-velocidade.png` | Ordem da rodada, do mais rápido ao mais lento |
| `2026-12-29-luta-melhorias-06-guarda.png` | Guarda quebrada de tanto defender: o placar mostra "aberta" |
| `2026-12-29-luta-melhorias-07-folego.png` | Fôlego baixo depois do golpe forte; defender devolve |
| `2026-12-29-luta-melhorias-08-moral.png` | O inimigo chama reforço e depois foge |
| `2026-12-29-luta-melhorias-09-observar.png` | Próximo golpe e ponto fraco descobertos |
| `2026-12-29-luta-melhorias-10-clima.png` | Convés, chuva e noite, com o que cada um muda |
| `2026-12-29-luta-melhorias-11-cena-final.png` | Vitória e a cena que fecha a luta |
| `2026-12-29-luta-melhorias-12-escolhas.png` | As escolhas da rodada, com as de apoio em "Mais escolhas" |

Testes: `scripts/test-luta-melhorias.mjs` (26; LM-N01 a LM-N11 jogam estas lutas) e `scripts/test-luta-em-rodadas.mjs` (19). Para refazer as imagens:
`LM_SHOTS=pasta LM_ONLY=LM-N node scripts/test-luta-melhorias.mjs`, com o servidor na porta 3000. O peso das lutas medido está em
`design/gdd/luta-em-rodadas.md`.
