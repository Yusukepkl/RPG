# Áudio: trilha, ambiente e efeitos sonoros

> **Status:** direção de 2026-12-20, ligada em parte. Ambiente, efeitos e música tocam por `UVP_AUDIO` (06), todos
> sintetizados no aparelho (PRs 38 e 418). Nenhum arquivo de som entrou no repositório.
> **Música:** fica a sintetizada do PR 418 (ADR 0043), por decisão do Jhon em 2027-01-01. Onde este guia manda buscar
> música em biblioteca livre (seções 4, 10 e 14), vale essa decisão; o clima descrito para cada lugar continua valendo.
> **Decisões do Jhon (2026-12-20):** som **ligado** por padrão; músicas e efeitos
> de **bibliotecas livres**; o tema do bando **ganha um instrumento a cada
> tripulante**. Ver seção 14.
> **Dono:** audio-director · **Implementação:** depois da auditoria (PR 7), ver seção 11.
> **Irmãos deste guia:** [`design/art/art-bible.md`](../../design/art/art-bible.md) (Diário de Bordo)
> e [`docs/lore/codex/guias/narrador-tom-e-falas.md`](../lore/narrador-tom-e-falas.md) (voz do narrador).
> **Regiões e perigo:** [`docs/lore/codex/ilhas/mapa-e-ilhas.md`](../lore/mapa-e-ilhas.md).

A Art Bible diz como o jogo **parece**; o guia do narrador diz como ele **conta**.
Este documento diz como ele **soa**: o clima musical de cada mar, do combate, da
taberna e dos eventos, os sons do ambiente e o catálogo de efeitos sonoros.

---

## 1. O som em uma frase

**O som de um diário de bordo lido em voz baixa dentro de um navio de madeira.**
Mar, madeira e latão. Instrumentos que cabem num convés, tocados por gente, nunca
uma orquestra de cinema por cima da leitura.

Três princípios, espelhando a Art Bible:

1. **O texto é o palco; a voz é a atriz principal.** A música nunca disputa com a
   narração nem com a voz do narrador (TTS). *Teste: se for preciso aumentar a voz
   para ouvir a música, a música está errada.*
2. **O mundo muda o ar, não a banda.** Região, hora, clima e guerra mudam o
   ambiente, o filtro e o andamento. A "banda do jogo" (instrumentação base e o tema
   do bando) é sempre a mesma, com sotaques de região. *Teste: se uma região pede
   instrumento novo, primeiro tente mudar o ar (ambiente, filtro, tempo).*
3. **Um oceano só.** As 12 tradições soam como sotaques do mesmo mar. Nenhum som,
   tema ou efeito imita a trilha ou o efeito marcante de uma obra (sem tema de One
   Piece, sem "som de Rasengan", sem bordão de herói da Marvel/DC). *Teste: se
   alguém reconhece a obra pelo som, refaça.*

### A banda do jogo (instrumentação base)

| Papel | Instrumentos | Por quê |
|---|---|---|
| Melodia | violino de rabeca, assobio, concertina | Gente do mar tocando no convés |
| Harmonia | violão de nylon, acordeão, harmônio baixo | Calor e madeira, combina com o pergaminho |
| Grave | contrabaixo acústico, tuba ou trombone em surdina | O "latão" da paleta, usado com economia |
| Percussão | bumbo de mão, caixa de madeira, pandeiro, correntes, cascos batendo | Ritmo de remo e de cordame |
| Cor | sinos de navio, cordas raspadas, coro murmurado (sem letra) | Pontuação, mistério, perigo |

Sotaques de região entram **por cima** dessa base (seção 4). Sintetizador puro,
guitarra distorcida e batida eletrônica ficam de fora, com uma exceção: o Inferno,
onde a base se desfaz (seção 4).

---

## 2. Regras de ouro

1. **Narração primeiro.** Durante a fala do narrador ou de um personagem, música e
   ambiente abaixam (ducking). O jogo já prevê isso em `UVP_AUDIO.setDucking`
   (-40%); a meta é **-9 dB na música e -6 dB no ambiente**, com subida de 600 ms
   depois da última fala.
2. **Som também não fala do jogo.** Igual ao narrador: nada de "plim" de nível,
   fanfarra de conquista ou bip de computador. Toda resposta de interface é um som
   do mundo: página virando, selo de cera, bússola, sino, moeda, pena no papel.
