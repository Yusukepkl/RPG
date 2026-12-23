# Fichas das facções (metas, presença e segredos)

## ficha-fac-gov — Governo Mundial
`coleção: FACTION_SHEETS`
**metodos:** Lei, recompensa, propaganda, verba para a Marinha, pacto dos Corsários
**agrada:** Entregar procurado, servir quando chamado
**ofende:** Agredir Nobre Mundial, ler a história apagada, libertar ilha de tirano aliado
**racha:** Reis do conselho que querem autonomia contra os Cinco Anciões
[mestre] **segredo:** MYS-005 e MYS-006: crises falsas por verba e o custo escondido do pacto dos Corsários
**metas 1 › Meta:** Manter a ordem como ela é: os reis no lugar e o passado enterrado
**metas 2 › Meta:** Nenhum poder grande fora do controle dele
<!-- dados: {"_col":"FACTION_SHEETS","_ord":0,"id":"fac-gov","art":"o","nome":"Governo Mundial","tipo":"governo","ritmo":"governo","tradicao":"Corsários (One Piece)","sede":"Terra Santa, sobre a Red Line","sedeRegiao":"Grand Line","presenca":["East Blue","West Blue","North Blue","South Blue","Grand Line","Novo Mundo"],"faixaLocal":{"min":"C","max":"S"},"topo":"SSS","pessoas":30,"rostos":[],"metodos":"§metodos","agrada":"§agrada","ofende":"§ofende","racha":"§racha","segredo":"§segredo","metas":[{"meta":"§metas 1 › Meta","passos":[{"tipo":"PROPAGANDA","regiao":"presenca","alvo":"manchete"},{"tipo":"CARTAZ","regiao":"presenca","alvo":"bando"},{"tipo":"SABOTAGEM","regiao":"Grand Line","alvo":"faccao:fac-rev"}]},{"meta":"§metas 2 › Meta","passos":[{"tipo":"PACTO","regiao":"Grand Line","alvo":"faccao:fac-gov-cors"},{"tipo":"CARTAZ","regiao":"presenca","alvo":"bando"},{"tipo":"BLOQUEIO","regiao":"presenca","alvo":"regiao"}]}]} -->

## ficha-fac-gov-cp — Cipher Pol
`coleção: FACTION_SHEETS`
**metodos:** Disfarce, assassinato, sequestro, sabotagem, prova forjada
**racha:** Agentes que servem o Governo contra os que servem os Nobres
[mestre] **segredo:** Monta as provas forjadas do arco 5 quando o conspirador é do Governo
**metas 1 › Meta:** Rastrear quem lê a história apagada e quem ameaça o pacto dos reis
**metas 2 › Meta:** Calar tecnologia proibida antes que ela chegue ao mercado
<!-- dados: {"_col":"FACTION_SHEETS","_ord":1,"id":"fac-gov-cp","art":"a","nome":"Cipher Pol","tipo":"espionagem","ritmo":"espionagem","tradicao":"Corsários (One Piece)","sede":"Terra Santa","sedeRegiao":"Grand Line","presenca":["East Blue","West Blue","North Blue","South Blue","Grand Line","Novo Mundo"],"faixaLocal":{"min":"B","max":"S"},"topo":"SS","pessoas":4,"rostos":[],"metodos":"§metodos","agrada":"Entregar quem lê a história apagada","ofende":"Expor um agente, proteger arqueólogo","racha":"§racha","segredo":"§segredo","metas":[{"meta":"§metas 1 › Meta","passos":[{"tipo":"CACADA","regiao":"presenca","alvo":"bando"},{"tipo":"SABOTAGEM","regiao":"Grand Line","alvo":"faccao:fac-rev"},{"tipo":"PROPAGANDA","regiao":"presenca","alvo":"manchete"}]},{"meta":"§metas 2 › Meta","passos":[{"tipo":"SABOTAGEM","regiao":"presenca","alvo":"faccao:fac-mn"},{"tipo":"CACADA","regiao":"presenca","alvo":"bando"}]}]} -->

