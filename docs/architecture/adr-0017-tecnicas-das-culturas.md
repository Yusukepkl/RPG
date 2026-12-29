# ADR-0017: As técnicas das 12 culturas no jogo

- **Status:** Accepted (2026-12-29)
- **Contexto:** o Antigravity escreveu 288 técnicas, 24 por cultura (`docs/lore/codex/poderes/tecnicas-*.md`), só em texto.
  Depende do ADR-0012 (poder por cultura), do ADR-0015 (primeira tela leve) e do ADR-0016 (ritmo lento). GDD em
  `design/gdd/poder-por-cultura.md`.

## Decisões

1. **O texto fica no códex; a ligação com o jogo, em `scripts/codex/tecnicas-regras.mjs`.** Uma linha por técnica, pelo código:
   caminhos que a ensinam, tipo, extras e a frase curta da cena. O gerador recusa técnica sem linha, linha sem técnica e
   caminho que não existe. Os arquivos do Antigravity não mudam.
2. **Força e custo saem de uma tabela só** (`CULTURE_TECH_RULES`, em 02), por estágio, rank e tipo. O rank é o que o códex
   escreveu, e é o mesmo que vale no choque de ranks.
3. **Um pacote por cultura** (`public/js/codex/tecnicas_<sistema>.js`). A abertura leva só a lista vazia. O jogo baixa o do
   capitão depois do mundo; a criação baixa o da afinidade que a pessoa olha.
4. **Uma técnica por vez.** Cada uma tem o domínio em que se abre (`opensAt`), espalhado dentro do estágio dela. O segundo
   caminho e o dom de nascença, que chegam tarde, abrem de 40 em 40 pontos. O valor é calculado: nada novo vai para o save.
5. **Nada de motor novo.** `sheetTechniques` junta as técnicas da cultura à ficha, e luta, energia, lesão, cura e virada seguem
   pelas funções de sempre.
6. **A luta reveza.** `fightChoices` recebe o número da cena e alterna entre as técnicas que ferem quase igual
   (`POWER_SCENE_RULES.nearBest`) e entre as que abrem a guarda, agora também defesa, suporte e anulação.
7. **O narrador conta o que se vê.** A primeira frase da assinatura entra na cena por `freshLine`. No pedido à IA, a técnica
   usada vai como primeiro trecho de `codexLore`, dentro do limite de 600 letras. A IA continua devolvendo só prosa.
8. **O guarda de toques fica de pé** (10). Ele segura o toque até chegar o pacote da cultura do capitão. Se a rede falhar, o
   jogo segue com as técnicas de sempre e tenta de novo a cada toque.

## Consequências

- Técnica nova no códex pede uma linha em `tecnicas-regras.mjs` e `npm run codex`.
- Teste de navegador que começa campanha e toca na mesma hora chama antes `UVP_PACOTES.pedir(cultureTechniquePack(sistema))`.
- Oito técnicas só chegam por caminho lendário, com dom de nascença: as quatro de anti-magia, `DOJ-TEC-19`, `DOJ-TEC-20`,
  `CAC-TEC-22` e `TKI-TEC-24`.
- Pessoas do mundo (`npcTechniques`) ainda não usam estas técnicas: o pacote na mão é só o do capitão.
- Testes: `scripts/test-tecnicas-das-culturas.mjs` (TC_ONLY=ID).