3. **Silêncio é instrumento.** Cena calma pode ter só ambiente. Derrota, captura e
   perda de tripulante começam **em silêncio** (2 a 4 s) antes de qualquer música.
4. **O mundo anda sem o jogador, e o som mostra.** Pelo menos um elemento de fundo
   vem de longe: sino de patrulha, canhão distante, gaivotas de outro porto,
   música de taberna atravessando a parede.
5. **Ligado por padrão (decisão do Jhon).** O navegador só deixa tocar som depois
   do primeiro toque do jogador; o som começa nesse toque, com volume moderado
   (master 60%), e as opções de som ficam a um toque na tela. Isso **substitui** a
   regra antiga `B11-I001` ("som ambiente OFF padrão"), e o teste do Bloco 9 em
   `03-rules-authority.js` precisa ser atualizado junto. O mudo (Alt+M e botão)
   e a escolha do jogador ficam salvos: quem desligou o som não é surpreendido na
   próxima vez.
6. **Nada de susto gratuito.** Nenhum som passa de -6 dBFS de pico; sons de impacto
   têm limite de volume próprio (seção 9).
7. **Cada som importante tem um sinal visível.** Quem joga sem som não perde
   informação (seção 9).

---

## 3. As camadas e o mix

Quatro barramentos, um só `AudioContext` para o jogo inteiro (hoje há dois, ver
seção 11).

| Barramento | O que leva | Nível alvo (relativo ao master) | Ducking durante fala |
|---|---|---|---|
| **Voz** | Narrador e personagens (TTS) | 0 dB (referência) | — |
| **Música** | Temas de região, combate, taberna, eventos | -14 dB | -9 dB |
| **Ambiente** | Canais `ondas`, `vento`, `chuva`, `madeira`, `porto` (+ `crackle`) | -18 dB | -6 dB |
| **Efeitos** | Interface, combate, mundo | -10 dB | -3 dB (só não-críticos) |

- **Volume final de referência:** -16 LUFS integrado para a mistura completa
  (padrão de celular e navegador); voz entre -18 e -16 LUFS por fala.
- **Controles do jogador:** master + um controle por barramento. O mixer atual tem
  master e os cinco canais de ambiente; os canais de ambiente ficam como opção
  avançada dentro de "Ambiente".
- **Modo de áudio** (`setAudioMode`: `both | sfx | ambient`): vira três chaves
  independentes (Música, Ambiente, Efeitos), mais simples de entender.

### Música em camadas (vertical)

Cada tema de região é gravado em **3 camadas (stems)** que tocam juntas e entram ou
saem conforme a tensão, sem cortar a música:

| Camada | Conteúdo | Entra quando |
|---|---|---|
| **A · Base** | harmonia + grave, sem melodia | Sempre que a música está ligada |
| **B · Vida** | melodia e percussão leve | Exploração, porto, navegação tranquila |
| **C · Tensão** | percussão forte, cordas graves, coro | Risco alto, perseguição, ameaça à vista |

A troca entre camadas leva 2 s (fade). Troca de **região** ou de **situação** (porto
→ combate) é horizontal: termina a frase musical (até 4 s de espera) e cruza em 1,5 s.

---

## 4. Clima musical por região

Cada região tem um tema próprio de 60 a 90 s em loop, escolhido em biblioteca livre
pelo clima da tabela. Como faixas de biblioteca não trazem o **tema do bando**
(seção 6), ele aparece nas vinhetas curtas dos eventos (zarpar, vitória, cartaz),
não dentro dos temas de região. O ambiente usa os presets que já existem em
`UVP_AUDIO.presets` e `UVP_AUDIO_EXT.EXTRA_PRESETS`.

