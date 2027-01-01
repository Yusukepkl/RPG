# Porta da Grande Linha

## Visão
Os quatro mares são a primeira parte da história, e não um corredor.

## Fantasia do jogador
Olhar a Montanha Reversa no mapa, saber o que falta e sentir que o bando mereceu subir.

## Regras
- A primeira saída dos quatro mares pede, ao mesmo tempo:
  - um navegador de pé, que pode ser o próprio capitão;
  - quatro pessoas no bando, com o capitão;
  - casco em 80% ou mais;
  - Ponteiro de Rota;
  - três ilhas dos quatro mares que lembram de algo que o bando fez.
- Andar entre os quatro mares continua pedindo só navio próprio.
- Quem já passou uma vez entra e sai livre.
- Enquanto o bando tem menos de três pessoas, procurar gente dá certo com mais frequência.

## Onde aparece
- Aba A ilha, em "Agulha e casco": a lista do que está pronto e do que falta.
- Mapa: a ficha do mar e o recado da rota.
- Ação livre: pedir para zarpar responde com o que falta.

## Casos de borda
- Navegador preso ou de cama: a porta fecha até ele voltar.
- Ilha ajudada duas vezes: conta uma.
- Aliado que convida para longe: o convite espera a porta.

## Dependências
Navio e casco, bando, feitos e boatos, arco 2, mapa.

## Ajustes
`NAV_RULES.gate` e `NAV_RULES.prices.logPose` em `public/js/01-state-and-world-catalogs.js`; `CREW_MEET.seek.small` em
`public/js/02-rules-and-power-catalogs.js`. Meta: quem joga com esse rumo chega por volta do dia 60 a 90.

## Critérios de aceite
`scripts/test-porta-da-grande-linha.mjs` (`PG_ONLY=ID`, `PG_SHOTS=pasta`).
