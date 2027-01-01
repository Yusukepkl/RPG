# Save enxuto (0.22.0)

Uma campanha sem fim não pode ter um save que cresce sem parar: no iPhone o espaço do navegador acaba.

## Como estava

Numa campanha de vinte sagas, medida no teste, o save crescia uns 27 KB por saga. Quase tudo vinha do histórico das ilhas
distantes (o mundo anda em mais de mil ilhas) e da vida das pessoas que o bando viu uma vez só.

## A arrumação do mês

Uma vez a cada 30 dias de história, no passo do dia:

| O quê | Regra |
|---|---|
| Ilha onde o bando nunca pisou e nunca deixou marca | guarda só as 3 notícias mais novas do último ano; sem nenhuma, sai do save |
| Pessoa da ilha vista uma vez só, sem laço, há 120 dias sem aparecer | guarda só as 3 linhas e a meta mais novas da vida dela |
| Brigas longe da vista do bando | as 40 mais novas |

Laço é: estar no bando, ter palavra ou dívida aberta com o capitão, ser a figura da saga aberta, estar numa missão aberta, relação
de 5 para cima ou para baixo, ou ter sido vista mais de uma vez. Gente das obras nunca entra na arrumação. Ilha onde o bando pisou
guarda o histórico inteiro.

## Resultado

Com a arrumação, o save cresce uns 12 KB por saga. O teste de 20 sagas seguidas (`scripts/test-save-enxuto.mjs`, SE-02) segura
menos de 16 KB por saga e confere que o save reabre com as mesmas sagas, o mesmo dia e o mesmo bando. Regras em `SAVE_TRIM_RULES` (02).