## ficha-fac-gov-cors — Corsários do Governo
`coleção: FACTION_SHEETS`
**metodos:** Licença do Governo, frota própria, negócio sujo
**racha:** Corsários leais ao pacto contra os que usam a licença para outra coisa
[mestre] **segredo:** MYS-006: cláusulas que obrigam a caçar quem o Governo mandar
**metas 1 › Meta:** Servir quando chamados e lucrar no resto do tempo
<!-- dados: {"_col":"FACTION_SHEETS","_ord":2,"id":"fac-gov-cors","plural":true,"art":"os","nome":"Corsários do Governo","tipo":"pacto","ritmo":"frota","tradicao":"Corsários (One Piece)","sede":"Nenhuma","sedeRegiao":"Grand Line","presenca":["Grand Line","Novo Mundo"],"faixaLocal":{"min":"S","max":"SSS"},"topo":"SSS","pessoas":12,"rostos":["Dracule Mihawk","Crocodile","Donquixote Doflamingo","Boa Hancock","Bartholomew Kuma","Gecko Moria"],"metodos":"§metodos","agrada":"Não atrapalhar os negócios deles","ofende":"Atacar território de um Corsário","racha":"§racha","segredo":"§segredo","metas":[{"meta":"§metas 1 › Meta","passos":[{"tipo":"TOMADA","regiao":"Grand Line","alvo":"ilha_alheia"},{"tipo":"RECRUTAMENTO","regiao":"presenca","alvo":"ilha"},{"tipo":"SABOTAGEM","regiao":"presenca","alvo":"bando"},{"tipo":"RUPTURA","regiao":"Grand Line","alvo":"faccao:fac-mar"}]}]} -->

## ficha-fac-mar — Marinha
`coleção: FACTION_SHEETS`
**metodos:** Patrulha, bloqueio, cartaz, prisão, execução pública
**racha:** Justiça absoluta, justiça que pondera e justiça que se vende
**metas 1 › Meta:** Fechar a entrada da Grand Line aos bandos novos
**metas 2 › Meta:** Manter de pé a imagem de que o mar tem dono
<!-- dados: {"_col":"FACTION_SHEETS","_ord":3,"id":"fac-mar","art":"a","nome":"Marinha","tipo":"militar","ritmo":"marinha","tradicao":"Corsários (One Piece)","sede":"QG da Marinha, Grand Line","sedeRegiao":"Grand Line","presenca":["East Blue","West Blue","North Blue","South Blue","Grand Line","Novo Mundo"],"faixaLocal":"regiao","topo":"SSS","pessoas":40,"rostos":["Garp","Smoker","Tashigi","NPC-004","ANT-01"],"metodos":"§metodos","agrada":"Entregar procurado, salvar civis","ofende":"Atacar navio da Marinha, soltar preso","racha":"§racha","segredo":"MYS-005: verba naval financiando pirata","metas":[{"meta":"§metas 1 › Meta","passos":[{"tipo":"PATRULHA","regiao":"presenca","alvo":"regiao"},{"tipo":"CARTAZ","regiao":"presenca","alvo":"bando"},{"tipo":"BLOQUEIO","regiao":"Grand Line","alvo":"regiao"},{"tipo":"CACADA","regiao":"presenca","alvo":"bando"}]},{"meta":"§metas 2 › Meta","passos":[{"tipo":"PATRULHA","regiao":"presenca","alvo":"regiao"},{"tipo":"TOMADA","regiao":"presenca","alvo":"ilha_alheia"},{"tipo":"PROPAGANDA","regiao":"presenca","alvo":"manchete"},{"tipo":"CARTAZ","regiao":"presenca","alvo":"bando"}]}]} -->

## ficha-fac-hun — Guildas de Caçadores
`coleção: FACTION_SHEETS`
**sede:** Bastilha de Escória (LOC-010), Novo Mundo
**agrada:** Cumprir contrato, entregar procurado vivo, pagar a taxa
**ofende:** Roubar presa de caçador licenciado, sabotar a arena
**racha:** Caçadores que só querem dinheiro contra os que caçam por causa
[mestre] **segredo:** Contratos pagos pelo Governo por desperto vivo
**metas 1 › Meta:** Manter o monopólio da licença e lucrar com cada caçada
<!-- dados: {"_col":"FACTION_SHEETS","_ord":4,"id":"fac-hun","plural":true,"art":"as","nome":"Guildas de Caçadores","tipo":"guilda","ritmo":"guilda","tradicao":"Guildas de Caçadores (Hunter x Hunter)","sede":"§sede","sedeRegiao":"Novo Mundo","presenca":["East Blue","West Blue","North Blue","South Blue","Grand Line","Novo Mundo"],"faixaLocal":"regiao","topo":"SSS","pessoas":10,"rostos":["Gon","Killua","Kurapika","Hisoka"],"metodos":"Licença, contrato, caçada, arena","agrada":"§agrada","ofende":"§ofende","racha":"§racha","segredo":"§segredo","metas":[{"meta":"§metas 1 › Meta","passos":[{"tipo":"CACADA","regiao":"presenca","alvo":"bando"},{"tipo":"RECRUTAMENTO","regiao":"presenca","alvo":"ilha"},{"tipo":"CACADA","regiao":"presenca","alvo":"bando"},{"tipo":"PACTO","regiao":"presenca","alvo":"faccao:fac-mar"}]}]} -->