| Região | Clima | Andamento e modo | Sotaque sobre a base | Ambiente padrão | Luz na Art Bible |
|---|---|---|---|---|---|
| **East Blue** | Manhã, começo, saudade de casa | 96–108 bpm, maior, valsa ou 6/8 de cantiga | assobio, violão dedilhado, gaivotas | `calmaria` | Azul limpo, manhã |
| **West Blue** | Porto rico e traiçoeiro, contrato e leilão | 84–92 bpm, menor com acordes de jazz antigo | clarinete, piano de cabaré desafinado | `noite-porto` / `mercado` | Neblina urbana |
| **North Blue** | Frio, névoa, disciplina de dojô e clã | 70–80 bpm, menor modal (dórico) | flauta de bambu grave, tambor de couro seco | `gelo` | Frio, acinzentado |
| **South Blue** | Calor, vulcão, forja e caça | 100–112 bpm, maior com sétima, síncope | marimba de madeira, bigorna afinada, chocalho | `forja` / `floresta` | Quente, avermelhado |
| **Grand Line (Paraíso)** | Aventura grande, clima que mata | 112–126 bpm, troca de modo maior↔menor a cada 8 compassos | tímpano, metais curtos, cordas em ostinato | `tempestade` (rajadas) | Contraste alto, céu instável |
| **Ilha dos Homens-Peixe** | Beleza submersa, preconceito antigo | 72–84 bpm, maior com acordes suspensos | harpa, sinos de vidro, coro murmurado com reverb longo | `subterraneo` + bolhas (filtro passa-baixa 900 Hz) | Azul profundo, luz de cima |
| **Ilhas do Céu** | Ar rarefeito, templo, vento | 60–72 bpm, lídio (luminoso e estranho) | flauta de pan, sinos de templo, cordas em harmônicos | `floresta` com vento alto, sem ondas | Claro, nevoado |
| **Novo Mundo** | Lenda, imperadores, um erro custa o navio | 120–138 bpm ou 50–60 bpm pesado, menor | tambores de guerra, metais graves cheios, coro grave | `tempestade` / `abismo` | Escuro, mar quase preto |
| **Portal do Inferno (GL-013)** | Vigília, selo, medo antigo | 56–64 bpm, cluster e pedal grave | correntes, sino rachado, órgão de bomba | `abismo` | Preto com brasa |
| **Inferno** | Perda de si | sem pulso fixo, drones | a base **some**: só drones, metal arrastado, respiração | novo preset `inferno` (vento quente, fogo frio, ecos) | Brasa, latão apagado |

**Dificuldade se ouve.** East Blue quase nunca usa a camada C fora de combate. Na
Grand Line a camada C entra com qualquer risco médio. No Novo Mundo a camada A já
tem percussão de guerra por baixo: nunca é totalmente calmo.

**Mar aberto (navegando entre ilhas):** versão do tema da região só com camadas A e
B e mais ambiente; ondas e madeira sobem. Calm Belt (sem vento): música some,
ambiente só com madeira rangendo e água parada; um grave longo anuncia Rei do Mar.

---

## 5. Situações

### 5.1 Combate

O combate do jogo é decidido por 5 eixos e mostra o risco antes da escolha. A
música acompanha o **risco declarado**, não um medidor de vida.

| Fase | Música | Ambiente | Efeitos |
|---|---|---|---|
| Ameaça à vista (antes de escolher) | Tema da região sobe para camada C | Ambiente abaixa 50% | Sino curto de alerta (`alerta_combate`) |
| Combate de risco baixo | Tema de combate leve: percussão de convés + rabeca, 132 bpm | Mantém | Golpes secos, madeira |
| Combate de risco médio | Tema de combate completo, metais curtos | Só vento | + impactos de poder por tradição |
| Combate de risco alto / rank acima | Tema de combate pesado: coro grave e tambor de guerra, 144 bpm | Some | Respiração e coração em primeiro plano |
| Golpe decisivo | 1 s de corte de música, só o impacto | — | Impacto com cauda longa |
| Vitória | Fecho de 4–6 s com o tema do bando em latão; sem fanfarra | Volta aos poucos | Sino do navio, 2 badaladas |
| Derrota / captura | Silêncio 3 s → tema de derrota (violão sozinho, menor) | Grades, ecos | Corrente fechando (`grilhao`) |
| Fuga | Percussão acelera e some com o vento | Vento sobe | Cordame, vela batendo |

- **Duelo marcante** (rival, Supernova, personagem das obras): tema de combate com
  o **motivo do oponente** misturado (seção 6).
- **Combate no mar** (navio contra navio): mesma regra, com canhões e madeira
  partindo; a camada C usa tambor grave em vez de coro.
- **Ferimento permanente:** depois do combate, um acorde sustentado e o som
  `ferimento_grave`; o narrador conta o resto.

