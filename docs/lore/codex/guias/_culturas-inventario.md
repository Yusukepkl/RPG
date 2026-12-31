# Inventário e Lista de Conferência — As 12 Culturas (`gemini/culturas-12`)

Este documento lista tudo o que já existia no códex único e cada ID planejado para elevar as 12 culturas ao nível de profundidade de Runeterra. Nenhum item listado em `### IDs planejados` pode ficar sem entrada na conferência final.

## Verificação do branch `jhonatan/project-thread-nxwcge`

- **Status no Git:** o commit `29c2878` (`jhonatan/project-thread-nxwcge`) já é ancestral de `origin/main` (`89068e6`).
- **História migrada:** o commit `d2f03c6` adicionou no código os **66 marcos** (6 por cultura em 11 culturas), **72 eventos**, **24 festas** e **96 pessoas comuns** (8 por cultura). O commit `29c2878` migrou esses catálogos para `docs/lore/codex/culturas/<slug>/{marcos-no-jogo,eventos-no-jogo}.md` e `personagens/<slug>.md`.
- **Regras culturais ainda no código (`public/js/02-rules-and-power-catalogs.js` linhas 5752–6057 e `design/gdd/culturas-na-historia.md`):** os laços de facção (`CULTURE_FACTIONS`: `1:fac-shino`, `2:fac-juju`, `3:fac-bc`, `5:fac-hun`, `10:fac-x`), os 6 níveis de laço (`Portas fechadas`, `Olhar torto`, `Desconhecidos`, `Bem recebidos`, `Amigos`, `Gente da casa`), os custos narrativos (`CULTURE_COSTS`) e a matriz `CULTURE_TIES` são preservados sem alteração de código nem de `**Tom:**` em `culturas/lacos.md`.
- **Ilha de convergência sem cultura única:** `atlas-nucleo-do-abismo-vermelho-o-campanario-submerso` (Inferno, `tradição: Convergência (espírito, maldição e ferro)`) será enriquecida de forma cruzada durante o lote de `fortalezas-ferro-negro` (dialogando com `conventos-de-barreiras` e `dojos-lamina-espiritual`).
- **Cuidado com testes:** `docs/lore/codex/culturas/corsarios/marcos.md` não é criado (`CU-03` exige exatamente 11 `marcos.md`); os 4 novos marcos de Corsários vão para `culturas/corsarios/marcos-no-jogo.md`.

## 1. Corsários (One Piece) — `corsarios` (`COR`)

- **Obra-fonte:** One Piece · **Sistema único:** `haki` · **Laço × Runeterra:** `comércio`
- **Total de IDs planejados nesta expansão:** `170` (+ enriquecimento de `codex.md`, `28` ilhas `atlas-*`, `11` pares em `lacos.md` e fichas visuais `exp-*.json`)

### Já existe no códex
- **Arquivos da cultura:** `codex.md`, `eventos-no-jogo.md`, `eventos.md`, `festas.md`, `poder-em-cena.md`
- **Personagens:** `39` (25 `CAN-`, 8 pessoas comuns)
- **Ilhas:** `3` `LOC-*` (LOC-001, LOC-012, LOC-013), `28` `atlas-*` (atlas-vila-do-laranjal-costa-do-circo-vermelho, atlas-encosta-de-syrup, atlas-porto-da-fumaca-branca, atlas-cidade-das-aguas-e-dos-estaleiros, atlas-arquipelago-dos-mangues-de-resina, atlas-porto-da-biblioteca-queimada, atlas-fiorde-do-casco-quebrado, atlas-ilha-da-fenix-azul-vale-das-cinzas-quentes ...)
- **Vias existentes (`haki`):** `4` (VIA-HAK-OBSERVACAO, VIA-HAK-ARMAMENTO, VIA-HAK-DUAS-CORES, VIA-HAK-CONQUISTADOR)
- **Marcos no jogo (`marcos-no-jogo.md`):** `0` · **Eventos/Festas (`eventos-no-jogo.md`):** `8` · **Itens (`itens/culturas/`):** `8`

### IDs planejados
- **Subculturas (7):** `COR-SUB-east-blue-vilas`, `COR-SUB-grand-line-rotas`, `COR-SUB-novo-mundo-imperios`, `COR-SUB-homens-peixe-recifes`, `COR-SUB-povos-do-ceu`, `COR-SUB-reino-samurai-wano`, `COR-SUB-gigantes-de-elbaf`
- **História (6):** `COR-HIS-01`, `COR-HIS-02`, `COR-HIS-03`, `COR-HIS-04`, `COR-HIS-05`, `COR-HIS-06`
- **Ilhas novas (9):** `COR-ILH-fuschia-cais-baixo`, `COR-ILH-cocoyasi-pomares`, `COR-ILH-loguetown-praca-alta`, `COR-ILH-alabasta-alubarna`, `COR-ILH-water-seven-canais`, `COR-ILH-sabaody-bosque-raiz`, `COR-ILH-ilha-dos-tambores`, `COR-ILH-pais-de-wano-porto-kuri`, `COR-ILH-elbaf-porto-do-carvalho`
- **Zonas perigosas (3):** `COR-ZNP-triangulo-florian`, `COR-ZNP-impel-down-fossa`, `COR-ZNP-ilha-dos-raios-eternos`
- **Personagens canônicos novos (18):** `COR-CAN-sabo`, `COR-CAN-portgas-d-ace`, `COR-CAN-boa-hancock`, `COR-CAN-silvers-rayleigh`, `COR-CAN-yamato`, `COR-CAN-katakuri`, `COR-CAN-charlotte-linlin`, `COR-CAN-kaido`, `COR-CAN-marshall-d-teach`, `COR-CAN-kuzan-aokiji`, `COR-CAN-borsalino-kizaru`, `COR-CAN-sakazuki-akainu`, `COR-CAN-fujitora-issho`, `COR-CAN-koby`, `COR-CAN-vivi-nefertari`, `COR-CAN-doflamingo`, `COR-CAN-perona`, `COR-CAN-carrot`
- **Personagens originais (30):** `COR-ORG-01`, `COR-ORG-02`, `COR-ORG-03`, `COR-ORG-04`, `COR-ORG-05`, `COR-ORG-06`, `COR-ORG-07`, `COR-ORG-08`, `COR-ORG-09`, `COR-ORG-10`, `COR-ORG-11`, `COR-ORG-12`, `COR-ORG-13`, `COR-ORG-14`, `COR-ORG-15`, `COR-ORG-16`, `COR-ORG-17`, `COR-ORG-18`, `COR-ORG-19`, `COR-ORG-20`, `COR-ORG-21`, `COR-ORG-22`, `COR-ORG-23`, `COR-ORG-24`, `COR-ORG-25`, `COR-ORG-26`, `COR-ORG-27`, `COR-ORG-28`, `COR-ORG-29`, `COR-ORG-30`
- **Vias / Escolas (6):** `COR-VIA-luta-dos-pes-negros`, `COR-VIA-esgrima-tres-laminas`, `COR-VIA-carate-homem-peixe`, `COR-VIA-navegacao-de-nuvens`, `COR-VIA-artes-dos-dials`, `COR-VIA-rokushiki-da-marinha`
- **Estágios (2):** `COR-EST-espada-negra`, `COR-EST-rota-do-imperador`
- **Técnicas (24):** `COR-TEC-01`, `COR-TEC-02`, `COR-TEC-03`, `COR-TEC-04`, `COR-TEC-05`, `COR-TEC-06`, `COR-TEC-07`, `COR-TEC-08`, `COR-TEC-09`, `COR-TEC-10`, `COR-TEC-11`, `COR-TEC-12`, `COR-TEC-13`, `COR-TEC-14`, `COR-TEC-15`, `COR-TEC-16`, `COR-TEC-17`, `COR-TEC-18`, `COR-TEC-19`, `COR-TEC-20`, `COR-TEC-21`, `COR-TEC-22`, `COR-TEC-23`, `COR-TEC-24`
- **Itens (18):** `COR-ITM-01`, `COR-ITM-02`, `COR-ITM-03`, `COR-ITM-04`, `COR-ITM-05`, `COR-ITM-06`, `COR-ITM-07`, `COR-ITM-08`, `COR-ITM-09`, `COR-ITM-10`, `COR-ITM-11`, `COR-ITM-12`, `COR-ITM-13`, `COR-ITM-14`, `COR-ITM-15`, `COR-ITM-16`, `COR-ITM-17`, `COR-ITM-18`
- **Bestiário (12):** `COR-BST-rei-dos-mares-listrado`, `COR-BST-laboon-baleia-ilha`, `COR-BST-krab-do-deserto`, `COR-BST-pato-karoo-veloz`, `COR-BST-lagarto-de-borda-cega`, `COR-BST-serpente-celeste-nola`, `COR-BST-javali-gigante-wano`, `COR-BST-touro-de-mar-yagara`, `COR-BST-peixe-lutador-dressrosa`, `COR-BST-lobo-das-neves-drum`, `COR-BST-tubarao-martelo-abissal`, `COR-BST-passaro-sul-bussola`
- **Facções (6):** `COR-FAC-frota-revolucionaria`, `COR-FAC-marinha-qg-central`, `COR-FAC-cipher-pol-sombra`, `COR-FAC-corsarios-do-governo`, `COR-FAC-frota-dos-imperadores`, `COR-FAC-guilda-dos-carpinteiros`
- **Tripulações (6):** `COR-TRP-piratas-do-ruivo`, `COR-TRP-piratas-coracao`, `COR-TRP-piratas-kid`, `COR-TRP-piratas-barba-negra`, `COR-TRP-frota-grande-cabo`, `COR-TRP-guarda-real-ryugu`
- **Marcos no jogo (4):** `COR-MAR-01`, `COR-MAR-02`, `COR-MAR-03`, `COR-MAR-04`
- **Eventos no jogo (8):** `COR-EV-01`, `COR-EV-02`, `COR-EV-03`, `COR-EV-04`, `COR-EV-05`, `COR-EV-06`, `COR-EV-07`, `COR-EV-08`
- **Lendas / Arcos (5):** `COR-LND-01`, `COR-LND-02`, `COR-LND-03`, `COR-LND-04`, `COR-LND-05`
- **Mistérios (5):** `COR-MYS-01`, `COR-MYS-02`, `COR-MYS-03`, `COR-MYS-04`, `COR-MYS-05`
- **Laço Runeterra (1):** `COR-LAC-runeterra`

## 2. Clãs de Selos (Naruto) — `clas-de-selos` (`SEL`)

- **Obra-fonte:** Naruto · **Sistema único:** `alento` · **Laço × Runeterra:** `respeito`
- **Total de IDs planejados nesta expansão:** `170` (+ enriquecimento de `codex.md`, `4` ilhas `atlas-*`, `11` pares em `lacos.md` e fichas visuais `exp-*.json`)

### Já existe no códex
- **Arquivos da cultura:** `codex.md`, `eventos-no-jogo.md`, `eventos.md`, `festas.md`, `marcos-no-jogo.md`, `marcos.md`, `poder-em-cena.md`
- **Personagens:** `25` (16 `CAN-`, 8 pessoas comuns)
- **Ilhas:** `1` `LOC-*` (LOC-003), `4` `atlas-*` (atlas-reino-das-dunas-de-areia-viva, atlas-ponte-da-geada-cinzenta, atlas-ilha-da-folha-fria, atlas-arquipelago-da-vila-do-sol-selado)
- **Vias existentes (`alento`):** `8` (VIA-CHK-FOGO, VIA-CHK-VENTO, VIA-CHK-RAIO, VIA-CHK-TERRA, VIA-CHK-AGUA, VIA-CHK-CURA-E-ILUSAO, VIA-CHK-PORTOES, VIA-CHK-LINHAGEM)
- **Marcos no jogo (`marcos-no-jogo.md`):** `6` · **Eventos/Festas (`eventos-no-jogo.md`):** `8` · **Itens (`itens/culturas/`):** `8`

