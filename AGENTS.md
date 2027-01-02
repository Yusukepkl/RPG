# Agentes neste repositório

- Regras do projeto: `CLAUDE.md` (código) e `GEMINI.md` (Antigravity: lore, imagens e blocos de código).
- Estado do trabalho, o que está quebrado e a fila: `PROGRESSO.md`. Leia antes de começar.
- Reescrita do texto de modelo das ilhas e tripulações do códex: siga `docs/agentes/reescrita-de-molde.md`.

## Copilot e outros agentes de código

Valem as regras do `CLAUDE.md` e a seção 9 do `GEMINI.md` (branch por bloco, suíte inteira, o que já quebrou a main, documentos no
mesmo PR). Em resumo:

- Um PR por assunto, com o texto em português e a lista do que foi testado de verdade.
- Não diga que está pronto com a suíte "Testes" do GitHub vermelha, cancelada ou ainda rodando.
- Não edite `docs/lore/codex/` nem `docs/antigravity-status.md`. Arquivo gerado (`public/js/00-codex-dados.js`, `public/js/codex/`) só muda por `npm run codex`.
- Não junte PR. Quem junta é o Jhon, porque juntar publica o jogo.