### 5.2 Taberna

A música da taberna é **diegética**: vem de músicos dentro da cena, então soa de
dentro do salão (reverb curto, um pouco abafada), e pode parar se a cena pedir
(briga, alguém importante entra, a Marinha chega).

| Região | Taberna |
|---|---|
| East Blue | Cantiga de marinheiro em roda: violão, palmas, gente cantando junto sem letra clara |
| West Blue | Piano desafinado e clarinete, cabaré de porto, conversas abafadas de negócio |
| North Blue | Rabeca lenta e copos, cantoria grave, lareira |
| South Blue | Marimba e chocalho, dança rápida, riso alto |
| Grand Line | Mistura de músicos de vários mares, cada noite um ritmo diferente |
| Homens-Peixe | Harpa e sinos de vidro, cantoria em coro, som com reverb de bolha |
| Ilhas do Céu | Flauta e tambor de mão, festa ao ar livre, vento no meio |
| Novo Mundo | Banda grande de pirata, tambores, gritos; volume alto com briga no fundo |

- **Camadas da taberna:** `porto` alto, conversa (walla) em loop sem palavras
  inteligíveis, copos, cadeiras. Quando o jogador puxa conversa com alguém, a
  música da taberna vai para o fundo (-6 dB) como se a câmera se aproximasse.
- **Boatos:** quando um boato novo entra na cena, um murmúrio curto sobe e baixa.
- **Briga:** música para com um corte (alguém derruba o instrumento), entra o
  combate de risco baixo.

### 5.3 Navio e viagem

| Momento | Som |
|---|---|
| Zarpar | Corrente da âncora, vela enchendo, tema do bando em violão (5 s) |
| Navegando calmo | Ambiente da região + madeira; música só camadas A/B |
| Tempestade | Preset `chuva_conves`/`tempestade`, trovão (`trovao_distante`), madeira gemendo; música desliga ou só camada C grave |
| Neblina | Preset `abismo`, filtro passa-baixa, sino de boia ao longe |
| Noite no mar | `setNightWarmFilter` (900 Hz), música mais lenta (-10% de andamento) |
| Chegar a uma ilha | Gaivotas, sinos do porto (`sinos_porto`), cruza para o tema da região |
| Log Pose apontando | Clique de bússola (`clique_bussola`) + harmônico de vidro |
| Rei do Mar / monstro | Grave longo (30–40 Hz) e água deslocada; tudo o mais abaixa |
| Navio danificado | Madeira estalando irregular no ambiente até reparar |

### 5.4 Eventos do mundo

| Evento | Som | Música |
|---|---|---|
| Jornal chega | Asas de gaivota-correio + papel dobrado (`jornal_chega`) | Nenhuma mudança |
| Cartaz de procurado novo / recompensa sobe | Papel pregado + martelo + `selo_cera` | 3 notas do tema do bando em metal grave |
| Boato | Murmúrio curto | — |
| Recrutamento aceito | Aperto de mão, copo batendo | Tema do bando ganha um instrumento novo (seção 6) |
| Perda de tripulante | Silêncio 4 s, um sino só | Tema do bando sem a voz daquele tripulante |
| Encontro com a tripulação rival | Corte seco, tambor de duas batidas | Motivo do rival |
| Marinha à vista | Corneta naval ao longe | Motivo da Marinha |
| Governo Mundial / Cipher | Nenhum som de aviso; só o ambiente some | Motivo do Governo, bem baixo |
| Personagem das obras aparece fora da região | Silêncio de 1 s + ambiente muda | Motivo de lenda (seção 6) |
| Pior Geração (o capitão entra) | Jornal + cartaz em sequência | Tema do bando em versão completa, uma vez |
| Catástrofe do arco 5 | Sinos de alarme de vários portos, um depois do outro | Tema do bando quebrado (menor, lento) |
| Mercado / economia viva (preço sobe) | Moedas, balança (`moeda`) | — |
| Forja / estaleiro | Bigorna, serra, preset `forja` | — |
| Ilha do Portal se abre | Correntes de ferro negro se soltando, sino rachado | Tema do Inferno começa |

### 5.5 Interface (Diário de Bordo)