### IDs planejados
- **Subculturas (7):** `SEL-SUB-folha-costeira`, `SEL-SUB-nevoa-sangrenta`, `SEL-SUB-areia-das-dunas`, `SEL-SUB-nuvem-da-tempestade`, `SEL-SUB-pedra-da-serra`, `SEL-SUB-cla-hyuga-uchiha`, `SEL-SUB-redemoinho-esquecido`
- **História (6):** `SEL-HIS-01`, `SEL-HIS-02`, `SEL-HIS-03`, `SEL-HIS-04`, `SEL-HIS-05`, `SEL-HIS-06`
- **Ilhas novas (9):** `SEL-ILH-vila-da-folha-oculta`, `SEL-ILH-porto-da-areia-seca`, `SEL-ILH-ilhas-da-nevoa-fria`, `SEL-ILH-rochedo-da-nuvem-alta`, `SEL-ILH-fortaleza-da-pedra-cinza`, `SEL-ILH-atalaia-do-redemoinho`, `SEL-ILH-vale-das-duas-estatuas`, `SEL-ILH-costa-da-chuva-eterna`, `SEL-ILH-bosque-do-sapo-antigo`
- **Zonas perigosas (3):** `SEL-ZNP-floresta-da-morte`, `SEL-ZNP-caverna-ryuchi`, `SEL-ZNP-cratera-das-bestas`
- **Personagens canônicos novos (18):** `SEL-CAN-sakura-haruno`, `SEL-CAN-tsunade`, `SEL-CAN-minato-namikaze`, `SEL-CAN-hashirama-senju`, `SEL-CAN-tobirama-senju`, `SEL-CAN-madara-uchiha`, `SEL-CAN-obito-uchiha`, `SEL-CAN-pain-nagato`, `SEL-CAN-konan`, `SEL-CAN-deidara`, `SEL-CAN-sasori`, `SEL-CAN-killer-b`, `SEL-CAN-a-quarto-raikage`, `SEL-CAN-mei-terumi`, `SEL-CAN-onoki`, `SEL-CAN-neji-hyuga`, `SEL-CAN-temari`, `SEL-CAN-kabuto-yakushi`
- **Personagens originais (30):** `SEL-ORG-01`, `SEL-ORG-02`, `SEL-ORG-03`, `SEL-ORG-04`, `SEL-ORG-05`, `SEL-ORG-06`, `SEL-ORG-07`, `SEL-ORG-08`, `SEL-ORG-09`, `SEL-ORG-10`, `SEL-ORG-11`, `SEL-ORG-12`, `SEL-ORG-13`, `SEL-ORG-14`, `SEL-ORG-15`, `SEL-ORG-16`, `SEL-ORG-17`, `SEL-ORG-18`, `SEL-ORG-19`, `SEL-ORG-20`, `SEL-ORG-21`, `SEL-ORG-22`, `SEL-ORG-23`, `SEL-ORG-24`, `SEL-ORG-25`, `SEL-ORG-26`, `SEL-ORG-27`, `SEL-ORG-28`, `SEL-ORG-29`, `SEL-ORG-30`
- **Vias / Escolas (6):** `SEL-VIA-fuinjutsu-de-pergaminho`, `SEL-VIA-genjutsu-de-espelho`, `SEL-VIA-kuchiyose-de-mar`, `SEL-VIA-taijutsu-punho-suave`, `SEL-VIA-senjutsu-do-monte`, `SEL-VIA-ninken-e-ferramentas`
- **Estágios (2):** `SEL-EST-mestre-dos-selos`, `SEL-EST-sabio-da-mare`
- **Técnicas (24):** `SEL-TEC-01`, `SEL-TEC-02`, `SEL-TEC-03`, `SEL-TEC-04`, `SEL-TEC-05`, `SEL-TEC-06`, `SEL-TEC-07`, `SEL-TEC-08`, `SEL-TEC-09`, `SEL-TEC-10`, `SEL-TEC-11`, `SEL-TEC-12`, `SEL-TEC-13`, `SEL-TEC-14`, `SEL-TEC-15`, `SEL-TEC-16`, `SEL-TEC-17`, `SEL-TEC-18`, `SEL-TEC-19`, `SEL-TEC-20`, `SEL-TEC-21`, `SEL-TEC-22`, `SEL-TEC-23`, `SEL-TEC-24`
- **Itens (18):** `SEL-ITM-01`, `SEL-ITM-02`, `SEL-ITM-03`, `SEL-ITM-04`, `SEL-ITM-05`, `SEL-ITM-06`, `SEL-ITM-07`, `SEL-ITM-08`, `SEL-ITM-09`, `SEL-ITM-10`, `SEL-ITM-11`, `SEL-ITM-12`, `SEL-ITM-13`, `SEL-ITM-14`, `SEL-ITM-15`, `SEL-ITM-16`, `SEL-ITM-17`, `SEL-ITM-18`
- **Bestiário (12):** `SEL-BST-sapo-mensageiro-gama`, `SEL-BST-cobra-de-escamas-negras`, `SEL-BST-lesma-da-nevoa`, `SEL-BST-cao-farejador-ninja`, `SEL-BST-corvo-da-ilusao`, `SEL-BST-tubarao-de-alento`, `SEL-BST-inseto-kikaichu`, `SEL-BST-falcao-de-tinta`, `SEL-BST-tartaruga-couraca-terra`, `SEL-BST-lobo-da-nevoa-fria`, `SEL-BST-escorpiao-das-dunas`, `SEL-BST-raposa-de-caudas-seladas`
- **Facções (6):** `SEL-FAC-conselho-dos-cinco-portos`, `SEL-FAC-esquadrao-anbu`, `SEL-FAC-nuvem-vermelha`, `SEL-FAC-sete-espadachins-nevoa`, `SEL-FAC-cla-uzumaki-disperso`, `SEL-FAC-oficina-cientifica-ninja`
- **Tripulações (6):** `SEL-TRP-esquadrao-kage-norte`, `SEL-TRP-corsarios-da-nevoa-rubra`, `SEL-TRP-patrulha-da-areia-dourada`, `SEL-TRP-batedores-da-nuvem`, `SEL-TRP-frota-do-redemoinho`, `SEL-TRP-mercenarios-da-chuva`
- **Marcos no jogo (4):** `SEL-MAR-01`, `SEL-MAR-02`, `SEL-MAR-03`, `SEL-MAR-04`
- **Eventos no jogo (8):** `SEL-EV-01`, `SEL-EV-02`, `SEL-EV-03`, `SEL-EV-04`, `SEL-EV-05`, `SEL-EV-06`, `SEL-EV-07`, `SEL-EV-08`
- **Lendas / Arcos (5):** `SEL-LND-01`, `SEL-LND-02`, `SEL-LND-03`, `SEL-LND-04`, `SEL-LND-05`
- **Mistérios (5):** `SEL-MYS-01`, `SEL-MYS-02`, `SEL-MYS-03`, `SEL-MYS-04`, `SEL-MYS-05`
- **Laço Runeterra (1):** `SEL-LAC-runeterra`

## 3. Conventos de Barreiras (Jujutsu) — `conventos-de-barreiras` (`CON`)

- **Obra-fonte:** Jujutsu Kaisen · **Sistema único:** `energia_amaldicoada` · **Laço × Runeterra:** `aliança`
- **Total de IDs planejados nesta expansão:** `170` (+ enriquecimento de `codex.md`, `5` ilhas `atlas-*`, `11` pares em `lacos.md` e fichas visuais `exp-*.json`)

### Já existe no códex
- **Arquivos da cultura:** `codex.md`, `eventos-no-jogo.md`, `eventos.md`, `festas.md`, `marcos-no-jogo.md`, `marcos.md`, `poder-em-cena.md`
- **Personagens:** `22` (12 `CAN-`, 8 pessoas comuns)
- **Ilhas:** `1` `LOC-*` (LOC-006), `5` `atlas-*` (atlas-porto-do-infinito-calado, atlas-escolho-dos-sete-selos, atlas-ilha-do-altar-dos-dedos-selados-cripta-do-rei, atlas-porto-das-tiras-de-papel, atlas-cais-do-boneco-de-pedra)
- **Vias existentes (`energia_amaldicoada`):** `6` (VIA-JJK-PUNHO, VIA-JJK-BARREIRA, VIA-JJK-FERRAMENTA, VIA-JJK-SOMBRAS, VIA-JJK-INATA, VIA-JJK-ENERGIA-ASPERA)
- **Marcos no jogo (`marcos-no-jogo.md`):** `6` · **Eventos/Festas (`eventos-no-jogo.md`):** `8` · **Itens (`itens/culturas/`):** `8`

### IDs planejados
- **Subculturas (7):** `CON-SUB-escola-de-toquio-cais`, `CON-SUB-escola-de-quioto-nevoa`, `CON-SUB-clero-tengen-tumbas`, `CON-SUB-cla-zenin-marcial`, `CON-SUB-cla-gojo-luz`, `CON-SUB-cla-kamo-sangue`, `CON-SUB-mercenarios-do-veu`
- **História (6):** `CON-HIS-01`, `CON-HIS-02`, `CON-HIS-03`, `CON-HIS-04`, `CON-HIS-05`, `CON-HIS-06`
- **Ilhas novas (9):** `CON-ILH-mosteiro-do-veu-branco`, `CON-ILH-capela-das-escadas-de-ferro`, `CON-ILH-porto-de-shibuya-velha`, `CON-ILH-santuario-de-kamo`, `CON-ILH-ilhota-das-tumbas-tengen`, `CON-ILH-colonia-do-abismo-sul`, `CON-ILH-cais-dos-amuletos-rotos`, `CON-ILH-mirante-dos-sinos-mudos`, `CON-ILH-encosta-do-sangue-seco`
- **Zonas perigosas (3):** `CON-ZNP-cratera-de-shibuya`, `CON-ZNP-tumbas-da-estrela-caida`, `CON-ZNP-colonia-dos-jogos-sombrios`
- **Personagens canônicos novos (18):** `CON-CAN-suguru-geto`, `CON-CAN-kenjaku`, `CON-CAN-toge-inumaki`, `CON-CAN-hakari-kinji`, `CON-CAN-choso`, `CON-CAN-mei-mei`, `CON-CAN-nanako-e-mimiko`, `CON-CAN-jogo`, `CON-CAN-hanami`, `CON-CAN-dagon`, `CON-CAN-uraume`, `CON-CAN-kusakabe-atsuya`, `CON-CAN-naoya-zenin`, `CON-CAN-utahime-iori`, `CON-CAN-shoko-ieiri`, `CON-CAN-hiromi-higuruma`, `CON-CAN-hajime-kashimo`, `CON-CAN-tengen`
- **Personagens originais (30):** `CON-ORG-01`, `CON-ORG-02`, `CON-ORG-03`, `CON-ORG-04`, `CON-ORG-05`, `CON-ORG-06`, `CON-ORG-07`, `CON-ORG-08`, `CON-ORG-09`, `CON-ORG-10`, `CON-ORG-11`, `CON-ORG-12`, `CON-ORG-13`, `CON-ORG-14`, `CON-ORG-15`, `CON-ORG-16`, `CON-ORG-17`, `CON-ORG-18`, `CON-ORG-19`, `CON-ORG-20`, `CON-ORG-21`, `CON-ORG-22`, `CON-ORG-23`, `CON-ORG-24`, `CON-ORG-25`, `CON-ORG-26`, `CON-ORG-27`, `CON-ORG-28`, `CON-ORG-29`, `CON-ORG-30`
- **Vias / Escolas (6):** `CON-VIA-cortinas-e-dominios`, `CON-VIA-sangue-manipulado`, `CON-VIA-fala-amaldicoada`, `CON-VIA-shikigami-de-sombra`, `CON-VIA-tecnica-reversa-pura`, `CON-VIA-restricao-celeste`
- **Estágios (2):** `CON-EST-grau-de-barreira`, `CON-EST-caminho-do-voto`
- **Técnicas (24):** `CON-TEC-01`, `CON-TEC-02`, `CON-TEC-03`, `CON-TEC-04`, `CON-TEC-05`, `CON-TEC-06`, `CON-TEC-07`, `CON-TEC-08`, `CON-TEC-09`, `CON-TEC-10`, `CON-TEC-11`, `CON-TEC-12`, `CON-TEC-13`, `CON-TEC-14`, `CON-TEC-15`, `CON-TEC-16`, `CON-TEC-17`, `CON-TEC-18`, `CON-TEC-19`, `CON-TEC-20`, `CON-TEC-21`, `CON-TEC-22`, `CON-TEC-23`, `CON-TEC-24`
- **Itens (18):** `CON-ITM-01`, `CON-ITM-02`, `CON-ITM-03`, `CON-ITM-04`, `CON-ITM-05`, `CON-ITM-06`, `CON-ITM-07`, `CON-ITM-08`, `CON-ITM-09`, `CON-ITM-10`, `CON-ITM-11`, `CON-ITM-12`, `CON-ITM-13`, `CON-ITM-14`, `CON-ITM-15`, `CON-ITM-16`, `CON-ITM-17`, `CON-ITM-18`
- **Bestiário (12):** `CON-BST-mosca-cabeca-amaldicoada`, `CON-BST-lobo-divino-sombra`, `CON-BST-nuvem-sapo-tinta`, `CON-BST-elefante-maximo-sombra`, `CON-BST-maldicao-do-cais-afogado`, `CON-BST-dedo-de-cinza-vivente`, `CON-BST-espirito-do-vulcao`, `CON-BST-espirito-da-mare-funda`, `CON-BST-espirito-da-mata-seca`, `CON-BST-mariposa-da-febre`, `CON-BST-cadaver-costurado`, `CON-BST-dragao-arco-iris-maldito`
- **Facções (6):** `CON-FAC-alto-conselho-de-jujutsu`, `CON-FAC-faccao-de-geto`, `CON-FAC-cla-zenin-maritimo`, `CON-FAC-cla-kamo-sangue`, `CON-FAC-escola-irma-quioto`, `CON-FAC-corretores-de-reliquias`
- **Tripulações (6):** `CON-TRP-barca-do-veu-fechado`, `CON-TRP-galeota-dos-exorcistas`, `CON-TRP-escuna-dos-votos-quebrados`, `CON-TRP-patrulha-da-tumba`, `CON-TRP-frota-da-mariposa`, `CON-TRP-corsarios-do-talisma`
- **Marcos no jogo (4):** `CON-MAR-01`, `CON-MAR-02`, `CON-MAR-03`, `CON-MAR-04`
- **Eventos no jogo (8):** `CON-EV-01`, `CON-EV-02`, `CON-EV-03`, `CON-EV-04`, `CON-EV-05`, `CON-EV-06`, `CON-EV-07`, `CON-EV-08`
- **Lendas / Arcos (5):** `CON-LND-01`, `CON-LND-02`, `CON-LND-03`, `CON-LND-04`, `CON-LND-05`
- **Mistérios (5):** `CON-MYS-01`, `CON-MYS-02`, `CON-MYS-03`, `CON-MYS-04`, `CON-MYS-05`
- **Laço Runeterra (1):** `CON-LAC-runeterra`

