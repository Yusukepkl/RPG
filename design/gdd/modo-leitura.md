# Modo leitura (0.23.0)

Melhoria 41 do plano: ler a história como um livro, com letra maior e a narração em voz.

- Um botão no canto do papel da narração: **Modo leitura**. Tocado, ele fica aceso ("Modo leitura ligado").
- Com o modo ligado, a narração fica com letra maior e mais espaço entre as linhas, e a cena vem inteira, sem o "Ler a cena inteira".
- Cada cena nova é lida em voz alta uma vez, com a voz do narrador e uma voz para cada pessoa que fala (a fila de voz que já existia).
  Redesenhar a mesma cena não lê de novo.
- Ligar é um toque do jogador, e é o toque que o iPhone pede para soltar a voz: a cena de agora já começa a ser lida.
- Desligar para a voz na hora e volta a letra de antes.
- A escolha fica guardada no aparelho (preferências), não no save. O narrador por IA continua desligado: a voz lê a narração do motor.

Preferência em `UVP_A11Y.setReadingMode` e `readingModeOn` (03); tela em 08; estilo em `game.html` (`body.uvp-reading`).
Testes ML-01 e ML-02 em `scripts/test-modo-leitura.mjs`.