| Ação | Som (id) | Duração |
|---|---|---|
| Trocar de aba | `virar_pagina` | 250 ms |
| Abrir ficha (personagem, ilha, item) | `papel_desdobra` | 300 ms |
| Escolha de cena confirmada | `pena_risca` | 350 ms |
| Escolha com risco alto confirmada | `pena_risca` + tambor surdo | 600 ms |
| Salvar | `evento_ledger` (pena + carimbo) | 500 ms |
| Selo de rank revelado (E → SSS) | `selo_cera`, mais grave e mais longo quanto maior o rank | 300–900 ms |
| Erro, ação indisponível | `madeira_oca` (batida seca), nunca bip | 150 ms |
| Diagnóstico da Mesa Mestre | `alerta_diagnostico` (sino pequeno) | 300 ms |
| Busca / mapa | `clique_bussola` | 150 ms |

Mesa Mestre e menus: **sem música**, só os sons de interface (clareza, como na Art
Bible).

---

## 6. Temas e motivos (leitmotivs)

Temas originais do jogo, curtos, fáceis de reconhecer em 2 ou 3 segundos.

| Motivo | Forma | Onde aparece |
|---|---|---|
| **Tema do bando** | 6 notas subindo, termina sem resolver (pergunta); maior | Vinhetas de vitória, zarpar, cartaz, recrutamento e marcos |
| **Rival** | O tema do bando invertido (6 notas descendo), menor | Encontros e duelos com a tripulação rival; vira **aliado** (volta ao maior) ou **inimigo declarado** (mais lento e grave) conforme a relação |
| **Marinha** | Corneta de 4 notas, marcha 2/4 | Patrulha, base, almirantes |
| **Governo Mundial** | Acorde de órgão parado, sem melodia | Cipher, Mary Geoise, Buster Call |
| **Supernovas** | Tema do bando acelerado com outro instrumento por bando | Jornais e encontros com a Pior Geração |
| **Lenda** | Coro grave em 3 notas, muito espaçadas | Yonkou, Almirantes, personagens das obras de rank SS+ |
| **Bando do Chapéu de Palha** | **Sem tema próprio e sem citar a trilha da obra**; usa o tema de região com uma camada de festa (palmas e assobio) | Quando cruzam o caminho do jogador |
| **Inferno** | Tema do bando tocado ao contrário sobre drone | Portal e Inferno |

**O tema do bando cresce com a tripulação (decisão do Jhon).** Cada tripulante recrutado acrescenta um
instrumento ao tema (classe define o instrumento: Navegador = flauta, Músico =
o próprio violino, Cozinheiro = percussão de panela, Combatente = tambor, Médico =
harmônio...). A regra "sem classes repetidas no bando" garante que nenhum
instrumento se repete. Perder um tripulante tira o instrumento dele do tema.

**Como fazer isso só com material livre:** o tema do bando é a única música
**montada** para o jogo, não escolhida pronta. Ele é escrito uma vez (partitura
curta, 6 notas, 8 a 12 compassos) e tocado com **amostras livres de instrumentos**
(pacotes CC0 de violino, flauta, tambor etc.). Sai como camadas separadas, uma por
classe, todas no mesmo andamento e tom; o jogo toca só as camadas dos tripulantes
vivos no bando. São no máximo 12 camadas curtas (≈ 10 s cada), cerca de 1 MB no
total. As variações (rival invertido, versão quebrada da catástrofe, Inferno ao
contrário) saem das mesmas camadas com efeitos (tom, andamento, reverso), sem
gravação nova.

---

## 7. Sotaques das 12 tradições (efeitos de poder)

Cada poder toca um som curto quando usado em combate ou em cena. O som mostra a
**natureza da energia**, com a mesma linguagem náutica, nunca o efeito da obra.