## 4. Reinos de Grimórios (Black Clover) — `reinos-de-grimorios` (`GRI`)

- **Obra-fonte:** Black Clover · **Sistema único:** `mana` · **Laço × Runeterra:** `rixa`
- **Total de IDs planejados nesta expansão:** `170` (+ enriquecimento de `codex.md`, `4` ilhas `atlas-*`, `11` pares em `lacos.md` e fichas visuais `exp-*.json`)

### Já existe no códex
- **Arquivos da cultura:** `codex.md`, `eventos-no-jogo.md`, `eventos.md`, `festas.md`, `marcos-no-jogo.md`, `marcos.md`, `poder-em-cena.md`
- **Personagens:** `20` (11 `CAN-`, 8 pessoas comuns)
- **Ilhas:** `1` `LOC-*` (LOC-005), `4` `atlas-*` (atlas-torre-do-trevo-rachado-posto-de-anti-magia, atlas-torre-do-grimorio-de-cinco-folhas-negras, atlas-baia-do-forno-doce, atlas-ilha-das-duas-torres)
- **Vias existentes (`mana`):** `7` (VIA-MAN-FOGO, VIA-MAN-AGUA, VIA-MAN-VENTO, VIA-MAN-TERRA, VIA-MAN-RAIO, VIA-MAN-ATRIBUTO-RARO, VIA-MAN-CINCO-FOLHAS)
- **Marcos no jogo (`marcos-no-jogo.md`):** `6` · **Eventos/Festas (`eventos-no-jogo.md`):** `8` · **Itens (`itens/culturas/`):** `8`

### IDs planejados
- **Subculturas (7):** `GRI-SUB-reino-trevo-torres`, `GRI-SUB-reino-diamante-minas`, `GRI-SUB-reino-copas-aguas`, `GRI-SUB-reino-espadas-neve`, `GRI-SUB-vilas-esquecidas`, `GRI-SUB-povo-elfo-antigo`, `GRI-SUB-pactos-de-sombra`
- **História (6):** `GRI-HIS-01`, `GRI-HIS-02`, `GRI-HIS-03`, `GRI-HIS-04`, `GRI-HIS-05`, `GRI-HIS-06`
- **Ilhas novas (9):** `GRI-ILH-capital-do-trevo-dourado`, `GRI-ILH-vila-de-hage-campo`, `GRI-ILH-fortaleza-do-diamante`, `GRI-ILH-atrio-das-aguas-copas`, `GRI-ILH-cidadela-de-espadas-geladas`, `GRI-ILH-floresta-das-bruxas`, `GRI-ILH-templo-submerso-corrente`, `GRI-ILH-porto-das-flores-mana`, `GRI-ILH-rochedo-dos-touros`
- **Zonas perigosas (3):** `GRI-ZNP-zona-de-mana-grande`, `GRI-ZNP-masmorra-flutuante-diamante`, `GRI-ZNP-abismo-do-submundo-espadas`
- **Personagens canônicos novos (18):** `GRI-CAN-fuegoleon-vermillion`, `GRI-CAN-nozel-silva`, `GRI-CAN-mimosa-vermillion`, `GRI-CAN-charlotte-roselei`, `GRI-CAN-william-vengeance`, `GRI-CAN-jack-o-estripador`, `GRI-CAN-dorothy-unsworth`, `GRI-CAN-rill-boismortier`, `GRI-CAN-gordon-agrippa`, `GRI-CAN-gauche-adlai`, `GRI-CAN-grey`, `GRI-CAN-henry-legolant`, `GRI-CAN-zora-ideale`, `GRI-CAN-nacht-faust`, `GRI-CAN-loropechika`, `GRI-CAN-zenon-zogratis`, `GRI-CAN-dante-zogratis`, `GRI-CAN-vanica-zogratis`
- **Personagens originais (30):** `GRI-ORG-01`, `GRI-ORG-02`, `GRI-ORG-03`, `GRI-ORG-04`, `GRI-ORG-05`, `GRI-ORG-06`, `GRI-ORG-07`, `GRI-ORG-08`, `GRI-ORG-09`, `GRI-ORG-10`, `GRI-ORG-11`, `GRI-ORG-12`, `GRI-ORG-13`, `GRI-ORG-14`, `GRI-ORG-15`, `GRI-ORG-16`, `GRI-ORG-17`, `GRI-ORG-18`, `GRI-ORG-19`, `GRI-ORG-20`, `GRI-ORG-21`, `GRI-ORG-22`, `GRI-ORG-23`, `GRI-ORG-24`, `GRI-ORG-25`, `GRI-ORG-26`, `GRI-ORG-27`, `GRI-ORG-28`, `GRI-ORG-29`, `GRI-ORG-30`
- **Vias / Escolas (6):** `GRI-VIA-magia-de-criacao`, `GRI-VIA-armadilhas-runicas-copas`, `GRI-VIA-esgrima-anti-magia`, `GRI-VIA-magia-de-espaco`, `GRI-VIA-magia-de-cura-vegetal`, `GRI-VIA-uniao-de-espirito`
- **Estágios (2):** `GRI-EST-ordem-do-grimorio`, `GRI-EST-trevo-de-cinco-folhas`
- **Técnicas (24):** `GRI-TEC-01`, `GRI-TEC-02`, `GRI-TEC-03`, `GRI-TEC-04`, `GRI-TEC-05`, `GRI-TEC-06`, `GRI-TEC-07`, `GRI-TEC-08`, `GRI-TEC-09`, `GRI-TEC-10`, `GRI-TEC-11`, `GRI-TEC-12`, `GRI-TEC-13`, `GRI-TEC-14`, `GRI-TEC-15`, `GRI-TEC-16`, `GRI-TEC-17`, `GRI-TEC-18`, `GRI-TEC-19`, `GRI-TEC-20`, `GRI-TEC-21`, `GRI-TEC-22`, `GRI-TEC-23`, `GRI-TEC-24`
- **Itens (18):** `GRI-ITM-01`, `GRI-ITM-02`, `GRI-ITM-03`, `GRI-ITM-04`, `GRI-ITM-05`, `GRI-ITM-06`, `GRI-ITM-07`, `GRI-ITM-08`, `GRI-ITM-09`, `GRI-ITM-10`, `GRI-ITM-11`, `GRI-ITM-12`, `GRI-ITM-13`, `GRI-ITM-14`, `GRI-ITM-15`, `GRI-ITM-16`, `GRI-ITM-17`, `GRI-ITM-18`
- **Bestiário (12):** `GRI-BST-salamandra-de-fogo`, `GRI-BST-ondina-das-aguas`, `GRI-BST-silfide-do-vento`, `GRI-BST-gnomo-da-terra`, `GRI-BST-javali-de-mana-alta`, `GRI-BST-corvo-da-torre`, `GRI-BST-lobo-da-floresta-escura`, `GRI-BST-serpente-de-cristal-mana`, `GRI-BST-aguia-do-trevo`, `GRI-BST-urso-de-neve-espadas`, `GRI-BST-gargula-de-torre`, `GRI-BST-cao-sombrio-duplo`
- **Facções (6):** `GRI-FAC-esquadrao-touros-negros`, `GRI-FAC-esquadrao-alvorecer-dourado`, `GRI-FAC-leoes-carmesins`, `GRI-FAC-aguias-de-prata`, `GRI-FAC-triade-de-espadas`, `GRI-FAC-olho-do-sol-nascente`
- **Tripulações (6):** `GRI-TRP-navio-touro-negro`, `GRI-TRP-esquadra-alvorecer`, `GRI-TRP-galera-das-bruxas`, `GRI-TRP-frota-real-do-trevo`, `GRI-TRP-corsarios-do-diamante`, `GRI-TRP-patrulha-de-copas`
- **Marcos no jogo (4):** `GRI-MAR-01`, `GRI-MAR-02`, `GRI-MAR-03`, `GRI-MAR-04`
- **Eventos no jogo (8):** `GRI-EV-01`, `GRI-EV-02`, `GRI-EV-03`, `GRI-EV-04`, `GRI-EV-05`, `GRI-EV-06`, `GRI-EV-07`, `GRI-EV-08`
- **Lendas / Arcos (5):** `GRI-LND-01`, `GRI-LND-02`, `GRI-LND-03`, `GRI-LND-04`, `GRI-LND-05`
- **Mistérios (5):** `GRI-MYS-01`, `GRI-MYS-02`, `GRI-MYS-03`, `GRI-MYS-04`, `GRI-MYS-05`
- **Laço Runeterra (1):** `GRI-LAC-runeterra`

## 5. Dojôs da Lâmina Espiritual (Bleach) — `dojos-lamina-espiritual` (`DOJ`)

- **Obra-fonte:** Bleach · **Sistema único:** `pressão espiritual` · **Laço × Runeterra:** `respeito`
- **Total de IDs planejados nesta expansão:** `170` (+ enriquecimento de `codex.md`, `8` ilhas `atlas-*`, `11` pares em `lacos.md` e fichas visuais `exp-*.json`)

### Já existe no códex
- **Arquivos da cultura:** `codex.md`, `eventos-no-jogo.md`, `eventos.md`, `festas.md`, `marcos-no-jogo.md`, `marcos.md`, `poder-em-cena.md`
- **Personagens:** `22` (12 `CAN-`, 8 pessoas comuns)
- **Ilhas:** `0` `LOC-*` (nenhuma), `8` `atlas-*` (atlas-ilha-das-lanternas-molhadas, atlas-mosteiro-da-geada-de-verao, atlas-ilha-da-forja-silenciosa, atlas-cais-dos-afogados-brancos, atlas-fortaleza-das-mil-petalas-e-da-arena-de-ferro, atlas-rocha-do-sino-de-cinza, atlas-prisao-da-cadeira-negra-muken-das-profundezas, atlas-atol-dos-afogados-sem-nome-mar-morto-inferior)
- **Vias existentes (`pressão espiritual`):** `5` (VIA-REI-CORPO-A-CORPO, VIA-REI-KIDO, VIA-REI-ELEMENTAL, VIA-REI-ARQUEIRO, VIA-REI-RESERVA)
- **Marcos no jogo (`marcos-no-jogo.md`):** `6` · **Eventos/Festas (`eventos-no-jogo.md`):** `8` · **Itens (`itens/culturas/`):** `8`

