// Número de travas canônicas que um estado completo do jogo deve ter.
//
// Antes eram 76. Em 20/12 saíram as 16 travas de história (RETIRED_STORY_LOCKS em
// public/js/01-state-and-world-catalogs.js) e maxCrew12MaxCombat4 virou maxCrew12.
// O jogo calcula o mesmo valor em canonLocksExpected(); os testes conferem os dois.
export const EXPECTED_CANON_LOCKS = 60;