| Tradição | Assinatura sonora | Materiais |
|---|---|---|
| Corsários (Haki e Akuma no Mi) | Haki: pressão de ar, grave que empurra; Fruta: som do elemento da fruta + "gole" da maré (fraqueza ao mar) | ar comprimido, água |
| Clãs de Selos | Papel de selo rasgando, estalo de dedos, sopro curto | papel, corda |
| Conventos de Barreiras | Vidro sendo afinado, zumbido que fecha | vidro, sino |
| Reinos de Grimórios | Página virando em ventania, sílaba sussurrada sem palavra | papel, couro |
| Dojôs da Lâmina Espiritual | Lâmina saindo da bainha, eco em sala vazia | aço, madeira de dojô |
| Guildas de Caçadores | Corda de arco esticando, pulso grave de energia contida | couro, corda |
| Serras da Respiração | Inspiração longa e funda, depois lâmina e vento | respiração, vento |
| Ilhas-Templo de Ki | Ar vibrando como chama, grito curto abafado | fogo, ar |
| Fortalezas do Ferro Negro | Ferro marcado em brasa, chiado, corrente | ferro, brasa |
| Oficinas da Troca | Giz em pedra, estalo elétrico, metal se remoldando | pedra, metal |
| Atóis dos Despertos | Batida de coração acelerando, rasgo de ar | corpo, ar |
| Portos de Detetives | Tique de relógio de bolso, lupa (vidro), página de caderno | relógio, papel |

**Rank muda o peso, não o tipo:** rank E/D = som curto e seco; C/B = com cauda; A/S
= com grave por baixo; SS/SSS = o ambiente inteiro abaixa por 1 s antes (o mundo
"segura o fôlego"). Quando um poder **não afeta** outro (regra da natureza das
energias), o som do golpe "escorrega" (som abafado e curto), para o jogador ouvir
que não pegou.

---

## 8. Hora, clima e guerra

O jogo já tem as peças (`getDaytimeBrightnessHz`, `setNightWarmFilter`,
`selectProfileForWeather`, `applyControlledJitter`). A tabela diz o que cada estado
faz:

| Estado | Música | Ambiente |
|---|---|---|
| Amanhecer (5–7 h) | Só camada A, mais lenta | Gaivotas, `calmaria` |
| Dia (7–19 h) | Normal | Filtro aberto (8.500 Hz) |
| Entardecer (17–19 h) | Camada B com violão em vez de rabeca | Sinos do porto ao longe |
| Noite (19–5 h) | -10% andamento, filtro quente | Filtro 1.400 Hz, grilos em ilha, madeira no mar |
| Céu aberto / brisa | — | Preset da região |
| Neblina | Camada A só | `abismo` + sino de boia |
| Chuva | Camada A abafada | `chuva_conves` |
| Tempestade | Música some ou só camada C grave | `tempestade` + `trovao_distante` aleatório (jitter ±8%) |
| Calor úmido / vulcânico | — | `forja` leve, insetos |
| Frio / vento polar | — | `gelo` |
| Guerra na região | Camada C sempre ativa por baixo; percussão marcial | Canhões ao longe a cada 20–60 s |

Os nomes de clima usados hoje no código (`Céu Aberto`, `Neblina costeira`,
`Tempestade frequente`, `Calor úmido`, `Vento frio`, `Brisa marítima`...) entram
nessa tabela pelo mesmo teste de palavras de `selectProfileForWeather`, que hoje só
reconhece tempestade, noite/neblina e fogueira.

---

## 9. Acessibilidade e conforto

- **Tudo desligável por barramento**, mais o atalho Alt+M que já existe.
- **Todo som com informação tem par visível:** alerta de combate = borda da tela
  em sangue; Marinha à vista = ícone e linha no Diário; cartaz novo = cartão. Ninguém
  depende de ouvir.
- **Proteção de picos:** limitador no master em -1 dBTP; impactos de rank SS/SSS
  nunca acima de -6 dBFS; opção "Reduzir sons fortes" corta 6 dB dos impactos e dos
  trovões.
- **Mono:** opção de som mono (para quem ouve de um lado só e para alto-falante de
  celular). O pan estéreo (`setStereoPanEnabled`) fica desligado em mono.
- **Fones:** manter o aviso de conforto que já existe (`getHeadphoneComfortNotice`).
- **Pausa ao sair da aba** (`setPauseWhenHidden`, já ligado por padrão) e fade de
  dormir (`startSleepFadeOut`) mantidos.
- **Sem informação só por som em tempo limitado:** o jogo não exige reação rápida a
  um som.

---

## 10. Produção dos arquivos

### Origem e licença

- **Bibliotecas livres (decisão do Jhon).** Música, ambiente e efeitos vêm de
  acervos de licença livre para uso comercial, de preferência **CC0** (sem
  exigência de crédito) e, quando não houver, **CC BY** (com crédito na tela de
  créditos). Ficam de fora licenças "não comercial" (NC) e "sem derivados" (ND),
  porque cortamos loops e camadas. Cada faixa é escolhida pelo clima da seção 4,
  com conferência de andamento, tom e se o loop fecha sem emenda.