### IDs planejados
- **Subculturas (7):** `DOJ-SUB-treze-divisoes-costa`, `DOJ-SUB-distrito-pobre-rukongai`, `DOJ-SUB-escola-quincy-arco`, `DOJ-SUB-areias-brancas-hueco`, `DOJ-SUB-fullbringers-porto`, `DOJ-SUB-casa-kuchiki-shihouin`, `DOJ-SUB-divisao-zero-alta`
- **História (6):** `DOJ-HIS-01`, `DOJ-HIS-02`, `DOJ-HIS-03`, `DOJ-HIS-04`, `DOJ-HIS-05`, `DOJ-HIS-06`
- **Ilhas novas (9):** `DOJ-ILH-seireitei-ilha-muralha`, `DOJ-ILH-distrito-rukongai-leste`, `DOJ-ILH-dunas-brancas-hueco`, `DOJ-ILH-santuario-wahrwelt`, `DOJ-ILH-ilha-das-chamas-yamamoto`, `DOJ-ILH-baia-da-quarta-enfermaria`, `DOJ-ILH-cemiterio-de-sokkyoku`, `DOJ-ILH-porto-de-karakura-velha`, `DOJ-ILH-templo-da-lagoa-de-sangue`
- **Zonas perigosas (3):** `DOJ-ZNP-las-noches-dunas`, `DOJ-ZNP-garganta-entre-mares`, `DOJ-ZNP-portoes-do-inferno-almas`
- **Personagens canônicos novos (18):** `DOJ-CAN-genryusai-yamamoto`, `DOJ-CAN-shunsui-kyoraku`, `DOJ-CAN-jushiro-ukitake`, `DOJ-CAN-retsu-unohana`, `DOJ-CAN-mayuri-kurotsuchi`, `DOJ-CAN-shinji-hirako`, `DOJ-CAN-soifon`, `DOJ-CAN-rangiku-matsumoto`, `DOJ-CAN-gin-ichimaru`, `DOJ-CAN-kaname-tosen`, `DOJ-CAN-ulquiorra-cifer`, `DOJ-CAN-grimmjow-jaegerjaquez`, `DOJ-CAN-starrk-coyote`, `DOJ-CAN-neliel-tu-odelschwanck`, `DOJ-CAN-yhwach`, `DOJ-CAN-yasutora-sado`, `DOJ-CAN-shuhei-hisagi`, `DOJ-CAN-isane-kotetsu`
- **Personagens originais (30):** `DOJ-ORG-01`, `DOJ-ORG-02`, `DOJ-ORG-03`, `DOJ-ORG-04`, `DOJ-ORG-05`, `DOJ-ORG-06`, `DOJ-ORG-07`, `DOJ-ORG-08`, `DOJ-ORG-09`, `DOJ-ORG-10`, `DOJ-ORG-11`, `DOJ-ORG-12`, `DOJ-ORG-13`, `DOJ-ORG-14`, `DOJ-ORG-15`, `DOJ-ORG-16`, `DOJ-ORG-17`, `DOJ-ORG-18`, `DOJ-ORG-19`, `DOJ-ORG-20`, `DOJ-ORG-21`, `DOJ-ORG-22`, `DOJ-ORG-23`, `DOJ-ORG-24`, `DOJ-ORG-25`, `DOJ-ORG-26`, `DOJ-ORG-27`, `DOJ-ORG-28`, `DOJ-ORG-29`, `DOJ-ORG-30`
- **Vias / Escolas (6):** `DOJ-VIA-zanjutsu-de-corte`, `DOJ-VIA-kido-hado-bakudo`, `DOJ-VIA-hoho-passo-veloz`, `DOJ-VIA-arcos-de-luz-quincy`, `DOJ-VIA-resurreccion-de-mascara`, `DOJ-VIA-fullbring-de-objeto`
- **Estágios (2):** `DOJ-EST-capitao-de-divisao`, `DOJ-EST-lamina-desperta`
- **Técnicas (24):** `DOJ-TEC-01`, `DOJ-TEC-02`, `DOJ-TEC-03`, `DOJ-TEC-04`, `DOJ-TEC-05`, `DOJ-TEC-06`, `DOJ-TEC-07`, `DOJ-TEC-08`, `DOJ-TEC-09`, `DOJ-TEC-10`, `DOJ-TEC-11`, `DOJ-TEC-12`, `DOJ-TEC-13`, `DOJ-TEC-14`, `DOJ-TEC-15`, `DOJ-TEC-16`, `DOJ-TEC-17`, `DOJ-TEC-18`, `DOJ-TEC-19`, `DOJ-TEC-20`, `DOJ-TEC-21`, `DOJ-TEC-22`, `DOJ-TEC-23`, `DOJ-TEC-24`
- **Itens (18):** `DOJ-ITM-01`, `DOJ-ITM-02`, `DOJ-ITM-03`, `DOJ-ITM-04`, `DOJ-ITM-05`, `DOJ-ITM-06`, `DOJ-ITM-07`, `DOJ-ITM-08`, `DOJ-ITM-09`, `DOJ-ITM-10`, `DOJ-ITM-11`, `DOJ-ITM-12`, `DOJ-ITM-13`, `DOJ-ITM-14`, `DOJ-ITM-15`, `DOJ-ITM-16`, `DOJ-ITM-17`, `DOJ-ITM-18`
- **Bestiário (12):** `DOJ-BST-hollow-pescador-cais`, `DOJ-BST-menos-grande-neblina`, `DOJ-BST-adjuchas-pantera`, `DOJ-BST-vasto-lorde-espirito`, `DOJ-BST-borboleta-infernal`, `DOJ-BST-cao-espiritual-dojo`, `DOJ-BST-serpente-de-osso-branco`, `DOJ-BST-aguia-de-pressão espiritual`, `DOJ-BST-peixe-fantasma-rukongai`, `DOJ-BST-escorpiao-das-dunas-brancas`, `DOJ-BST-tigre-de-tinta-espiritual`, `DOJ-BST-arraia-da-garganta`
- **Facções (6):** `DOJ-FAC-gotei-treze-maritimo`, `DOJ-FAC-ordem-quincy-cruz`, `DOJ-FAC-espadas-das-dunas`, `DOJ-FAC-visoreds-exilados`, `DOJ-FAC-xcution-fullbringers`, `DOJ-FAC-divisao-real-alta`
- **Tripulações (6):** `DOJ-TRP-barca-da-decima-primeira`, `DOJ-TRP-navio-da-quarta-cura`, `DOJ-TRP-frota-cruz-branca`, `DOJ-TRP-corsarios-da-mascara`, `DOJ-TRP-guarda-das-borboletas`, `DOJ-TRP-patrulha-de-karakura`
- **Marcos no jogo (4):** `DOJ-MAR-01`, `DOJ-MAR-02`, `DOJ-MAR-03`, `DOJ-MAR-04`
- **Eventos no jogo (8):** `DOJ-EV-01`, `DOJ-EV-02`, `DOJ-EV-03`, `DOJ-EV-04`, `DOJ-EV-05`, `DOJ-EV-06`, `DOJ-EV-07`, `DOJ-EV-08`
- **Lendas / Arcos (5):** `DOJ-LND-01`, `DOJ-LND-02`, `DOJ-LND-03`, `DOJ-LND-04`, `DOJ-LND-05`
- **Mistérios (5):** `DOJ-MYS-01`, `DOJ-MYS-02`, `DOJ-MYS-03`, `DOJ-MYS-04`, `DOJ-MYS-05`
- **Laço Runeterra (1):** `DOJ-LAC-runeterra`

## 6. Guildas de Caçadores (Hunter x Hunter) — `guildas-de-cacadores` (`CAC`)

- **Obra-fonte:** Hunter x Hunter · **Sistema único:** `nen` · **Laço × Runeterra:** `comércio`
- **Total de IDs planejados nesta expansão:** `170` (+ enriquecimento de `codex.md`, `5` ilhas `atlas-*`, `11` pares em `lacos.md` e fichas visuais `exp-*.json`)

### Já existe no códex
- **Arquivos da cultura:** `codex.md`, `eventos-no-jogo.md`, `eventos.md`, `festas.md`, `marcos-no-jogo.md`, `marcos.md`, `poder-em-cena.md`
- **Personagens:** `22` (12 `CAN-`, 8 pessoas comuns)
- **Ilhas:** `1` `LOC-*` (LOC-010), `5` `atlas-*` (atlas-ilha-da-balanca-torta, atlas-torre-do-truque-e-das-correntes, atlas-montanha-murada-dos-cinco-portoes, atlas-ilha-da-arena-branca, atlas-porto-da-cruz-de-sal)
- **Vias existentes (`nen`):** `6` (VIA-NEN-REFORCO, VIA-NEN-TRANSMUTACAO, VIA-NEN-EMISSAO, VIA-NEN-CONJURACAO, VIA-NEN-MANIPULACAO, VIA-NEN-ESPECIALIZACAO)
- **Marcos no jogo (`marcos-no-jogo.md`):** `6` · **Eventos/Festas (`eventos-no-jogo.md`):** `8` · **Itens (`itens/culturas/`):** `8`

### IDs planejados
- **Subculturas (7):** `CAC-SUB-associacao-de-cacadores`, `CAC-SUB-familia-zoldyck-monte`, `CAC-SUB-trupe-meteoro-beco`, `CAC-SUB-torre-celestial-lutadores`, `CAC-SUB-ilha-da-baleia-pesca`, `CAC-SUB-kakin-princes-navio`, `CAC-SUB-continente-sombrio-borda`
- **História (6):** `CAC-HIS-01`, `CAC-HIS-02`, `CAC-HIS-03`, `CAC-HIS-04`, `CAC-HIS-05`, `CAC-HIS-06`
- **Ilhas novas (9):** `CAC-ILH-ilha-da-baleia-porto`, `CAC-ILH-monte-kukuroo-portoes`, `CAC-ILH-torre-celestial-arena`, `CAC-ILH-yorknew-leilao-velho`, `CAC-ILH-cidade-meteoro-sucata`, `CAC-ILH-ilha-da-ganancia-anel`, `CAC-ILH-porto-de-kakin`, `CAC-ILH-arquipelago-ngl-verde`, `CAC-ILH-sede-da-associacao`
- **Zonas perigosas (3):** `CAC-ZNP-litoral-do-continente-proibido`, `CAC-ZNP-palacio-das-formigas`, `CAC-ZNP-ninho-da-calamidade-bruma`
- **Personagens canônicos novos (18):** `CAC-CAN-illumi-zoldyck`, `CAC-CAN-zeno-zoldyck`, `CAC-CAN-kalluto-zoldyck`, `CAC-CAN-machi-komacine`, `CAC-CAN-nobunaga-hazama`, `CAC-CAN-phinks-magcub`, `CAC-CAN-uvogin`, `CAC-CAN-shalnark`, `CAC-CAN-pakunoda`, `CAC-CAN-knuckle-bine`, `CAC-CAN-shoot-mcmahon`, `CAC-CAN-morel-mackernasey`, `CAC-CAN-knov`, `CAC-CAN-kite`, `CAC-CAN-meruem`, `CAC-CAN-neferpitou`, `CAC-CAN-shaiapouf`, `CAC-CAN-razor`
- **Personagens originais (30):** `CAC-ORG-01`, `CAC-ORG-02`, `CAC-ORG-03`, `CAC-ORG-04`, `CAC-ORG-05`, `CAC-ORG-06`, `CAC-ORG-07`, `CAC-ORG-08`, `CAC-ORG-09`, `CAC-ORG-10`, `CAC-ORG-11`, `CAC-ORG-12`, `CAC-ORG-13`, `CAC-ORG-14`, `CAC-ORG-15`, `CAC-ORG-16`, `CAC-ORG-17`, `CAC-ORG-18`, `CAC-ORG-19`, `CAC-ORG-20`, `CAC-ORG-21`, `CAC-ORG-22`, `CAC-ORG-23`, `CAC-ORG-24`, `CAC-ORG-25`, `CAC-ORG-26`, `CAC-ORG-27`, `CAC-ORG-28`, `CAC-ORG-29`, `CAC-ORG-30`
- **Vias / Escolas (6):** `CAC-VIA-reforco-e-punho-puro`, `CAC-VIA-transmutacao-de-fio`, `CAC-VIA-emissao-de-distancia`, `CAC-VIA-conjuracao-de-regras`, `CAC-VIA-manipulacao-de-agulhas`, `CAC-VIA-especializacao-de-contrato`
- **Estágios (2):** `CAC-EST-licenca-de-estrela`, `CAC-EST-voto-extremo-nen`
- **Técnicas (24):** `CAC-TEC-01`, `CAC-TEC-02`, `CAC-TEC-03`, `CAC-TEC-04`, `CAC-TEC-05`, `CAC-TEC-06`, `CAC-TEC-07`, `CAC-TEC-08`, `CAC-TEC-09`, `CAC-TEC-10`, `CAC-TEC-11`, `CAC-TEC-12`, `CAC-TEC-13`, `CAC-TEC-14`, `CAC-TEC-15`, `CAC-TEC-16`, `CAC-TEC-17`, `CAC-TEC-18`, `CAC-TEC-19`, `CAC-TEC-20`, `CAC-TEC-21`, `CAC-TEC-22`, `CAC-TEC-23`, `CAC-TEC-24`
- **Itens (18):** `CAC-ITM-01`, `CAC-ITM-02`, `CAC-ITM-03`, `CAC-ITM-04`, `CAC-ITM-05`, `CAC-ITM-06`, `CAC-ITM-07`, `CAC-ITM-08`, `CAC-ITM-09`, `CAC-ITM-10`, `CAC-ITM-11`, `CAC-ITM-12`, `CAC-ITM-13`, `CAC-ITM-14`, `CAC-ITM-15`, `CAC-ITM-16`, `CAC-ITM-17`, `CAC-ITM-18`
- **Bestiário (12):** `CAC-BST-urso-raposa-baleia`, `CAC-BST-sapo-da-ilha-pantano`, `CAC-BST-kiriko-metamorfose`, `CAC-BST-formiga-soldado-mar`, `CAC-BST-formiga-alquimista`, `CAC-BST-dragao-de-lago-verde`, `CAC-BST-pantera-de-nen`, `CAC-BST-passaro-de-ferro-kakin`, `CAC-BST-serpente-de-nevoa-ngl`, `CAC-BST-macaco-de-leilao`, `CAC-BST-cao-guarda-kukuroo`, `CAC-BST-enguia-espinho-abismo`
- **Facções (6):** `CAC-FAC-associacao-dos-cacadores`, `CAC-FAC-zodiacos-do-conselho`, `CAC-FAC-trupe-fantasma`, `CAC-FAC-casa-zoldyck`, `CAC-FAC-exercito-kakin`, `CAC-FAC-mafia-de-yorknew`
- **Tripulações (6):** `CAC-TRP-baleia-negra-kakin`, `CAC-TRP-escuna-dos-zodiacos`, `CAC-TRP-barco-da-trupe`, `CAC-TRP-frota-do-leilao`, `CAC-TRP-patrulha-ngl`, `CAC-TRP-chalupa-dos-examinadores`
- **Marcos no jogo (4):** `CAC-MAR-01`, `CAC-MAR-02`, `CAC-MAR-03`, `CAC-MAR-04`
- **Eventos no jogo (8):** `CAC-EV-01`, `CAC-EV-02`, `CAC-EV-03`, `CAC-EV-04`, `CAC-EV-05`, `CAC-EV-06`, `CAC-EV-07`, `CAC-EV-08`
- **Lendas / Arcos (5):** `CAC-LND-01`, `CAC-LND-02`, `CAC-LND-03`, `CAC-LND-04`, `CAC-LND-05`
- **Mistérios (5):** `CAC-MYS-01`, `CAC-MYS-02`, `CAC-MYS-03`, `CAC-MYS-04`, `CAC-MYS-05`
- **Laço Runeterra (1):** `CAC-LAC-runeterra`