## ficha-fac-mn — Rede do Lacre de Chumbo
`coleção: FACTION_SHEETS`
**metodos:** Contrabando, documento falso, emboscada, veneno
**agrada:** Pagar em dia, guardar segredo, levar carga sem abrir
**ofende:** Delatar uma célula, abrir carga, roubar um lote
**racha:** Células que vendem para quem pagar contra as que têm lado
[mestre] **segredo:** MYS-005: informante pago num comando regional da Marinha
**metas 1 › Meta:** Controlar o contrabando de mapas, documentos falsos e peças raras
<!-- dados: {"_col":"FACTION_SHEETS","_ord":5,"id":"fac-mn","art":"a","nome":"Rede do Lacre de Chumbo","tipo":"crime","ritmo":"crime","tradicao":"Corsários (One Piece)","sede":"Sem sede (células)","sedeRegiao":"West Blue","presenca":["East Blue","West Blue","North Blue","South Blue","Grand Line"],"faixaLocal":{"min":"D","max":"A"},"topo":"SS","pessoas":8,"rostos":["ORG-003"],"metodos":"§metodos","agrada":"§agrada","ofende":"§ofende","racha":"§racha","segredo":"§segredo","metas":[{"meta":"§metas 1 › Meta","passos":[{"tipo":"LEILAO","regiao":"presenca","alvo":"ilha"},{"tipo":"RECRUTAMENTO","regiao":"presenca","alvo":"ilha"},{"tipo":"SABOTAGEM","regiao":"presenca","alvo":"faccao:fac-mar"},{"tipo":"TOMADA","regiao":"presenca","alvo":"ilha_alheia"}]},{"meta":"Fazer o porto inteiro depender do porão","passos":[{"tipo":"PACTO","regiao":"Grand Line","alvo":"faccao:fac-gov-cors"},{"tipo":"LEILAO","regiao":"presenca","alvo":"ilha"},{"tipo":"RUPTURA","regiao":"presenca","alvo":"faccao:fac-hun"}]}]} -->

## ficha-fac-rev — Exército Revolucionário
`coleção: FACTION_SHEETS`
**metodos:** Levante popular, resgate, sabotagem, contrabando de armas, informação
**agrada:** Libertar uma ilha, salvar perseguido do Governo, recusar convite de Corsário
**ofende:** Entregar revolucionário, servir Nobre, aceitar o pacto dos Corsários
**racha:** Os que aceitam sangue civil pela causa e os que não aceitam
**metas 1 › Meta:** Derrubar reis que servem o Governo, um por vez
<!-- dados: {"_col":"FACTION_SHEETS","_ord":6,"id":"fac-rev","art":"o","nome":"Exército Revolucionário","tipo":"rebelde","ritmo":"rebelde","tradicao":"Corsários (One Piece)","sede":"Escondida, Grand Line","sedeRegiao":"Grand Line","presenca":["East Blue","West Blue","North Blue","South Blue","Grand Line","Novo Mundo"],"faixaLocal":{"min":"C","max":"S"},"topo":"SSS","pessoas":6,"rostos":[],"metodos":"§metodos","agrada":"§agrada","ofende":"§ofende","racha":"§racha","segredo":"O líder só existe como rumor","metas":[{"meta":"§metas 1 › Meta","passos":[{"tipo":"RECRUTAMENTO","regiao":"presenca","alvo":"ilha"},{"tipo":"SABOTAGEM","regiao":"presenca","alvo":"faccao:fac-gov"},{"tipo":"LEVANTE","regiao":"presenca","alvo":"ilha_do_governo"}]},{"meta":"Revelar a história apagada","passos":[{"tipo":"PROPAGANDA","regiao":"presenca","alvo":"manchete"},{"tipo":"SABOTAGEM","regiao":"Grand Line","alvo":"faccao:fac-gov-cp"}]}]} -->