- Nenhum trecho, sample ou imitação de trilhas de One Piece, animes, DC ou Marvel,
  mesmo que esteja numa biblioteca livre (cover de fã não é livre).
- Cada arquivo de áudio tem uma linha em `assets/audio/CREDITOS.md`: arquivo, autor,
  licença, link.

### Formatos e orçamento (celular primeiro)

| Tipo | Formato | Taxa | Tamanho alvo |
|---|---|---|---|
| Música (cada camada) | Opus em `.webm`, com `.m4a` (AAC) de reserva para iPhone antigo | 96 kbps estéreo | ≤ 1 MB por camada de 75 s |
| Ambiente (loops) | Opus `.webm` / `.m4a` | 64 kbps estéreo | ≤ 400 KB por loop de 30–45 s |
| Efeitos | Opus `.webm` / `.m4a` | 64 kbps mono | ≤ 30 KB cada |

- **Orçamento total:** até 25 MB de áudio, carregado **por região** (o jogo só baixa
  East Blue no começo, cerca de 4 MB). Efeitos de interface (≈ 300 KB) carregam
  junto com o jogo.
- **Loops sem emenda:** música e ambiente começam e terminam no mesmo ponto de onda;
  conferir no navegador antes de aceitar.
- **Variações:** efeitos repetidos (golpe, passo, moeda, página) têm 3 a 5 variações
  e tocam com variação de tom de ±3%, para não cansar.

### Pastas

```text
public/audio/
  musica/<regiao>/<regiao>_A.webm, _B.webm, _C.webm (+ .m4a)
  musica/combate/, musica/taberna/<regiao>/, musica/eventos/
  ambiente/<preset>.webm
  sfx/ui/, sfx/combate/, sfx/mundo/, sfx/poder/<tradicao>/
assets/audio/CREDITOS.md
```

`public/` porque o jogo é servido como está (`engine.code_root: public`).

### Catálogo de efeitos (ids)

Os 8 que o código já lista em `UVP_AUDIO_EXT.SFX_CATALOG` continuam com o mesmo
nome. Os novos seguem o mesmo padrão (minúsculas, sem acento, `_`).

| Grupo | Ids |
|---|---|
| Já no código | `trovao_distante`, `sinos_porto`, `virar_pagina`, `clique_bussola`, `evento_ledger`, `selo_cera`, `alerta_diagnostico`, `passo_areia` |
| Interface | `papel_desdobra`, `pena_risca`, `madeira_oca`, `moeda` |
| Combate | `alerta_combate`, `golpe_seco`, `golpe_lamina`, `tiro_pistola`, `canhao`, `madeira_parte`, `ferimento_grave`, `respiracao`, `coracao`, `golpe_escorrega`, `grilhao` |
| Mundo | `jornal_chega`, `cartaz_pregado`, `murmurio_boato`, `ancora`, `vela_enche`, `sino_boia`, `corneta_marinha`, `rei_do_mar`, `bigorna`, `copos_taberna` |
| Poder | `poder_<tradicao>_<rank>` (12 tradições × 4 pesos: `leve`, `medio`, `forte`, `lenda`) |

---

## 11. O que o código tem hoje (para a auditoria)

Diagnóstico de 2026-12-20, guardado como registro: o código mudou depois (ADR 0006 e ADR 0043), e a tabela abaixo
descreve como era antes.

| Peça | Onde | Estado |
|---|---|---|
| Mixer `UVP_AUDIO` (presets, 5 canais, master, mute, ducking, exportar/importar) | `public/js/03-rules-authority.js` (bloco 11) | **Só guarda números.** Nenhum som toca a partir dele. |
| `UVP_AUDIO_EXT` (perfis por clima, modo, filtro noturno, EQ, fade de dormir, `SFX_CATALOG`) | `public/js/03-rules-authority.js` (B11 ext) | Funções de cálculo; os 8 efeitos do catálogo **não têm arquivo** e nada os toca. |
| `toggleAmbientSeaSound` | `public/js/02-rules-and-power-catalogs.js` | Único som ambiente real: **ruído branco** em loop, criando um `AudioContext` novo a cada vez. Ligado pelo botão da aba Banco. |
| Voz (TTS) | `public/js/06-voice-audio-engine.js` | Funciona; tem o seu próprio `AudioContext` (`unlockAudioContext`). Não avisa o mixer quando começa a falar, então o ducking nunca acontece. |
| Atalho Alt+M e botão de mudo | `03-rules-authority.js` | Mudam o estado do mixer, mas não há som do mixer para calar; o TTS não obedece. |