## 7. Serras da Respiração (Demon Slayer) — `serras-da-respiracao` (`SER`)

- **Obra-fonte:** Demon Slayer · **Sistema único:** `respiracao` · **Laço × Runeterra:** `aliança`
- **Total de IDs planejados nesta expansão:** `170` (+ enriquecimento de `codex.md`, `7` ilhas `atlas-*`, `11` pares em `lacos.md` e fichas visuais `exp-*.json`)

### Já existe no códex
- **Arquivos da cultura:** `codex.md`, `eventos-no-jogo.md`, `eventos.md`, `festas.md`, `marcos-no-jogo.md`, `marcos.md`, `poder-em-cena.md`
- **Personagens:** `24` (15 `CAN-`, 8 pessoas comuns)
- **Ilhas:** `1` `LOC-*` (LOC-004), `7` `atlas-*` (atlas-encosta-da-chama-e-do-veneno, atlas-templo-da-noite-sem-sol, atlas-ilhota-da-fornalha-solar-bastiao-das-glicinias-negras, atlas-ilha-da-fornalha-do-fogo-frio, atlas-vila-dos-ferreiros-do-sol, atlas-serra-da-nevoa-de-glicinia, atlas-encosta-do-pessego-seco)
- **Vias existentes (`respiracao`):** `7` (VIA-RES-AGUA, VIA-RES-TROVAO, VIA-RES-CHAMA, VIA-RES-VENTO, VIA-RES-PEDRA, VIA-RES-DERIVADO, VIA-RES-SOL)
- **Marcos no jogo (`marcos-no-jogo.md`):** `6` · **Eventos/Festas (`eventos-no-jogo.md`):** `8` · **Itens (`itens/culturas/`):** `8`

### IDs planejados
- **Subculturas (7):** `SER-SUB-esquadrao-ubuyashiki`, `SER-SUB-vila-dos-ferreiros-nicho`, `SER-SUB-monte-fujikasane-glicinia`, `SER-SUB-distrito-das-lanternas`, `SER-SUB-montanha-sagiri-neblina`, `SER-SUB-cla-kamado-carvao`, `SER-SUB-luas-demoniacas`
- **História (6):** `SER-HIS-01`, `SER-HIS-02`, `SER-HIS-03`, `SER-HIS-04`, `SER-HIS-05`, `SER-HIS-06`
- **Ilhas novas (9):** `SER-ILH-monte-fujikasane-florido`, `SER-ILH-vila-oculta-dos-ferreiros`, `SER-ILH-monte-natagumo-teia`, `SER-ILH-distrito-das-lanternas-sul`, `SER-ILH-mansao-borboleta-ervas`, `SER-ILH-estacao-do-trem-de-ferro`, `SER-ILH-serra-do-carvao-preto`, `SER-ILH-vale-da-neve-alta`, `SER-ILH-capela-da-lua-seca`
- **Zonas perigosas (3):** `SER-ZNP-castelo-infinito-dobras`, `SER-ZNP-pantano-das-luas-altas`, `SER-ZNP-caverna-da-glicinia-negra`
- **Personagens canônicos novos (18):** `SER-CAN-mitsuri-kanroji`, `SER-CAN-obanai-iguro`, `SER-CAN-sanemi-shinazugawa`, `SER-CAN-kagaya-ubuyashiki`, `SER-CAN-tamayo`, `SER-CAN-yushiro`, `SER-CAN-genya-shinazugawa`, `SER-CAN-sabito`, `SER-CAN-makomo`, `SER-CAN-yoriichi-tsugikuni`, `SER-CAN-kokushibo`, `SER-CAN-doma`, `SER-CAN-hantengu`, `SER-CAN-gyokko`, `SER-CAN-gyutaro`, `SER-CAN-daki`, `SER-CAN-enmu`, `SER-CAN-rui`
- **Personagens originais (30):** `SER-ORG-01`, `SER-ORG-02`, `SER-ORG-03`, `SER-ORG-04`, `SER-ORG-05`, `SER-ORG-06`, `SER-ORG-07`, `SER-ORG-08`, `SER-ORG-09`, `SER-ORG-10`, `SER-ORG-11`, `SER-ORG-12`, `SER-ORG-13`, `SER-ORG-14`, `SER-ORG-15`, `SER-ORG-16`, `SER-ORG-17`, `SER-ORG-18`, `SER-ORG-19`, `SER-ORG-20`, `SER-ORG-21`, `SER-ORG-22`, `SER-ORG-23`, `SER-ORG-24`, `SER-ORG-25`, `SER-ORG-26`, `SER-ORG-27`, `SER-ORG-28`, `SER-ORG-29`, `SER-ORG-30`
- **Vias / Escolas (6):** `SER-VIA-respiracao-da-agua`, `SER-VIA-respiracao-do-trovao`, `SER-VIA-respiracao-da-chama`, `SER-VIA-respiracao-da-nevoa`, `SER-VIA-respiracao-do-inseto`, `SER-VIA-respiracao-da-pedra`
- **Estágios (2):** `SER-EST-forja-do-sol`, `SER-EST-marca-do-pilar`
- **Técnicas (24):** `SER-TEC-01`, `SER-TEC-02`, `SER-TEC-03`, `SER-TEC-04`, `SER-TEC-05`, `SER-TEC-06`, `SER-TEC-07`, `SER-TEC-08`, `SER-TEC-09`, `SER-TEC-10`, `SER-TEC-11`, `SER-TEC-12`, `SER-TEC-13`, `SER-TEC-14`, `SER-TEC-15`, `SER-TEC-16`, `SER-TEC-17`, `SER-TEC-18`, `SER-TEC-19`, `SER-TEC-20`, `SER-TEC-21`, `SER-TEC-22`, `SER-TEC-23`, `SER-TEC-24`
- **Itens (18):** `SER-ITM-01`, `SER-ITM-02`, `SER-ITM-03`, `SER-ITM-04`, `SER-ITM-05`, `SER-ITM-06`, `SER-ITM-07`, `SER-ITM-08`, `SER-ITM-09`, `SER-ITM-10`, `SER-ITM-11`, `SER-ITM-12`, `SER-ITM-13`, `SER-ITM-14`, `SER-ITM-15`, `SER-ITM-16`, `SER-ITM-17`, `SER-ITM-18`
- **Bestiário (12):** `SER-BST-corvo-kasugai`, `SER-BST-pardal-mensageiro`, `SER-BST-aranha-demoniaca`, `SER-BST-peixe-de-jarro-gyokko`, `SER-BST-oni-do-pantano`, `SER-BST-oni-do-tambor`, `SER-BST-cao-da-serra`, `SER-BST-urso-negro-carvao`, `SER-BST-serpente-branca-kaburamaru`, `SER-BST-javali-da-encosta`, `SER-BST-borboleta-do-veneno`, `SER-BST-touro-de-pedra-vulcao`
- **Facções (6):** `SER-FAC-corporacao-ubuyashiki`, `SER-FAC-guilda-dos-ferreiros-sol`, `SER-FAC-ordem-das-luas-altas`, `SER-FAC-medicos-da-glicinia`, `SER-FAC-vigias-da-flor-azul`, `SER-FAC-guilda-do-carvao`
- **Tripulações (6):** `SER-TRP-barca-dos-carvoeiros`, `SER-TRP-galeota-das-lanternas`, `SER-TRP-patrulha-fujikasane`, `SER-TRP-frota-dos-ferreiros`, `SER-TRP-navio-da-lua-crescente`, `SER-TRP-escuna-borboleta`
- **Marcos no jogo (4):** `SER-MAR-01`, `SER-MAR-02`, `SER-MAR-03`, `SER-MAR-04`
- **Eventos no jogo (8):** `SER-EV-01`, `SER-EV-02`, `SER-EV-03`, `SER-EV-04`, `SER-EV-05`, `SER-EV-06`, `SER-EV-07`, `SER-EV-08`
- **Lendas / Arcos (5):** `SER-LND-01`, `SER-LND-02`, `SER-LND-03`, `SER-LND-04`, `SER-LND-05`
- **Mistérios (5):** `SER-MYS-01`, `SER-MYS-02`, `SER-MYS-03`, `SER-MYS-04`, `SER-MYS-05`
- **Laço Runeterra (1):** `SER-LAC-runeterra`

## 8. Ilhas-Templo de Ki (Dragon Ball) — `ilhas-templo-ki` (`TKI`)

- **Obra-fonte:** Dragon Ball · **Sistema único:** `ki` · **Laço × Runeterra:** `respeito`
- **Total de IDs planejados nesta expansão:** `170` (+ enriquecimento de `codex.md`, `6` ilhas `atlas-*`, `11` pares em `lacos.md` e fichas visuais `exp-*.json`)

### Já existe no códex
- **Arquivos da cultura:** `codex.md`, `eventos-no-jogo.md`, `eventos.md`, `festas.md`, `marcos-no-jogo.md`, `marcos.md`, `poder-em-cena.md`
- **Personagens:** `21` (11 `CAN-`, 8 pessoas comuns)
- **Ilhas:** `1` `LOC-*` (LOC-009), `6` `atlas-*` (atlas-ilhota-do-casco-de-tartaruga, atlas-porto-do-sino-dourado, atlas-cratera-do-punho-do-ceu, atlas-torre-do-vazio-e-do-templo-celeste, atlas-mirante-das-pedras-flutuantes, atlas-nuvem-tempestade-do-trovao-calado)
- **Vias existentes (`ki`):** `4` (VIA-KIX-CASCO, VIA-KIX-GARCA, VIA-KIX-EREMITA, VIA-KIX-GUERREIRO)
- **Marcos no jogo (`marcos-no-jogo.md`):** `6` · **Eventos/Festas (`eventos-no-jogo.md`):** `8` · **Itens (`itens/culturas/`):** `8`