## ficha-fac-yonkou — Os quatro Imperadores
`coleção: FACTION_SHEETS`
**metodos:** Bandeira sobre ilhas, tributo, guerra de frota
**racha:** Quatro frotas que só se juntam contra o Governo
[mestre] **segredo:** O que cada Imperador procura no fim da rota
**metas 1 › Meta:** Guardar e alargar os territórios no Novo Mundo
<!-- dados: {"_col":"FACTION_SHEETS","_ord":7,"id":"fac-yonkou","plural":true,"art":"","nome":"Os quatro Imperadores","tipo":"frotas piratas","ritmo":"frota","tradicao":"Corsários (One Piece)","sede":"Novo Mundo","sedeRegiao":"Novo Mundo","presenca":["Novo Mundo"],"faixaLocal":{"min":"A","max":"SS"},"topo":"SSS","pessoas":60,"rostos":["Shanks","Barba Branca","Big Mom","Kaido","Marco"],"metodos":"§metodos","agrada":"Respeitar a bandeira","ofende":"Tocar numa ilha sob a bandeira","racha":"§racha","segredo":"§segredo","metas":[{"meta":"§metas 1 › Meta","passos":[{"tipo":"PATRULHA","regiao":"Novo Mundo","alvo":"regiao"},{"tipo":"TOMADA","regiao":"Novo Mundo","alvo":"ilha_alheia"},{"tipo":"RECRUTAMENTO","regiao":"Novo Mundo","alvo":"ilha"},{"tipo":"SABOTAGEM","regiao":"Novo Mundo","alvo":"faccao:fac-mar"},{"tipo":"RUPTURA","regiao":"Novo Mundo","alvo":"faccao:fac-gov-cors"}]}]} -->

## ficha-fac-peixe — Reino dos Homens-Peixe
`coleção: FACTION_SHEETS`
**metodos:** Guarda real, passagem submarina, diplomacia
**agrada:** Tratar homem-peixe como gente, libertar escravo
**racha:** Os que querem a superfície e os radicais que querem vingança
[mestre] **segredo:** A promessa antiga de mudar o reino para a superfície
<!-- dados: {"_col":"FACTION_SHEETS","_ord":8,"id":"fac-peixe","art":"o","nome":"Reino dos Homens-Peixe","tipo":"reino","ritmo":"reino","tradicao":"Corsários (One Piece)","sede":"Ilha dos Homens-Peixe","sedeRegiao":"Ilha dos Homens-Peixe","presenca":["Ilha dos Homens-Peixe"],"faixaLocal":{"min":"B","max":"A"},"topo":"S","pessoas":50,"rostos":["Jinbe"],"metodos":"§metodos","agrada":"§agrada","ofende":"Preconceito, caça de sereia","racha":"§racha","segredo":"§segredo","metas":[{"meta":"Guardar a passagem e o reino","passos":[{"tipo":"PATRULHA","regiao":"Ilha dos Homens-Peixe","alvo":"regiao"},{"tipo":"RECRUTAMENTO","regiao":"Ilha dos Homens-Peixe","alvo":"ilha"},{"tipo":"PACTO","regiao":"Ilha dos Homens-Peixe","alvo":"faccao:fac-gov"}]}]} -->

## ficha-fac-shino — Ordem dos Selos Ocultos
`coleção: FACTION_SHEETS`
**racha:** Clãs que vivem de contrato contra o conselho
[mestre] **segredo:** Os pergaminhos que os desertores levaram
**metas 1 › Meta:** Trazer de volta os desertores e não deixar nenhum selo ir ao mercado negro
<!-- dados: {"_col":"FACTION_SHEETS","_ord":9,"id":"fac-shino","art":"a","nome":"Ordem dos Selos Ocultos","tipo":"ordem","ritmo":"ordem","tradicao":"Clãs de Selos (Naruto)","sede":"Névoa-Tinta (LOC-003), North Blue","sedeRegiao":"North Blue","presenca":["North Blue","Grand Line","Novo Mundo"],"faixaLocal":"regiao","topo":"SS","pessoas":12,"rostos":["NPC-003","Kakashi","Iruka"],"metodos":"Escolta, selo, perseguição de desertor","agrada":"Devolver pergaminho, respeitar o clã","ofende":"Vender selo ao mercado negro","racha":"§racha","segredo":"§segredo","metas":[{"meta":"§metas 1 › Meta","passos":[{"tipo":"CACADA","regiao":"presenca","alvo":"bando"},{"tipo":"SABOTAGEM","regiao":"presenca","alvo":"faccao:fac-mn"},{"tipo":"RECRUTAMENTO","regiao":"North Blue","alvo":"ilha"}]}]} -->

