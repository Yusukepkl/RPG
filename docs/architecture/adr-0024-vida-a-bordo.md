# ADR-0024: Vida a bordo

- **Status:** Accepted (2026-12-30)
- **Contexto:** o bando tinha moral, lealdade e um rótulo de motim, mas nenhum deles mudava nada. A conversa entre tripulantes saía em menos da metade das
  cenas, sem romance. Ninguém tinha passado nem sonho, ninguém ia embora, e o ofício de cada um só contava em viagem ou conserto.
  Regras do Jhon: consequência real, o mundo não gira ao redor do capitão, progressão lenta. GDD em `design/gdd/vida-a-bordo.md`.

## Decisões

1. **Tudo mora em `enginesV6.crewLife`, em campos opcionais** (`stories`, `captain`, `romances`, `fire`, `mutiny`, `leaving`, `left`, `shifts`). Save antigo
   abre sem migração: a leitura calcula a história de partida, e ela só é gravada quando o mundo anda.
2. **Passado e sonho saem da semente, sem repetir no bando.** O jogador só vê o que a pessoa já contou (`storyOf`), nunca a lista inteira.
3. **O sonho do capitão é escolha do jogador**, dita uma vez, na fogueira. O sonho dele combina com o de uns e bate de frente com o de outros.
4. **Um dia, um passo.** `stepAboard` roda no fim do dia do bando: ânimo, romance, escala, ofício, briga, deserção, motim, saída e cartas, nesta ordem.
5. **Motim não é sorteio.** São dias seguidos no fundo, e cada resposta compara fatos (confiança, força) e cobra um preço. Sem resposta, o capitão perde.
6. **Perder gente só depois do arco 1**, e nunca em crise, fuga ou cela. A história já cobra o bastante nessas horas, e nenhum arco trava.
7. **Quem sai leva a ficha junto.** `left` guarda o tripulante inteiro. Quem saiu em paz pode voltar com o mesmo rank e a mesma história.
8. **Posto vazio é neutro.** A escala dá vantagem com a mão certa e problema com a errada; quem ignora a tela não é punido.
9. **O motor lê do códex** (`CREW_PASTS`, `CREW_LIFE_BY_CLASS`, `CREW_FAREWELLS`) e, enquanto as coleções não existem, usa poucas frases neutras (`codexOr`).

## Alternativas recusadas

- **Romance com o capitão:** pediria escolhas e falas próprias, que são lore nova. Fica entre tripulantes adultos, com um par por pessoa.
- **Deserção por sorteio simples da moral:** a pessoa que confia no capitão iria embora igual à que não confia.
- **Descanso automático da escala:** esconderia do jogador a troca entre vigia bem feita e gente cansada.

## Consequências

- O cansaço do bando agora cai com o tempo, mais em porto. Antes ele só subia, e com efeito na moral isso viraria uma descida sem fim.
- Barriga cheia e moral boa desfazem devagar a tensão com o capitão; sem isso, quem reclama uma vez acabaria sempre saindo.
- O convívio em toda cena mexe mais vezes nas relações. O ganho de cada momento continua pequeno e a afinidade nunca cai.