### IDs planejados
- **Subculturas (7):** `TKI-SUB-escola-da-tartaruga`, `TKI-SUB-escola-da-garca`, `TKI-SUB-templo-do-gato-torre`, `TKI-SUB-vila-dos-nameks-agua`, `TKI-SUB-imperio-de-torneios`, `TKI-SUB-cla-dos-guerreiros-leste`, `TKI-SUB-patrulha-dos-ceus`
- **História (6):** `TKI-HIS-01`, `TKI-HIS-02`, `TKI-HIS-03`, `TKI-HIS-04`, `TKI-HIS-05`, `TKI-HIS-06`
- **Ilhas novas (9):** `TKI-ILH-ilha-kame-coqueiro`, `TKI-ILH-arena-do-torneio-mundial`, `TKI-ILH-capital-do-oeste-capsula`, `TKI-ILH-montanha-paozu-floresta`, `TKI-ILH-torre-korin-base`, `TKI-ILH-vila-jingle-neve`, `TKI-ILH-arquipelago-namek-verde`, `TKI-ILH-pico-dos-guerreiros-sul`, `TKI-ILH-ilha-dos-androides-ferro`
- **Zonas perigosas (3):** `TKI-ZNP-sala-do-tempo-branco`, `TKI-ZNP-vale-dos-imperadores-ki`, `TKI-ZNP-atol-da-celula-arena`
- **Personagens canônicos novos (18):** `TKI-CAN-trunks-do-norte`, `TKI-CAN-chichi`, `TKI-CAN-pual-e-oolong`, `TKI-CAN-yajirobe`, `TKI-CAN-korin`, `TKI-CAN-dende`, `TKI-CAN-kami-sama`, `TKI-CAN-androide-18`, `TKI-CAN-androide-17`, `TKI-CAN-androide-16`, `TKI-CAN-freeza-imperador`, `TKI-CAN-cell`, `TKI-CAN-majin-buu`, `TKI-CAN-nappa`, `TKI-CAN-raditz`, `TKI-CAN-bardock`, `TKI-CAN-goten`, `TKI-CAN-broly`
- **Personagens originais (30):** `TKI-ORG-01`, `TKI-ORG-02`, `TKI-ORG-03`, `TKI-ORG-04`, `TKI-ORG-05`, `TKI-ORG-06`, `TKI-ORG-07`, `TKI-ORG-08`, `TKI-ORG-09`, `TKI-ORG-10`, `TKI-ORG-11`, `TKI-ORG-12`, `TKI-ORG-13`, `TKI-ORG-14`, `TKI-ORG-15`, `TKI-ORG-16`, `TKI-ORG-17`, `TKI-ORG-18`, `TKI-ORG-19`, `TKI-ORG-20`, `TKI-ORG-21`, `TKI-ORG-22`, `TKI-ORG-23`, `TKI-ORG-24`, `TKI-ORG-25`, `TKI-ORG-26`, `TKI-ORG-27`, `TKI-ORG-28`, `TKI-ORG-29`, `TKI-ORG-30`
- **Vias / Escolas (6):** `TKI-VIA-escola-kame-ondas`, `TKI-VIA-escola-garca-ar`, `TKI-VIA-estilo-namek-regenerar`, `TKI-VIA-controle-de-ki-oculto`, `TKI-VIA-artes-do-bastao`, `TKI-VIA-combate-por-gravidade`
- **Estágios (2):** `TKI-EST-romper-do-limite`, `TKI-EST-despertar-da-aura`
- **Técnicas (24):** `TKI-TEC-01`, `TKI-TEC-02`, `TKI-TEC-03`, `TKI-TEC-04`, `TKI-TEC-05`, `TKI-TEC-06`, `TKI-TEC-07`, `TKI-TEC-08`, `TKI-TEC-09`, `TKI-TEC-10`, `TKI-TEC-11`, `TKI-TEC-12`, `TKI-TEC-13`, `TKI-TEC-14`, `TKI-TEC-15`, `TKI-TEC-16`, `TKI-TEC-17`, `TKI-TEC-18`, `TKI-TEC-19`, `TKI-TEC-20`, `TKI-TEC-21`, `TKI-TEC-22`, `TKI-TEC-23`, `TKI-TEC-24`
- **Itens (18):** `TKI-ITM-01`, `TKI-ITM-02`, `TKI-ITM-03`, `TKI-ITM-04`, `TKI-ITM-05`, `TKI-ITM-06`, `TKI-ITM-07`, `TKI-ITM-08`, `TKI-ITM-09`, `TKI-ITM-10`, `TKI-ITM-11`, `TKI-ITM-12`, `TKI-ITM-13`, `TKI-ITM-14`, `TKI-ITM-15`, `TKI-ITM-16`, `TKI-ITM-17`, `TKI-ITM-18`
- **Bestiário (12):** `TKI-BST-dinossauro-paozu`, `TKI-BST-tigre-ladrao-estrada`, `TKI-BST-peixe-gigante-kame`, `TKI-BST-tubarao-de-torneio`, `TKI-BST-saibaiman-verde`, `TKI-BST-dragao-shenlong-lenda`, `TKI-BST-macaco-gigante-lua`, `TKI-BST-tartaruga-marinha-sabia`, `TKI-BST-condor-da-torre`, `TKI-BST-sapo-de-capsula`, `TKI-BST-javali-de-chifres-ouro`, `TKI-BST-serpente-estrada-nuvem`
- **Facções (6):** `TKI-FAC-corporacao-capsula`, `TKI-FAC-exercito-laco-vermelho`, `TKI-FAC-guilda-do-torneio`, `TKI-FAC-guardioes-da-torre`, `TKI-FAC-conselho-namek`, `TKI-FAC-frota-do-imperador-ki`
- **Tripulações (6):** `TKI-TRP-aeronave-capsula`, `TKI-TRP-frota-laco-vermelho`, `TKI-TRP-corsarios-do-deserto-ki`, `TKI-TRP-navio-do-torneio`, `TKI-TRP-patrulha-da-nuvem`, `TKI-TRP-galera-do-imperador-frio`
- **Marcos no jogo (4):** `TKI-MAR-01`, `TKI-MAR-02`, `TKI-MAR-03`, `TKI-MAR-04`
- **Eventos no jogo (8):** `TKI-EV-01`, `TKI-EV-02`, `TKI-EV-03`, `TKI-EV-04`, `TKI-EV-05`, `TKI-EV-06`, `TKI-EV-07`, `TKI-EV-08`
- **Lendas / Arcos (5):** `TKI-LND-01`, `TKI-LND-02`, `TKI-LND-03`, `TKI-LND-04`, `TKI-LND-05`
- **Mistérios (5):** `TKI-MYS-01`, `TKI-MYS-02`, `TKI-MYS-03`, `TKI-MYS-04`, `TKI-MYS-05`
- **Laço Runeterra (1):** `TKI-LAC-runeterra`

## 9. Fortalezas do Ferro Negro (Berserk) — `fortalezas-ferro-negro` (`FER`)

- **Obra-fonte:** Berserk · **Sistema único:** `ferro_negro` · **Laço × Runeterra:** `desconfiança`
- **Total de IDs planejados nesta expansão:** `170` (+ enriquecimento de `codex.md`, `7` ilhas `atlas-*`, `11` pares em `lacos.md` e fichas visuais `exp-*.json`)

### Já existe no códex
- **Arquivos da cultura:** `codex.md`, `eventos-no-jogo.md`, `eventos.md`, `festas.md`, `marcos-no-jogo.md`, `marcos.md`, `poder-em-cena.md`
- **Personagens:** `19` (10 `CAN-`, 8 pessoas comuns)
- **Ilhas:** `2` `LOC-*` (LOC-007, LOC-014), `7` `atlas-*` (atlas-rocha-da-mina-do-velho-ferro, atlas-fortaleza-do-falcao-de-gelo, atlas-baia-das-espadas-enterradas, atlas-plataforma-do-ferro-consagrado-penhasco-da-mina, atlas-cais-do-retorno-sem-nome-rochedo-da-descida-final, atlas-cais-da-cinza-fria-boca-inferior-de-gl-013, atlas-ilha-do-eclipse-sem-lua-planicie-dos-apostolos)
- **Vias existentes (`ferro_negro`):** `4` (VIA-FER-LAMINA-MASSIVA, VIA-FER-CACADOR, VIA-FER-DUELISTA, VIA-FER-MARCADO)
- **Marcos no jogo (`marcos-no-jogo.md`):** `6` · **Eventos/Festas (`eventos-no-jogo.md`):** `8` · **Itens (`itens/culturas/`):** `8`

### IDs planejados
- **Subculturas (7):** `FER-SUB-bando-falcao-veteranos`, `FER-SUB-midland-castelos`, `FER-SUB-santa-se-inquisicao`, `FER-SUB-kushan-misterio`, `FER-SUB-ilha-dos-elfos-skellig`, `FER-SUB-forjas-da-serra`, `FER-SUB-cavaleiros-corrente-ferro`
- **História (6):** `FER-HIS-01`, `FER-HIS-02`, `FER-HIS-03`, `FER-HIS-04`, `FER-HIS-05`, `FER-HIS-06`
- **Ilhas novas (9):** `FER-ILH-cidadela-de-windham`, `FER-ILH-castelo-doldrey-ponte`, `FER-ILH-porto-de-vritannis`, `FER-ILH-torre-da-conviccao-penhasco`, `FER-ILH-ilha-de-skellig-elfos`, `FER-ILH-cabana-da-forja-velha`, `FER-ILH-campo-das-cem-lancas`, `FER-ILH-cais-dos-apostolos`, `FER-ILH-vila-enoch-colina`
- **Zonas perigosas (3):** `FER-ZNP-eclipse-do-lago-rubro`, `FER-ZNP-abismo-da-conviccao`, `FER-ZNP-citadela-da-mao-escura`
- **Personagens canônicos novos (18):** `FER-CAN-farnese-vandimion`, `FER-CAN-isidro`, `FER-CAN-schierke`, `FER-CAN-puck`, `FER-CAN-corkus`, `FER-CAN-gaston`, `FER-CAN-charlotte-midland`, `FER-CAN-mozgus`, `FER-CAN-luka`, `FER-CAN-silat`, `FER-CAN-ganishka`, `FER-CAN-grunbeld`, `FER-CAN-locus`, `FER-CAN-irvine`, `FER-CAN-rakshas`, `FER-CAN-slann-sombra`, `FER-CAN-wyald`, `FER-CAN-flora`
- **Personagens originais (30):** `FER-ORG-01`, `FER-ORG-02`, `FER-ORG-03`, `FER-ORG-04`, `FER-ORG-05`, `FER-ORG-06`, `FER-ORG-07`, `FER-ORG-08`, `FER-ORG-09`, `FER-ORG-10`, `FER-ORG-11`, `FER-ORG-12`, `FER-ORG-13`, `FER-ORG-14`, `FER-ORG-15`, `FER-ORG-16`, `FER-ORG-17`, `FER-ORG-18`, `FER-ORG-19`, `FER-ORG-20`, `FER-ORG-21`, `FER-ORG-22`, `FER-ORG-23`, `FER-ORG-24`, `FER-ORG-25`, `FER-ORG-26`, `FER-ORG-27`, `FER-ORG-28`, `FER-ORG-29`, `FER-ORG-30`
- **Vias / Escolas (6):** `FER-VIA-aco-pesado-de-campo`, `FER-VIA-balestra-e-canhao`, `FER-VIA-guarda-de-cavalaria`, `FER-VIA-sal-e-prece-contra-sombra`, `FER-VIA-bruxaria-da-floresta`, `FER-VIA-arma-kushan-curva`
- **Estágios (2):** `FER-EST-veterano-de-cerco`, `FER-EST-cacador-de-apostolos`
- **Técnicas (24):** `FER-TEC-01`, `FER-TEC-02`, `FER-TEC-03`, `FER-TEC-04`, `FER-TEC-05`, `FER-TEC-06`, `FER-TEC-07`, `FER-TEC-08`, `FER-TEC-09`, `FER-TEC-10`, `FER-TEC-11`, `FER-TEC-12`, `FER-TEC-13`, `FER-TEC-14`, `FER-TEC-15`, `FER-TEC-16`, `FER-TEC-17`, `FER-TEC-18`, `FER-TEC-19`, `FER-TEC-20`, `FER-TEC-21`, `FER-TEC-22`, `FER-TEC-23`, `FER-TEC-24`
- **Itens (18):** `FER-ITM-01`, `FER-ITM-02`, `FER-ITM-03`, `FER-ITM-04`, `FER-ITM-05`, `FER-ITM-06`, `FER-ITM-07`, `FER-ITM-08`, `FER-ITM-09`, `FER-ITM-10`, `FER-ITM-11`, `FER-ITM-12`, `FER-ITM-13`, `FER-ITM-14`, `FER-ITM-15`, `FER-ITM-16`, `FER-ITM-17`, `FER-ITM-18`
- **Bestiário (12):** `FER-BST-troll-de-caverna`, `FER-BST-kelpie-de-rio`, `FER-BST-ogro-da-encosta`, `FER-BST-incubus-noturno`, `FER-BST-apostolo-lobo-ferro`, `FER-BST-apostolo-vespa-negra`, `FER-BST-cavalo-de-guerra-blindado`, `FER-BST-corvo-de-carne-campo`, `FER-BST-serpente-de-lama`, `FER-BST-javali-espectral`, `FER-BST-dragao-de-cristal-grunbeld`, `FER-BST-cao-de-fogo-sombra`
- **Facções (6):** `FER-FAC-novo-bando-do-falcao`, `FER-FAC-cavaleiros-corrente-ferro`, `FER-FAC-santa-se-tribunal`, `FER-FAC-exercito-de-midland`, `FER-FAC-guerreiros-bakiraka`, `FER-FAC-ordem-da-arvore-elfica`
- **Tripulações (6):** `FER-TRP-galera-do-falcao`, `FER-TRP-nau-de-vritannis`, `FER-TRP-frota-bakiraka`, `FER-TRP-barca-da-inquisicao`, `FER-TRP-escuna-de-skellig`, `FER-TRP-companhia-negra-mar`
- **Marcos no jogo (4):** `FER-MAR-01`, `FER-MAR-02`, `FER-MAR-03`, `FER-MAR-04`
- **Eventos no jogo (8):** `FER-EV-01`, `FER-EV-02`, `FER-EV-03`, `FER-EV-04`, `FER-EV-05`, `FER-EV-06`, `FER-EV-07`, `FER-EV-08`
- **Lendas / Arcos (5):** `FER-LND-01`, `FER-LND-02`, `FER-LND-03`, `FER-LND-04`, `FER-LND-05`
- **Mistérios (5):** `FER-MYS-01`, `FER-MYS-02`, `FER-MYS-03`, `FER-MYS-04`, `FER-MYS-05`
- **Laço Runeterra (1):** `FER-LAC-runeterra`