## ficha-fac-juju — Convento das Maldições
`coleção: FACTION_SHEETS`
**racha:** Os anciões contra os professores que querem mudar a escola
**metas 1 › Meta:** Recolher as relíquias do rei das maldições antes que alguém junte todas
<!-- dados: {"_col":"FACTION_SHEETS","_ord":10,"id":"fac-juju","art":"o","nome":"Convento das Maldições","tipo":"ordem","ritmo":"ordem","tradicao":"Conventos de Barreiras (Jujutsu)","sede":"Escolas do West Blue","sedeRegiao":"West Blue","presenca":["West Blue","Grand Line","Novo Mundo"],"faixaLocal":"regiao","topo":"SSS","pessoas":10,"rostos":["Nobara","Panda","Gojo","ORG-007"],"metodos":"Exorcismo, barreira, voto","agrada":"Entregar relíquia, isolar maldição","ofende":"Vender relíquia, soltar maldição","racha":"§racha","segredo":"O rei das maldições selado no Inferno","metas":[{"meta":"§metas 1 › Meta","passos":[{"tipo":"SABOTAGEM","regiao":"presenca","alvo":"faccao:fac-mn"},{"tipo":"PATRULHA","regiao":"presenca","alvo":"regiao"},{"tipo":"RECRUTAMENTO","regiao":"West Blue","alvo":"ilha"}]}]} -->

## ficha-fac-bc — Ordens do Grimório
`coleção: FACTION_SHEETS`
**agrada:** Devolver relíquia escrita, defender plebeu
**ofende:** Roubar grimório, servir o Governo contra o reino
**racha:** A nobreza maga despreza quem nasceu sem magia
**metas 1 › Meta:** Buscar relíquias escritas fora do alcance do Governo antes dele
<!-- dados: {"_col":"FACTION_SHEETS","_ord":11,"id":"fac-bc","plural":true,"art":"as","nome":"Ordens do Grimório","tipo":"ordem","ritmo":"ordem","tradicao":"Reinos de Grimórios (Black Clover)","sede":"Reino de ilha continental, Grand Line","sedeRegiao":"Grand Line","presenca":["Grand Line","West Blue","Novo Mundo"],"faixaLocal":"regiao","topo":"SS","pessoas":20,"rostos":["Yami Sukehiro","Asta","Noelle","Mereoleona","ORG-002"],"metodos":"Esquadrões de cavaleiros magos","agrada":"§agrada","ofende":"§ofende","racha":"§racha","segredo":"Relíquias guardadas longe do Governo","metas":[{"meta":"§metas 1 › Meta","passos":[{"tipo":"PATRULHA","regiao":"presenca","alvo":"regiao"},{"tipo":"SABOTAGEM","regiao":"presenca","alvo":"faccao:fac-gov-cp"},{"tipo":"RECRUTAMENTO","regiao":"Grand Line","alvo":"ilha"}]}]} -->

## ficha-fac-x — Refúgio dos Despertos
`coleção: FACTION_SHEETS`
[mestre] **segredo:** O Governo paga por desperto vivo; ninguém sabe para quê
**metas 1 › Meta:** Tirar crianças despertas das ilhas antes dos caçadores
<!-- dados: {"_col":"FACTION_SHEETS","_ord":12,"id":"fac-x","art":"o","nome":"Refúgio dos Despertos","tipo":"ordem","ritmo":"ordem","tradicao":"Atóis dos Despertos (X-Men / Marvel)","sede":"Atol do Refúgio, Grand Line","sedeRegiao":"Grand Line","presenca":["Grand Line","East Blue","West Blue","North Blue","South Blue"],"faixaLocal":"regiao","topo":"SS","pessoas":8,"rostos":["Charles Xavier","Ciclope","Tempestade","ORG-006"],"metodos":"Resgate, abrigo, ensino","agrada":"Proteger desperto, esconder fugitivo","ofende":"Entregar desperto aos caçadores","racha":"O Refúgio contra a Irmandade de Magneto","segredo":"§segredo","metas":[{"meta":"§metas 1 › Meta","passos":[{"tipo":"RECRUTAMENTO","regiao":"presenca","alvo":"ilha"},{"tipo":"SABOTAGEM","regiao":"presenca","alvo":"faccao:fac-hun"},{"tipo":"PATRULHA","regiao":"presenca","alvo":"regiao"}]}]} -->