**Para o áudio funcionar em harmonia com o resto, a implementação precisa:**

1. Um único `AudioContext` desbloqueado no primeiro toque, compartilhado pela voz e
   pelo resto, com os 4 barramentos da seção 3.
2. `UVP_AUDIO` passar a controlar ganhos reais (os números que já guarda viram
   `GainNode`s); mudo e Alt+M calam também a voz.
3. A voz chamar `setDucking(true/false)` ao começar e terminar cada fala.
4. A troca de região, hora, clima, guerra, combate e taberna sair do **mesmo
   barramento de eventos e do mesmo relógio** que a auditoria está unificando, e não
   de chamadas soltas nas telas. O áudio só escuta eventos; nunca muda `state`.
5. Substituir o ruído branco de `toggleAmbientSeaSound` pelos loops de ambiente e
   tirar o botão da aba Banco (que pode sair da barra do jogador, ver
   `auditoria/jogo-anterior`).
6. Testes: mapear região→tema, clima→preset e evento→efeito como funções puras
   (dá para testar em `tests/unit/audio/` sem tocar som).

---

## 12. Botões de ajuste (tuning knobs)

Tudo em dados (um `audio-config` em JSON ou no catálogo), nunca no meio do código:

| Valor | Padrão | Faixa segura |
|---|---|---|
| Ducking música / ambiente / efeitos | -9 / -6 / -3 dB | -3 a -15 dB |
| Retorno depois da fala | 600 ms | 300–1.200 ms |
| Fade entre camadas | 2 s | 1–4 s |
| Cruzamento entre temas | 1,5 s | 0,5–3 s |
| Espera pelo fim da frase musical | até 4 s | 0–8 s |
| Silêncio antes de derrota / perda | 3 s / 4 s | 1–6 s |
| Intervalo de canhões em guerra | 20–60 s | 10–120 s |
| Variação de tom dos efeitos | ±3% | 0–6% |
| Jitter de trovão e gaivotas | ±8% | 0–20% (limite do código: 20%) |

---

## 13. Critérios de aceite

1. Com o som ligado, em cada uma das 10 regiões da seção 4, toca o tema certo e o
   preset de ambiente certo; trocar de região cruza sem corte nem silêncio vazio.
2. Durante qualquer fala do narrador, a música cai pelo menos 9 dB e volta em até
   1,2 s depois da fala.
3. Alt+M e o botão de mudo calam **tudo**, inclusive a voz.
4. Na primeira abertura, o som começa no primeiro toque do jogador, sem ele
   precisar procurar opção; quem desliga o som encontra ele desligado na volta.
   Música de região só é baixada quando a região é visitada.
5. Combate de risco baixo, médio e alto soam diferentes; vitória não tem fanfarra;
   derrota começa com silêncio.
6. Nenhum efeito de interface é um bip sintético; todos estão no catálogo da seção 10.
7. Todo arquivo em `public/audio/` tem linha em `CREDITOS.md` com licença.
8. Primeira carga no celular baixa no máximo 5 MB de áudio.
9. Cada som com informação tem par visível (seção 9).
10. Um ouvinte que conhece as obras não reconhece nenhuma trilha ou efeito delas
    (teste de revisão humana).

---

## 14. Decisões do Jhon (2026-12-20)

1. **Som ligado por padrão**, começando no primeiro toque (seção 2, regra 5). A
   regra antiga `B11-I001` cai.
2. **Músicas e efeitos de bibliotecas livres** (seção 10). *Para a música, trocado em
   2027-01-01: fica a sintetizada (ADR 0043).* A única música montada
   para o jogo é o tema do bando, feito com amostras livres de instrumentos.
3. **O tema do bando ganha um instrumento a cada tripulante** (seção 6), e perde o
   instrumento de quem sai ou morre.