## 10. Oficinas da Troca (Fullmetal Alchemist) — `oficinas-da-troca` (`OFI`)

- **Obra-fonte:** Fullmetal Alchemist · **Sistema único:** `alquimia` · **Laço × Runeterra:** `comércio`
- **Total de IDs planejados nesta expansão:** `170` (+ enriquecimento de `codex.md`, `5` ilhas `atlas-*`, `11` pares em `lacos.md` e fichas visuais `exp-*.json`)

### Já existe no códex
- **Arquivos da cultura:** `codex.md`, `eventos-no-jogo.md`, `eventos.md`, `festas.md`, `marcos-no-jogo.md`, `marcos.md`, `poder-em-cena.md`
- **Personagens:** `23` (12 `CAN-`, 8 pessoas comuns)
- **Ilhas:** `1` `LOC-*` (LOC-011), `5` `atlas-*` (atlas-recife-da-troca-proibida, atlas-ilha-da-porta-da-troca-quebrada, atlas-porto-das-proteses-de-latao, atlas-mina-do-vapor-vermelho, atlas-cais-do-acougue-de-pedra)
- **Vias existentes (`alquimia`):** `5` (VIA-ALQ-ACO-E-PEDRA, VIA-ALQ-CHAMA, VIA-ALQ-CORPO-E-ERVAS, VIA-ALQ-DESMONTE, VIA-ALQ-SANGUE-CATALISADOR)
- **Marcos no jogo (`marcos-no-jogo.md`):** `6` · **Eventos/Festas (`eventos-no-jogo.md`):** `8` · **Itens (`itens/culturas/`):** `8`

### IDs planejados
- **Subculturas (7):** `OFI-SUB-amestris-central-quarteis`, `OFI-SUB-xing-alquemia-corrente`, `OFI-SUB-ishval-exilados-deserto`, `OFI-SUB-briggs-muralha-neve`, `OFI-SUB-rush-valley-proteses`, `OFI-SUB-resemble-campos`, `OFI-SUB-sociedade-do-ouro`
- **História (6):** `OFI-HIS-01`, `OFI-HIS-02`, `OFI-HIS-03`, `OFI-HIS-04`, `OFI-HIS-05`, `OFI-HIS-06`
- **Ilhas novas (9):** `OFI-ILH-central-cais-do-comando`, `OFI-ILH-rush-valley-oficinas`, `OFI-ILH-resemble-vila-do-ferro`, `OFI-ILH-fortaleza-de-briggs`, `OFI-ILH-ishval-ruinas-secas`, `OFI-ILH-porto-de-lioren`, `OFI-ILH-cais-de-xing-oriente`, `OFI-ILH-ilha-de-yock-treino`, `OFI-ILH-laboratorio-de-east-city`
- **Zonas perigosas (3):** `OFI-ZNP-laboratorio-cinco-subsolo`, `OFI-ZNP-portao-da-verdade-abismo`, `OFI-ZNP-tuneis-do-circulo-nacional`
- **Personagens canônicos novos (18):** `OFI-CAN-olivier-mira-armstrong`, `OFI-CAN-ling-yao`, `OFI-CAN-lan-fan`, `OFI-CAN-may-chang`, `OFI-CAN-shau-tucker`, `OFI-CAN-kimblee-solf`, `OFI-CAN-envy`, `OFI-CAN-lust`, `OFI-CAN-gluttony`, `OFI-CAN-sloth`, `OFI-CAN-pride-selim`, `OFI-CAN-father-anao`, `OFI-CAN-marco-tim`, `OFI-CAN-yoki`, `OFI-CAN-havoc-jean`, `OFI-CAN-vato-falman`, `OFI-CAN-maria-ross`, `OFI-CAN-sig-curtis`
- **Personagens originais (30):** `OFI-ORG-01`, `OFI-ORG-02`, `OFI-ORG-03`, `OFI-ORG-04`, `OFI-ORG-05`, `OFI-ORG-06`, `OFI-ORG-07`, `OFI-ORG-08`, `OFI-ORG-09`, `OFI-ORG-10`, `OFI-ORG-11`, `OFI-ORG-12`, `OFI-ORG-13`, `OFI-ORG-14`, `OFI-ORG-15`, `OFI-ORG-16`, `OFI-ORG-17`, `OFI-ORG-18`, `OFI-ORG-19`, `OFI-ORG-20`, `OFI-ORG-21`, `OFI-ORG-22`, `OFI-ORG-23`, `OFI-ORG-24`, `OFI-ORG-25`, `OFI-ORG-26`, `OFI-ORG-27`, `OFI-ORG-28`, `OFI-ORG-29`, `OFI-ORG-30`
- **Vias / Escolas (6):** `OFI-VIA-automail-e-mecanica`, `OFI-VIA-alcahestria-de-corrente`, `OFI-VIA-alquimia-de-chama`, `OFI-VIA-alquimia-de-deconstrucao`, `OFI-VIA-alquimia-de-terra-ferro`, `OFI-VIA-quimera-e-sintese`
- **Estágios (2):** `OFI-EST-alquimista-de-estado`, `OFI-EST-mestre-da-troca`
- **Técnicas (24):** `OFI-TEC-01`, `OFI-TEC-02`, `OFI-TEC-03`, `OFI-TEC-04`, `OFI-TEC-05`, `OFI-TEC-06`, `OFI-TEC-07`, `OFI-TEC-08`, `OFI-TEC-09`, `OFI-TEC-10`, `OFI-TEC-11`, `OFI-TEC-12`, `OFI-TEC-13`, `OFI-TEC-14`, `OFI-TEC-15`, `OFI-TEC-16`, `OFI-TEC-17`, `OFI-TEC-18`, `OFI-TEC-19`, `OFI-TEC-20`, `OFI-TEC-21`, `OFI-TEC-22`, `OFI-TEC-23`, `OFI-TEC-24`
- **Itens (18):** `OFI-ITM-01`, `OFI-ITM-02`, `OFI-ITM-03`, `OFI-ITM-04`, `OFI-ITM-05`, `OFI-ITM-06`, `OFI-ITM-07`, `OFI-ITM-08`, `OFI-ITM-09`, `OFI-ITM-10`, `OFI-ITM-11`, `OFI-ITM-12`, `OFI-ITM-13`, `OFI-ITM-14`, `OFI-ITM-15`, `OFI-ITM-16`, `OFI-ITM-17`, `OFI-ITM-18`
- **Bestiário (12):** `OFI-BST-quimera-cao-de-guarda`, `OFI-BST-quimera-urso-briggs`, `OFI-BST-quimera-leao-sombra`, `OFI-BST-quimera-sapo-pantano`, `OFI-BST-automato-de-ferro`, `OFI-BST-lobo-de-briggs`, `OFI-BST-serpente-de-mina`, `OFI-BST-cavalo-de-carga-resemble`, `OFI-BST-falcao-de-ishval`, `OFI-BST-homunculo-sombra-pequeno`, `OFI-BST-urso-das-neves-norte`, `OFI-BST-escorpiao-de-lioren`
- **Facções (6):** `OFI-FAC-comando-de-amestris`, `OFI-FAC-divisao-da-muralha-briggs`, `OFI-FAC-clan-yao-de-xing`, `OFI-FAC-sobreviventes-de-ishval`, `OFI-FAC-guilda-dos-mecanicos-rush`, `OFI-FAC-ordem-dos-homunculos`
- **Tripulações (6):** `OFI-TRP-trem-blindado-e-balsa`, `OFI-TRP-frota-do-leste-xing`, `OFI-TRP-patrulha-de-briggs`, `OFI-TRP-barca-de-rush-valley`, `OFI-TRP-corsarios-de-ishval`, `OFI-TRP-nau-de-central`
- **Marcos no jogo (4):** `OFI-MAR-01`, `OFI-MAR-02`, `OFI-MAR-03`, `OFI-MAR-04`
- **Eventos no jogo (8):** `OFI-EV-01`, `OFI-EV-02`, `OFI-EV-03`, `OFI-EV-04`, `OFI-EV-05`, `OFI-EV-06`, `OFI-EV-07`, `OFI-EV-08`
- **Lendas / Arcos (5):** `OFI-LND-01`, `OFI-LND-02`, `OFI-LND-03`, `OFI-LND-04`, `OFI-LND-05`
- **Mistérios (5):** `OFI-MYS-01`, `OFI-MYS-02`, `OFI-MYS-03`, `OFI-MYS-04`, `OFI-MYS-05`
- **Laço Runeterra (1):** `OFI-LAC-runeterra`

## 11. Atóis dos Despertos (X-Men / Marvel) — `atois-dos-despertos` (`ATO`)

- **Obra-fonte:** X-Men / Marvel · **Sistema único:** `fator_mutante` · **Laço × Runeterra:** `desconfiança`
- **Total de IDs planejados nesta expansão:** `170` (+ enriquecimento de `codex.md`, `3` ilhas `atlas-*`, `11` pares em `lacos.md` e fichas visuais `exp-*.json`)

### Já existe no códex
- **Arquivos da cultura:** `codex.md`, `eventos-no-jogo.md`, `eventos.md`, `festas.md`, `marcos-no-jogo.md`, `marcos.md`, `poder-em-cena.md`
- **Personagens:** `24` (15 `CAN-`, 8 pessoas comuns)
- **Ilhas:** `1` `LOC-*` (LOC-008), `3` `atlas-*` (atlas-atol-da-mare-rasa, atlas-atol-do-ferro-vivo, atlas-atol-abissal-da-fenda-azul)
- **Vias existentes (`fator_mutante`):** `7` (VIA-MUT-FERAL, VIA-MUT-ENERGIA, VIA-MUT-ELEMENTOS, VIA-MUT-METAL, VIA-MUT-MENTE, VIA-MUT-PASSAGEM, VIA-MUT-OMEGA)
- **Marcos no jogo (`marcos-no-jogo.md`):** `6` · **Eventos/Festas (`eventos-no-jogo.md`):** `8` · **Itens (`itens/culturas/`):** `8`

### IDs planejados
- **Subculturas (7):** `ATO-SUB-escola-charles-westchester`, `ATO-SUB-irmandade-magneto-ilha`, `ATO-SUB-krakoa-atol-vivo`, `ATO-SUB-morlocks-tuneis-cais`, `ATO-SUB-genosha-reino-caido`, `ATO-SUB-alpha-flight-norte`, `ATO-SUB-cla-hellfire-salao`
- **História (6):** `ATO-HIS-01`, `ATO-HIS-02`, `ATO-HIS-03`, `ATO-HIS-04`, `ATO-HIS-05`, `ATO-HIS-06`
- **Ilhas novas (9):** `ATO-ILH-mansao-do-refugio-alto`, `ATO-ILH-krakoa-atol-vivo`, `ATO-ILH-genosha-porto-partido`, `ATO-ILH-tuneis-morlock-cais`, `ATO-ILH-asteroide-flutuante-ferro`, `ATO-ILH-ilha-muir-laboratorio`, `ATO-ILH-terra-selvagem-vulcao`, `ATO-ILH-porto-de-madripoor`, `ATO-ILH-sede-da-ilha-da-neblina`
- **Zonas perigosas (3):** `ATO-ZNP-cratera-de-genosha`, `ATO-ZNP-zona-das-sentinelas-ferro`, `ATO-ZNP-terra-selvagem-caldeira`
- **Personagens canônicos novos (18):** `ATO-CAN-moira-mactaggert`, `ATO-CAN-fera-hank-mccoy`, `ATO-CAN-anjo-warren`, `ATO-CAN-psylocke-betsy`, `ATO-CAN-cable-nathan`, `ATO-CAN-bishop-lucas`, `ATO-CAN-emma-frost`, `ATO-CAN-apocalipse-en-sabah`, `ATO-CAN-senhor-sinistro`, `ATO-CAN-juggernaut-cain`, `ATO-CAN-banshee-sean`, `ATO-CAN-magia-illyana`, `ATO-CAN-dazzler-alison`, `ATO-CAN-polaris-lorna`, `ATO-CAN-havok-alex`, `ATO-CAN-forge`, `ATO-CAN-toad-mortimer`, `ATO-CAN-pyro-st-john`
- **Personagens originais (30):** `ATO-ORG-01`, `ATO-ORG-02`, `ATO-ORG-03`, `ATO-ORG-04`, `ATO-ORG-05`, `ATO-ORG-06`, `ATO-ORG-07`, `ATO-ORG-08`, `ATO-ORG-09`, `ATO-ORG-10`, `ATO-ORG-11`, `ATO-ORG-12`, `ATO-ORG-13`, `ATO-ORG-14`, `ATO-ORG-15`, `ATO-ORG-16`, `ATO-ORG-17`, `ATO-ORG-18`, `ATO-ORG-19`, `ATO-ORG-20`, `ATO-ORG-21`, `ATO-ORG-22`, `ATO-ORG-23`, `ATO-ORG-24`, `ATO-ORG-25`, `ATO-ORG-26`, `ATO-ORG-27`, `ATO-ORG-28`, `ATO-ORG-29`, `ATO-ORG-30`
- **Vias / Escolas (6):** `ATO-VIA-telepatia-e-mente`, `ATO-VIA-controle-climatico`, `ATO-VIA-magnetismo-e-metal`, `ATO-VIA-regeneracao-e-garras`, `ATO-VIA-energia-cinetica-e-otica`, `ATO-VIA-fases-e-teleporte`
- **Estágios (2):** `ATO-EST-controle-do-gene`, `ATO-EST-despertar-omega`
- **Técnicas (24):** `ATO-TEC-01`, `ATO-TEC-02`, `ATO-TEC-03`, `ATO-TEC-04`, `ATO-TEC-05`, `ATO-TEC-06`, `ATO-TEC-07`, `ATO-TEC-08`, `ATO-TEC-09`, `ATO-TEC-10`, `ATO-TEC-11`, `ATO-TEC-12`, `ATO-TEC-13`, `ATO-TEC-14`, `ATO-TEC-15`, `ATO-TEC-16`, `ATO-TEC-17`, `ATO-TEC-18`, `ATO-TEC-19`, `ATO-TEC-20`, `ATO-TEC-21`, `ATO-TEC-22`, `ATO-TEC-23`, `ATO-TEC-24`
- **Itens (18):** `ATO-ITM-01`, `ATO-ITM-02`, `ATO-ITM-03`, `ATO-ITM-04`, `ATO-ITM-05`, `ATO-ITM-06`, `ATO-ITM-07`, `ATO-ITM-08`, `ATO-ITM-09`, `ATO-ITM-10`, `ATO-ITM-11`, `ATO-ITM-12`, `ATO-ITM-13`, `ATO-ITM-14`, `ATO-ITM-15`, `ATO-ITM-16`, `ATO-ITM-17`, `ATO-ITM-18`
- **Bestiário (12):** `ATO-BST-sentinela-caca-ferro`, `ATO-BST-dinossauro-terra-selvagem`, `ATO-BST-tigre-dentes-sabre-selva`, `ATO-BST-brood-parasita-mar`, `ATO-BST-lobo-da-ilha-muir`, `ATO-BST-arvore-viva-krakoa`, `ATO-BST-aguia-de-aluminio`, `ATO-BST-cao-caca-mutante`, `ATO-BST-serpente-magnetica`, `ATO-BST-morcego-sonico-morlock`, `ATO-BST-caranguejo-blindado-genosha`, `ATO-BST-pantera-de-nevoa-madripoor`
- **Facções (6):** `ATO-FAC-escola-de-xavier`, `ATO-FAC-irmandade-de-magneto`, `ATO-FAC-conselho-de-krakoa`, `ATO-FAC-clube-do-inferno-salao`, `ATO-FAC-comunidade-morlock`, `ATO-FAC-programa-sentinelas`
- **Tripulações (6):** `ATO-TRP-escuna-negra-xavier`, `ATO-TRP-frota-de-genosha`, `ATO-TRP-barcas-morlock`, `ATO-TRP-nave-viva-krakoa`, `ATO-TRP-corsarios-de-madripoor`, `ATO-TRP-patrulha-sentinela`
- **Marcos no jogo (4):** `ATO-MAR-01`, `ATO-MAR-02`, `ATO-MAR-03`, `ATO-MAR-04`
- **Eventos no jogo (8):** `ATO-EV-01`, `ATO-EV-02`, `ATO-EV-03`, `ATO-EV-04`, `ATO-EV-05`, `ATO-EV-06`, `ATO-EV-07`, `ATO-EV-08`
- **Lendas / Arcos (5):** `ATO-LND-01`, `ATO-LND-02`, `ATO-LND-03`, `ATO-LND-04`, `ATO-LND-05`
- **Mistérios (5):** `ATO-MYS-01`, `ATO-MYS-02`, `ATO-MYS-03`, `ATO-MYS-04`, `ATO-MYS-05`
- **Laço Runeterra (1):** `ATO-LAC-runeterra`

## 12. Portos de Detetives (DC / Vertigo) — `portos-de-detetives` (`DET`)

- **Obra-fonte:** DC / Vertigo · **Sistema único:** `arsenal_vigilante` · **Laço × Runeterra:** `comércio`
- **Total de IDs planejados nesta expansão:** `170` (+ enriquecimento de `codex.md`, `4` ilhas `atlas-*`, `11` pares em `lacos.md` e fichas visuais `exp-*.json`)

### Já existe no códex
- **Arquivos da cultura:** `codex.md`, `eventos-no-jogo.md`, `eventos.md`, `festas.md`, `marcos-no-jogo.md`, `marcos.md`, `poder-em-cena.md`
- **Personagens:** `21` (11 `CAN-`, 8 pessoas comuns)
- **Ilhas:** `1` `LOC-*` (LOC-002), `4` `atlas-*` (atlas-ilha-do-farol-de-sal-e-cera, atlas-porto-dos-barqueiros-de-obsidiana-mercado-das-dividas, atlas-baia-da-gargula, atlas-ilha-do-gasometro)
- **Vias existentes (`arsenal_vigilante`):** `4` (VIA-VIG-DETETIVE, VIA-VIG-ACROBATA, VIA-VIG-ATIRADOR, VIA-VIG-QUIMICO)
- **Marcos no jogo (`marcos-no-jogo.md`):** `6` · **Eventos/Festas (`eventos-no-jogo.md`):** `8` · **Itens (`itens/culturas/`):** `8`

### IDs planejados
- **Subculturas (7):** `DET-SUB-gotham-docas-neblina`, `DET-SUB-bludhaven-cais-baixo`, `DET-SUB-star-city-floresta`, `DET-SUB-sociedade-ocultista-london`, `DET-SUB-carteis-de-ferro`, `DET-SUB-policia-honesta-gordon`, `DET-SUB-liga-das-sombras`
- **História (6):** `DET-HIS-01`, `DET-HIS-02`, `DET-HIS-03`, `DET-HIS-04`, `DET-HIS-05`, `DET-HIS-06`
- **Ilhas novas (9):** `DET-ILH-gotham-porto-nevoeiro`, `DET-ILH-arkham-ilha-asilo`, `DET-ILH-bludhaven-cais-sujo`, `DET-ILH-star-city-porto-verde`, `DET-ILH-nanda-parbat-mosteiro`, `DET-ILH-ilha-dos-tribunais`, `DET-ILH-docas-de-metropolis-alta`, `DET-ILH-becos-de-soho-neblina`, `DET-ILH-mansao-do-morcego-penhasco`
- **Zonas perigosas (3):** `DET-ZNP-arkham-pavilhao-fundo`, `DET-ZNP-catedral-das-corujas`, `DET-ZNP-pocos-de-lazaro-caverna`
- **Personagens canônicos novos (18):** `DET-CAN-barbara-gordon`, `DET-CAN-tim-drake`, `DET-CAN-jason-todd`, `DET-CAN-damian-wayne`, `DET-CAN-ra-s-al-ghul`, `DET-CAN-talia-al-ghul`, `DET-CAN-duas-caras-harvey`, `DET-CAN-charada-edward`, `DET-CAN-espantalho-jonathan`, `DET-CAN-bane`, `DET-CAN-hera-venenosa-pamela`, `DET-CAN-senhor-frio-victor`, `DET-CAN-zatanna-zatara`, `DET-CAN-etrigan-jasao`, `DET-CAN-questao-vic-sage`, `DET-CAN-canario-negro-dinah`, `DET-CAN-cacadora-helena`, `DET-CAN-mulher-gaviao-shayera`
- **Personagens originais (30):** `DET-ORG-01`, `DET-ORG-02`, `DET-ORG-03`, `DET-ORG-04`, `DET-ORG-05`, `DET-ORG-06`, `DET-ORG-07`, `DET-ORG-08`, `DET-ORG-09`, `DET-ORG-10`, `DET-ORG-11`, `DET-ORG-12`, `DET-ORG-13`, `DET-ORG-14`, `DET-ORG-15`, `DET-ORG-16`, `DET-ORG-17`, `DET-ORG-18`, `DET-ORG-19`, `DET-ORG-20`, `DET-ORG-21`, `DET-ORG-22`, `DET-ORG-23`, `DET-ORG-24`, `DET-ORG-25`, `DET-ORG-26`, `DET-ORG-27`, `DET-ORG-28`, `DET-ORG-29`, `DET-ORG-30`
- **Vias / Escolas (6):** `DET-VIA-deducao-e-forense`, `DET-VIA-acrobacia-e-sombras`, `DET-VIA-arqueria-de-precisao`, `DET-VIA-ocultismo-de-beco`, `DET-VIA-quimica-do-medo`, `DET-VIA-estrategia-de-cartel`
- **Estágios (2):** `DET-EST-detetive-da-noite`, `DET-EST-pacto-de-ocultista`
- **Técnicas (24):** `DET-TEC-01`, `DET-TEC-02`, `DET-TEC-03`, `DET-TEC-04`, `DET-TEC-05`, `DET-TEC-06`, `DET-TEC-07`, `DET-TEC-08`, `DET-TEC-09`, `DET-TEC-10`, `DET-TEC-11`, `DET-TEC-12`, `DET-TEC-13`, `DET-TEC-14`, `DET-TEC-15`, `DET-TEC-16`, `DET-TEC-17`, `DET-TEC-18`, `DET-TEC-19`, `DET-TEC-20`, `DET-TEC-21`, `DET-TEC-22`, `DET-TEC-23`, `DET-TEC-24`
- **Itens (18):** `DET-ITM-01`, `DET-ITM-02`, `DET-ITM-03`, `DET-ITM-04`, `DET-ITM-05`, `DET-ITM-06`, `DET-ITM-07`, `DET-ITM-08`, `DET-ITM-09`, `DET-ITM-10`, `DET-ITM-11`, `DET-ITM-12`, `DET-ITM-13`, `DET-ITM-14`, `DET-ITM-15`, `DET-ITM-16`, `DET-ITM-17`, `DET-ITM-18`
- **Bestiário (12):** `DET-BST-morcego-gigante-caverna`, `DET-BST-coruja-de-mascara`, `DET-BST-cao-policial-neblina`, `DET-BST-crocodilo-do-esgoto`, `DET-BST-planta-carnivora-hera`, `DET-BST-corvo-da-taverna-constantine`, `DET-BST-rato-da-doca-bludhaven`, `DET-BST-lobo-de-nanda-parbat`, `DET-BST-cobra-do-poco-lazaro`, `DET-BST-gargula-de-pedra-viva`, `DET-BST-peixe-cego-canal`, `DET-BST-mariposa-da-lanterna`
- **Facções (6):** `DET-FAC-gcpd-guarda-gordon`, `DET-FAC-corte-das-corujas`, `DET-FAC-liga-dos-assassinos`, `DET-FAC-cartel-falcone`, `DET-FAC-ordem-de-constantine`, `DET-FAC-vigias-da-familia-morcego`
- **Tripulações (6):** `DET-TRP-barca-preta-gotham`, `DET-TRP-escuna-arqueira`, `DET-TRP-frota-do-pinguim`, `DET-TRP-navio-prisao-arkham`, `DET-TRP-patrulha-da-corte`, `DET-TRP-chalupa-dos-detetives`
- **Marcos no jogo (4):** `DET-MAR-01`, `DET-MAR-02`, `DET-MAR-03`, `DET-MAR-04`
- **Eventos no jogo (8):** `DET-EV-01`, `DET-EV-02`, `DET-EV-03`, `DET-EV-04`, `DET-EV-05`, `DET-EV-06`, `DET-EV-07`, `DET-EV-08`
- **Lendas / Arcos (5):** `DET-LND-01`, `DET-LND-02`, `DET-LND-03`, `DET-LND-04`, `DET-LND-05`
- **Mistérios (5):** `DET-MYS-01`, `DET-MYS-02`, `DET-MYS-03`, `DET-MYS-04`, `DET-MYS-05`
- **Laço Runeterra (1):** `DET-LAC-runeterra`

## Resumo Total Planejado

- **Total de IDs novos nas 12 culturas:** `2040`
- **Fichas visuais novas (`exp-*.json`):** 1 ficha para cada personagem novo (`CAN` + `ORG`), ilha/zona nova (`ILH` + `ZNP`), item novo (`ITM`) e criatura nova (`BST`).
