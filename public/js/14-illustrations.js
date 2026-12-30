// === UVP MODULE 14: IMAGENS (acervo, aparelho e servidor) ===
// As telas põem etiquetas <img data-ilu> com a silhueta (módulo 07). Aqui a silhueta vira imagem, nesta ordem:
// acervo do repositório, imagem já guardada neste aparelho, desenho novo no servidor (/api/ilustracao).
// Sem servidor (o jogo no celular), o botão vira um pedido no GitHub: o Antigravity desenha, guarda no branch
// das imagens e o jogo busca o arquivo lá.
// A imagem só ilustra: nada aqui escreve na partida, e as imagens ficam num banco à parte do save.
(function initUvpIllustrations() {
  'use strict';
  if (typeof window === 'undefined') return;

  const DB_NAME = 'uma-vida-de-pirata-imagens';
  const DB_STORE = 'imagens';
  /** Cerca de 15 MB no aparelho. Passou disso, sai a que está há mais tempo sem aparecer. */
  const DB_MAX = 400;
  const sizeOf = (kind) => ILLUSTRATION_WIDE.includes(kind) ? [1024, 576] : [512, 512];
  /** Em localhost quem gera é o servidor local; em qualquer outro lugar, o da etiqueta uvp-imagens. */
  const ownServer = ['localhost', '127.0.0.1'].includes(location.hostname);
  const IMAGE_API = (!ownServer && document.querySelector('meta[name="uvp-imagens"]')?.content) || '/api/ilustracao';
  /** O código que libera a geração fica só neste aparelho, fora do save. */
  const CODE_KEY = 'uma-vida-de-pirata-codigo-imagens';
  /** Onde ficam os pedidos e as imagens que o Antigravity entrega (regras em GEMINI.md, seção 8). */
  const ORDER_REPO = 'Yusukepkl/RPG';
  const ORDER_BRANCH = 'imagens-do-jogo';
  /** O GitHub guarda a resposta por 5 minutos; perguntar antes disso não traz nada novo. */
  const ORDER_WAIT_MS = 5 * 60 * 1000;
  const BUSY_WAIT_MS = 6000;
  const BUSY_TRIES = 5;

  // ---------- A ficha visual: o que o jogo sabe vira o que se vê (guia, seção 2) ----------

  /** Um detalhe de roupa ou ferramenta por cultura, nunca uma fantasia inteira. */
  const CULTURE_LOOK = Object.freeze({
    'Corsários': ['lenço de marinheiro e cinto de fivela larga', 'cais de madeira, tavernas e mastros'],
    'Clãs de Selos': ['tiras de papel com pinceladas presas à cintura', 'telhados curvos, portões de madeira e bandeiras de clã'],
    'Conventos de Barreiras': ['casaco escuro de gola alta com botões de latão', 'convento de pedra com lanternas de papel'],
    'Reinos de Grimórios': ['livro grosso de capa gasta preso ao cinto', 'torres de castelo e muralhas claras'],
    'Dojôs da Lâmina Espiritual': ['quimono simples com faixa escura', 'dojô de madeira escura com pátio de areia'],
    'Guildas de Caçadores': ['crachá de latão e mochila de viagem', 'sede de guilda com quadro de avisos e mercado cheio'],
    'Serras da Respiração': ['manto curto de estampa geométrica', 'serra coberta de glicínias e casas de carvoeiro'],
    'Ilhas-Templo de Ki': ['faixas de treino nos punhos', 'templo no alto de um pico de pedra'],
    'Fortalezas do Ferro Negro': ['ombreira de ferro escuro amassada', 'fortaleza de ferro negro sobre rocha'],
    'Oficinas da Troca': ['luvas de couro e avental com manchas de metal', 'oficinas de tijolo com chaminés e tubos de cobre'],
    'Atóis dos Despertos': ['jaqueta remendada de cor viva', 'atol com casas coloridas e cúpulas de vidro'],
    'Portos de Detetives': ['sobretudo comprido e chapéu de aba', 'porto de neblina com lampiões e prédios altos']
  });

  /** Luz, clima e fundo de cada região. */
  const SEA_LOOK = Object.freeze({
    'East Blue': 'manhã clara de mar calmo',
    'West Blue': 'fim de tarde dourado com fumaça de porto',
    'North Blue': 'céu cinza de inverno com neve fina',
    'South Blue': 'sol forte e água verde-clara',
    'Grand Line': 'céu carregado com nuvens de formas estranhas',
    'Novo Mundo': 'tempestade ao longe e mar vermelho de pôr do sol',
    'Ilha dos Homens-Peixe': 'fundo do mar, com bolhas e luz azul filtrada',
    'Ilhas do Céu': 'mar de nuvens brancas sob céu muito azul',
    'Portal do Inferno': 'penumbra com névoa cor de brasa',
    'Inferno': 'escuridão com brilho de lava'
  });

  const CLASS_LOOK = Object.freeze({
    capitao: 'postura de quem comanda, casaco comprido sobre os ombros', combatente: 'corpo treinado e postura de luta',
    artilheiro: 'mãos sujas de pólvora e pavio no cinto', navegador: 'bússola na mão e mapa enrolado debaixo do braço',
    inventor: 'óculos de proteção na testa e chave de boca na mão', carpinteiro: 'martelo no cinto e serragem na roupa',
    cozinheiro: 'avental, mangas dobradas e concha na mão', medico: 'bolsa de remédios a tiracolo',
    timoneiro: 'mãos calejadas de corda e roda de leme atrás', vigia: 'luneta na mão e olhos semicerrados',
    musico: 'instrumento de corda nas costas', especialista: 'bolsos cheios de anotações e olhar de quem investiga'
  });

  /** Onde cada ofício vive. Quem não tem lugar próprio aparece na rua ou no convés da própria cultura. */
  const CLASS_PLACE = Object.freeze({
    capitao: 'convés de navio', artilheiro: 'convés de canhões', navegador: 'mesa cheia de cartas náuticas', inventor: 'oficina bagunçada',
    carpinteiro: 'estaleiro com casco em obra', cozinheiro: 'cozinha com panelas no fogo', medico: 'botica com prateleiras de frascos',
    timoneiro: 'popa de navio', vigia: 'cesto da gávea', musico: 'palco de taverna', especialista: 'sala de estudo com pilhas de papel'
  });

  const SUBCLASS_LOOK = Object.freeze({
    'Espadachim': 'espada embainhada na cintura', 'Atirador': 'mosquete apoiado no ombro', 'Arqueiro': 'arco nas costas',
    'Lutador': 'punhos enfaixados', 'Brutamontes': 'corpo enorme e clava apoiada no chão', 'Duelista': 'florete na mão e pose elegante',
    'Arcano': 'luz fraca em volta das mãos'
  });

  /** O gênio da pessoa (o mesmo que decide o que ela faz a bordo) vira rosto e pose. */
  const TEMPER_LOOK = Object.freeze({
    prudente: 'olhar atento, braços cruzados', impulsivo: 'corpo inclinado para a frente, sorriso de quem já decidiu',
    generoso: 'sorriso aberto, mão estendida', orgulhoso: 'queixo erguido, mão na cintura',
    curioso: 'olhos bem abertos, cabeça inclinada', leal: 'olhar firme e calmo, mão no peito',
    reservado: 'meio de lado, expressão fechada', brincalhao: 'riso torto e uma sobrancelha erguida'
  });

  // Traços de quem é gerado pelo jogo: a identidade escolhe sempre os mesmos.
  const TRAITS = Object.freeze([
    ['pele clara com sardas', 'pele parda', 'pele negra', 'pele morena de sol', 'pele oliva', 'pele negra clara'],
    ['cabelo curto e espetado', 'cabelo comprido preso em rabo', 'cabelo crespo volumoso', 'tranças finas', 'cabelo ondulado na altura do ombro', 'cabelo raspado dos lados'],
    ['preto', 'castanho', 'ruivo', 'loiro queimado de sol', 'azul-escuro', 'verde-musgo'],
    ['rosto redondo', 'rosto fino e comprido', 'queixo largo', 'nariz grande e marcante', 'maçãs do rosto altas'],
    ['uma cicatriz na sobrancelha', 'um brinco de argola', 'um dente de ouro', 'uma pinta no queixo', 'uma tatuagem de âncora no braço', 'nenhum enfeite']
  ]);

  const FRUIT_SHAPE = Object.freeze(['melão', 'pera', 'cacho de uvas', 'abacaxi', 'maçã', 'banana', 'carambola', 'romã', 'pinha', 'caju']);
  const FRUIT_COLOR = Object.freeze(['roxa', 'laranja', 'azul-clara', 'verde', 'vermelha', 'amarela', 'preta com veios dourados', 'branca', 'rosa']);
  const FLAG_COLOR = Object.freeze(['pano azul-escuro', 'pano vermelho', 'pano preto', 'pano branco encardido', 'pano verde', 'pano cor de vinho']);

  const SLOT_LOOK = Object.freeze({ arma: 'arma', defesa: 'peça de proteção', acessorio: 'acessório', consumivel: 'frasco ou mantimento' });

  const normal = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const lookOf = (table, text) => table[Object.keys(table).find(k => String(text || '').startsWith(k))] || null;
  const sentence = (parts) => parts.filter(Boolean).join(', ') + '.';

  /** Tira nome próprio, obra e o que está entre parênteses: o pedido leva só o que se vê. */
  function withoutNames(text, name) {
    const words = String(name || '').split(/\s+/).filter(w => w.length > 2 && /^\p{Lu}/u.test(w));
    return words.reduce((t, w) => t.split(w).join(''), String(text || '').replace(/\s*\([^)]*\)/g, '')).replace(/\s+/g, ' ').replace(/^[\s,.:;]+/, '').trim();
  }

  function personAppearance(subject) {
    const p = subject.data;
    const age = Number(p.age) || 0;
    const who = p.gender === 'f' ? 'mulher' : p.gender === 'm' ? 'homem' : 'pessoa';
    const group = { crianca: 'criança', idoso: 'pessoa idosa' }[p.ageGroup];
    const body = (group || who) + (age ? ` de ${age} anos` : '');
    const sea = SEA_LOOK[p.sea] || SEA_LOOK[p.regionBase] || SEA_LOOK[state.currentIsland && state.currentIsland.sea] || SEA_LOOK['East Blue'];
    const place = CLASS_PLACE[p.classId] || (lookOf(CULTURE_LOOK, p.culture) || [])[1] || (p.isCaptain ? CLASS_PLACE.capitao : 'rua de vila de pescadores');
    const scene = ` Fundo: ${place}, ${sea}.`;
    if (p.isCaptain) {
      return sentence([body, p.raceLook, withoutNames(p.description, subject.name).replace(/\.$/, ''), CLASS_LOOK[p.classId], SUBCLASS_LOOK[p.subclass], 'postura de quem comanda um navio']) + scene;
    }
    const culture = lookOf(CULTURE_LOOK, p.culture);
    const known = p.origin === 'Canônico' || p.origin === 'Original';
    // Quem já tem história escrita não ganha cabelo nem marca inventados: vale o que o banco diz.
    const own = known
      ? [p.bodyNote, withoutNames(p.role, subject.name).replace(/\.$/, '')]
      : TRAITS.map((list, i) => (i === 2 ? 'cor do cabelo: ' : '') + list[parseInt(illustrationHash(subject.key + '|' + i), 36) % list.length]);
    const temper = TEMPER_LOOK[crewTemperament(p).id];
    const work = p.profession ? 'roupa de trabalho de ' + p.profession : CLASS_LOOK[p.classId] || (p.role ? 'roupa de ' + normal(withoutNames(p.role, subject.name)) : '');
    return sentence([body, ...own, known ? CLASS_LOOK[p.classId] : work, SUBCLASS_LOOK[p.subclass], culture && culture[0], temper]) + scene;
  }

  function islandAppearance(subject) {
    const m = subject.data;
    const culture = lookOf(CULTURE_LOOK, m.culture);
    // A primeira frase do registro da ilha descreve o relevo; o resto é história e não se desenha.
    // Quem foi desenhado antes de o texto do mundo chegar traz o campo vazio: vale o registro do atlas.
    const story = m.background || (UVP_SLICES.findIsland(m.code) || {}).background;
    const land = withoutNames(String(story || '').split(/(?<=\.)\s/)[0], subject.name).replace(/^(é|está)\s/i, '').replace(/\.$/, '');
    const type = { marinha: 'posto naval com torre branca', qg_marinha: 'grande quartel naval branco sobre o porto', sem_lei: 'porto improvisado de tábuas e lona', hostil: 'costa vigiada com paliçadas', aliada: 'porto acolhedor com bandeirolas', qg_faccao: 'casarão fortificado no alto' }[m.islandType];
    return sentence(['Ilha', land && ('com relevo assim: ' + land), type, culture && culture[1]]) + ` Céu e luz: ${SEA_LOOK[m.sea] || SEA_LOOK['East Blue']}.`;
  }

  /** Tira as frases que citam um código interno (SYS-007): sem ele a frase fica quebrada e nada diz ao desenho. */
  const withoutCodes = text => String(text || '').split(/(?<=[.;!?])\s+/).filter(s => !/\b[A-Z]{2,5}-\d+\b/.test(s)).join(' ');

  function itemAppearance(subject) {
    const it = subject.data;
    const sys = POWER_SYSTEMS_12.find(x => x.id === it.system);
    // O catálogo de poderes diz a obra; a cultura correspondente tem a mesma obra entre parênteses.
    const culture = sys ? lookOf(CULTURE_LOOK, CULTURES.find(c => c.includes('(' + sys.universe.split(' ')[0]))) : null;
    const pick = (i, list) => list[parseInt(illustrationHash(subject.key + '|' + i), 36) % list.length];
    const fruit = subject.mark === 'fruta' ? `fruta estranha coberta de espirais, com cabo torcido, em formato de ${pick(0, FRUIT_SHAPE)}, cor ${pick(1, FRUIT_COLOR)}` : '';
    return sentence([fruit || subject.name, !fruit && (SLOT_LOOK[it.slot] || normal(it.kind)), withoutNames(withoutCodes(it.bg), it.owner).replace(/\.$/, ''), culture && ('com feitio de quem usa ' + culture[0])]);
  }

  /** Todo nome de gente que o jogo conhece, do mais comprido ao mais curto. */
  const peopleNames = () => [...NPC_BANK, ...state.npcs, ...state.crew, { name: state.meta.captainName }]
    .map(p => p && p.name).filter(n => n && n.length > 3).sort((a, b) => b.length - a.length);

  /** Tipos descritos por um texto público: cena, criatura, poder, navio e bandeira. Nome de gente vira "alguém". */
  function toldAppearance(subject) {
    const { look, sea } = subject.data;
    const plain = peopleNames().reduce((t, n) => t.split(n).join('alguém'), withoutNames(withoutCodes(look) || subject.name, ''));
    const text = plain.slice(0, 420).replace(/\s+\S*$/, plain.length > 420 ? '' : '$&').replace(/[.\s]+$/, '');
    const light = sea && SEA_LOOK[sea] ? ` Luz e clima: ${SEA_LOOK[sea]}.` : '';
    const lead = {
      criatura: `Criatura: ${normal(subject.name)}. O que se conta dela: ${text}.`,
      poder: `Efeito do poder: ${text}.`,
      navio: `Navio pirata: ${text}.`,
      bandeira: `Bandeira de ${FLAG_COLOR[parseInt(illustrationHash(subject.key), 36) % FLAG_COLOR.length]}, com um símbolo simples que lembre esta ideia: ${text}.`,
      cena: `Lugar e momento: ${text}.`
    }[subject.kind];
    return lead + light;
  }

  /** Texto que fala de criança, ou de alguém do jogo que é criança, pede os cuidados de criança. */
  function toldMinor(look) {
    const text = String(look || '');
    return /crian[çc]|menin[oa]|garot[oa]|adolescente|beb[êe]/i.test(text)
      || [...NPC_BANK, ...state.npcs, ...state.crew].some(p => p && p.name && isMinor(p) && text.includes(p.name));
  }

  const isMinor = (p) => (Number(p.age) > 0 && Number(p.age) < 18) || p.ageGroup === 'crianca';

  /** A ficha que vai ao servidor. O nome próprio só entra na identidade, que o servidor não repassa. */
  function fichaOf(subject) {
    const kept = findInAcervo(subject);
    const written = kept && kept.appearance;
    const describe = { pessoa: personAppearance, ilha: islandAppearance, item: itemAppearance }[subject.kind] || toldAppearance;
    const appearance = written || describe(subject);
    const p = subject.data;
    return {
      kind: subject.kind, key: subject.key, appearance: appearance.charAt(0).toUpperCase() + appearance.slice(1, 700),
      minor: subject.kind === 'pessoa' ? isMinor(p) : ILLUSTRATION_TOLD.includes(subject.kind) && toldMinor(p.look)
    };
  }

  // ---------- Acervo do repositório ----------

  /** "tipo:nome" e "tipo:#código" → {src, appearance}. Vazio até a lista chegar, ou para sempre se não houver lista. */
  const acervo = new Map();
  let acervoReady = null;

  function loadAcervo() {
    if (!acervoReady) {
      acervoReady = fetch('/assets/img/indice.json')
        .then(r => (r.ok && /json/.test(r.headers.get('content-type') || '') ? r.json() : []))
        .then(list => list.forEach(e => {
          // Nome ou código repetido: fica a primeira ficha que já tem imagem.
          for (const key of [e.kind + ':' + normal(e.name), e.id && e.kind + ':#' + e.id].filter(Boolean)) {
            const before = acervo.get(key);
            if (!before || (e.src && !before.src)) acervo.set(key, e);
          }
        }))
        .catch(err => window.UVP.diag.log('imagens:acervo', err));
    }
    return acervoReady;
  }

  /**
   * A ficha do acervo para o que vai na tela, ou undefined. Criatura, poder e bandeira são achados pelo código
   * do códex, que não muda quando o nome muda; sem ele, vale o nome. Fruta também pode estar no lote de poderes.
   */
  function findInAcervo(subject) {
    const code = subject.data && subject.data.id;
    const found = (subject.mark === 'fruta' ? ['item', 'poder'] : [subject.kind])
      .flatMap(kind => [code && acervo.get(kind + ':#' + code), acervo.get(kind + ':' + normal(subject.name))])
      .filter(Boolean);
    return found.find(e => e.src) || found[0];
  }

  // ---------- Imagens guardadas neste aparelho ----------

  let dbReady = null;

  /** O banco das imagens, ou null quando o navegador não deixa guardar (a imagem vale só nesta visita). */
  function openDb() {
    if (!dbReady) {
      dbReady = new Promise(resolve => {
        const fail = (err) => { window.UVP.diag.log('imagens:banco', err); resolve(null); };
        try {
          const req = indexedDB.open(DB_NAME, 1);
          req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE, { keyPath: 'key' }).createIndex('seenAt', 'seenAt');
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => fail(req.error);
        } catch (err) { fail(err); }
      });
    }
    return dbReady;
  }

  async function withStore(work) {
    const db = await openDb();
    if (!db) return null;
    return new Promise(resolve => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      const out = work(tx.objectStore(DB_STORE));
      tx.oncomplete = () => resolve(out && 'result' in out ? out.result || null : null);
      tx.onabort = tx.onerror = () => { window.UVP.diag.log('imagens:banco', tx.error); resolve(null); };
    });
  }

  const readKept = (key) => withStore(store => {
    const req = store.get(key);
    req.onsuccess = () => { if (req.result) store.put(Object.assign(req.result, { seenAt: Date.now() })); };
    return req;
  });

  const keep = (row) => withStore(store => {
    store.put(Object.assign({ seenAt: Date.now() }, row));
    const count = store.count();
    count.onsuccess = () => {
      let extra = count.result - DB_MAX;
      if (extra <= 0) return;
      store.index('seenAt').openCursor().onsuccess = (ev) => {
        const cur = ev.target.result;
        if (cur && extra-- > 0) { cur.delete(); cur.continue(); }
      };
    };
  });

  /** Reduz ao tamanho da tela: a imagem do servidor tem 1K e pesaria dez vezes mais no aparelho. */
  async function shrink(blob, kind) {
    const [w, h] = sizeOf(kind);
    const bmp = await createImageBitmap(blob);
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const scale = Math.max(w / bmp.width, h / bmp.height);
    canvas.getContext('2d').drawImage(bmp, (w - bmp.width * scale) / 2, (h - bmp.height * scale) / 2, bmp.width * scale, bmp.height * scale);
    const as = (type) => new Promise(resolve => canvas.toBlob(resolve, type, 0.82));
    const webp = await as('image/webp');
    // Navegador que não grava WebP devolve PNG, bem mais pesado.
    return webp && webp.type === 'image/webp' ? webp : as('image/jpeg');
  }

  // ---------- Pedido ao Antigravity pelo GitHub ----------

  /** O arquivo sai da identidade, da ficha e da versão: pedido igual aponta sempre para a mesma imagem. */
  function orderOf(subject, variant) {
    const f = fichaOf(subject);
    const mark = `${f.key}|${f.appearance}|${variant}`;
    const file = `${f.kind}-${illustrationHash(mark)}-${illustrationHash('ficha|' + mark)}.webp`;
    const text = [
      `Pedido de imagem do jogo, repositório ${ORDER_REPO}. Siga a seção 8 do GEMINI.md da main.`,
      '', `arquivo: ${file}`, `branch: ${ORDER_BRANCH}`, `tipo: ${f.kind}`, `tamanho: ${sizeOf(f.kind).join('x')}`,
      `menor de idade: ${f.minor ? 'sim' : 'não'}`, `aparência: ${f.appearance}`
    ].join('\n');
    const link = `https://github.com/${ORDER_REPO}/issues/new?title=${encodeURIComponent('Imagem: ' + file)}&body=${encodeURIComponent(text)}`;
    return { file, text, link };
  }

  /** Imagem pedida → hora da última busca, para não insistir no GitHub. */
  const askedAt = new Map();

  /** Busca a imagem pedida. Enquanto não chegar, o pedido continua anotado no aparelho. */
  async function fetchOrder(subject, row) {
    const { key } = subject;
    if (Date.now() - (askedAt.get(key) || 0) < ORDER_WAIT_MS) return;
    askedAt.set(key, Date.now());
    try {
      const resp = await fetch(`https://raw.githubusercontent.com/${ORDER_REPO}/${ORDER_BRANCH}/${row.order}`);
      if (!resp.ok) return;
      const blob = await shrink(await resp.blob(), subject.kind);
      // Guarda antes de mostrar: imagem na tela já está no aparelho, mesmo se a página fechar logo.
      await keep({ key, blob, variant: row.orderVariant });
      setImage(key, { state: 'pronta', src: URL.createObjectURL(blob), variant: row.orderVariant, from: 'aparelho', order: '' });
    } catch (err) {
      // Sem internet ou arquivo quebrado: tenta de novo na próxima vez.
      window.UVP.diag.log('imagens:pedido', err);
    }
  }

  /** Anota o pedido. A imagem que já existe continua na tela até a nova chegar. */
  async function placeOrder(subject, variant) {
    const { key } = subject;
    const { file } = orderOf(subject, variant);
    const row = Object.assign({ variant: 0 }, await readKept(key), { key, order: file, orderVariant: variant });
    askedAt.set(key, Date.now());
    setImage(key, { state: images.get(key).src ? 'pronta' : 'pedida', order: file, orderVariant: variant });
    await keep(row);
  }

  // ---------- Estado de cada imagem nesta visita ----------

  /** Identidade → {src, variant, from, state, order, orderVariant}. state: 'procurando' | 'pronta' | 'faltando' | 'pedida' | 'fila' | 'desenhando' | 'recusada' | 'falhou'. */
  const images = new Map();
  const queue = [];
  let working = false;
  /** Resposta do servidor: null antes de perguntar. */
  let server = null;
  let openKey = '';

  const readySrc = (key) => (images.get(key) || {}).src || '';
  const each = (key, fn) => document.querySelectorAll(`img[data-ilu="${CSS.escape(key)}"]`).forEach(fn);

  function setImage(key, patch) {
    const now = Object.assign(images.get(key) || { src: '', variant: 0, from: '' }, patch);
    images.set(key, now);
    each(key, img => {
      if (now.src && img.getAttribute('src') !== now.src) img.src = now.src;
      img.classList.toggle('ilu-desenhando', now.state === 'desenhando' || now.state === 'fila');
      const button = img.closest('.ilu-botao');
      if (button) {
        button.classList.toggle('ilu-pronta', Boolean(now.src));
        button.classList.toggle('ilu-pedida', Boolean(now.order));
      }
    });
    if (now.src) document.querySelectorAll(`[data-ilu-rotulo="${CSS.escape(key)}"]`).forEach(b => { b.textContent = 'Ver imagem'; });
    if (openKey === key) paintViewer();
  }

  /** O selo "Gerar" fica sempre à vista; só some quando a cota acaba (aqui) ou nas preferências (03). */
  const showOffer = () => document.body.classList.toggle('ilu-acabou', Boolean(server && server.available && server.remaining === 0));

  function codeHeader() {
    const code = localStorage.getItem(CODE_KEY);
    return code ? { 'X-Codigo': code } : {};
  }

  let asking = null;

  /** Várias imagens entram na tela juntas: todas esperam a mesma pergunta ao servidor. */
  async function askServer() {
    if (server) return server;
    if (!asking) {
      asking = fetch(IMAGE_API + '/status', { headers: codeHeader() })
        .then(r => (r.ok ? r.json() : { available: false }))
        .catch(() => ({ available: false }));
    }
    server = await asking;
    asking = null;
    showOffer();
    return server;
  }

  /** Procura no acervo e no aparelho. Só depois disso se sabe se falta desenhar. */
  async function look(subject) {
    const { key } = subject;
    if (images.has(key)) return images.get(key);
    setImage(key, { state: 'procurando' });
    await loadAcervo();
    const kept = findInAcervo(subject);
    if (kept && kept.src) setImage(key, { state: 'pronta', src: kept.src, from: 'acervo' });
    else {
      await lookKept(subject);
    }
    return images.get(key);
  }

  /** O que está neste aparelho: a imagem, ou o pedido que ainda não voltou. */
  async function lookKept(subject) {
    const { key } = subject;
    const row = (await readKept(key)) || {};
    const order = { order: row.order || '', orderVariant: row.orderVariant || 0 };
    if (row.blob) setImage(key, { state: 'pronta', src: URL.createObjectURL(row.blob), variant: row.variant, from: 'aparelho', ...order });
    else setImage(key, { state: row.order ? 'pedida' : 'faltando', ...order });
    if (row.order) await fetchOrder(subject, row);
  }

  async function lookRumor(subject) {
    if (!images.has(subject.key)) await lookKept(subject);
  }

  /** Procura de novo as imagens pedidas: ao voltar para o jogo e ao abrir a janela. */
  function recheckOrders() {
    images.forEach((img, key) => {
      const subject = ILLUSTRATION_SUBJECTS.get(key);
      if (img.order && subject) void fetchOrder(subject, img);
    });
  }

  function enqueue(subject, variant) {
    if (queue.some(q => q.subject.key === subject.key)) return;
    queue.push({ subject, variant });
    setImage(subject.key, { state: 'fila' });
    void work();
  }

  async function work() {
    if (working) return;
    working = true;
    while (queue.length) {
      const job = queue.shift();
      await draw(job.subject, job.variant);
    }
    working = false;
  }

  async function draw(subject, variant) {
    const { key } = subject;
    const before = images.get(key);
    const back = (state, why = '') => setImage(key, { state: before.src ? 'pronta' : state, why });
    setImage(key, { state: 'desenhando', why: '' });
    try {
      let resp;
      for (let i = 0; i < BUSY_TRIES; i++) {
        resp = await fetch(IMAGE_API, { method: 'POST', headers: { 'Content-Type': 'application/json', ...codeHeader() }, body: JSON.stringify({ ...fichaOf(subject), variant }) });
        if (resp.status !== 503) break;
        await new Promise(r => setTimeout(r, BUSY_WAIT_MS));
      }
      if (resp.ok) {
        const blob = await shrink(await resp.blob(), subject.kind);
        if (server.remaining !== null && resp.headers.get('X-Ilustracao-Guardada') === 'nao') server.remaining = Math.max(0, server.remaining - 1);
        await keep({ key, blob, variant });
        setImage(key, { state: 'pronta', src: URL.createObjectURL(blob), variant, from: 'aparelho' });
        return;
      }
      const why = String((await resp.json().catch(() => ({}))).error || '');
      if (resp.status === 429) {
        // Acabou a cota do dia: o resto da fila volta para a silhueta e o aviso sai uma vez.
        const first = server.remaining !== 0;
        server.remaining = 0;
        showOffer();
        back('faltando');
        queue.splice(0).forEach(q => setImage(q.subject.key, { state: images.get(q.subject.key).src ? 'pronta' : 'faltando' }));
        if (first) showToast(limitText(), 'warn');
        return;
      }
      back(resp.status === 422 ? 'recusada' : 'falhou', resp.status === 422 ? '' : why);
      // Gerador fora do ar, sem conta ou sem cota: o resto da fila teria o mesmo fim.
      if (resp.status !== 422) queue.splice(0).forEach(q => setImage(q.subject.key, { state: images.get(q.subject.key).src ? 'pronta' : 'falhou', why }));
    } catch (err) {
      window.UVP.diag.log('imagens:desenho', err);
      back('falhou');
    }
  }

  // ---------- O que está na tela ----------

  const limitText = () => (server.period === 'mes' ? 'As imagens novas deste mês acabaram. No mês que vem tem mais.' : 'As imagens novas de hoje acabaram. Amanhã tem mais.');

  const canDraw = () => Boolean(server && server.available && server.remaining !== 0);

  /** Sem gerador à mão, o caminho é o pedido pelo GitHub. */
  const needsCode = () => Boolean(server && server.reason === 'sem-codigo');
  const canOrder = () => Boolean(server && !server.available && !needsCode());

  /** Chamado quando a etiqueta entra na área visível: procura e, se puder, desenha. */
  async function onVisible(key) {
    const subject = ILLUSTRATION_SUBJECTS.get(key);
    if (!subject) return;
    await askServer();
    if (subject.rumor) return;
    await look(subject);
    if (!subject.auto || window.UVP_STORE.loadPrefs().images !== 'auto') return;
    if (images.get(key).state === 'faltando' && canDraw()) enqueue(subject, 0);
  }

  function watchScreen() {
    const seen = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      seen.unobserve(e.target);
      void onVisible(e.target.dataset.ilu);
    }), { rootMargin: '120px' });
    const scan = (root) => {
      if (root.nodeType !== 1) return;
      if (root.matches('img[data-ilu]')) seen.observe(root);
      root.querySelectorAll('img[data-ilu]').forEach(img => seen.observe(img));
    };
    scan(document.body);
    new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(scan))).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) recheckOrders(); });
    document.addEventListener('click', ev => {
      const opener = ev.target.closest('[data-ilu-abrir]');
      if (!opener) return;
      ev.preventDefault();
      void openViewer(opener.getAttribute('data-ilu-abrir'));
    });
  }

  // ---------- A janela da imagem ----------

  const STATE_TEXT = Object.freeze({
    procurando: 'Procurando a imagem...', fila: 'Na fila para gerar...', desenhando: 'Gerando. Pode levar um ou dois minutos; dá para fechar e seguir jogando.',
    pedida: 'Imagem pedida. Quando o Antigravity terminar, ela aparece aqui.',
    recusada: 'O gerador não quis desenhar esta ficha. Fica a silhueta.', falhou: 'Não deu para desenhar agora. Tente de novo mais tarde.'
  });

  function paintViewer() {
    const host = document.getElementById('ilu-janela');
    const subject = ILLUSTRATION_SUBJECTS.get(openKey);
    if (!host || !subject) { openKey = ''; return; }
    const img = images.get(openKey) || { state: 'procurando', src: '', variant: 0 };
    const busy = img.state === 'fila' || img.state === 'desenhando' || img.state === 'procurando';
    const never = window.UVP_STORE.loadPrefs().images === 'nunca';
    let note = img.why || STATE_TEXT[img.state] || '';
    if (!note && subject.rumor && !never) note = 'O capitão só ouviu falar. A imagem sai como ele imagina.';
    else if (!busy && !img.src && !note && never) note = 'As imagens novas estão desligadas em Opções.';
    else if (!busy && !note && server && server.available && server.remaining === 0 && !img.src) note = limitText();
    const offer = !never && !busy && img.from !== 'acervo' && canDraw();
    const askCode = !never && !busy && img.from !== 'acervo' && needsCode();
    if (askCode && !note) note = localStorage.getItem(CODE_KEY) ? 'Este código não confere. Tente de novo.' : 'Para gerar, digite uma vez o código das imagens.';
    const nextVariant = img.order ? img.orderVariant : img.src ? (img.variant || 0) + 1 : 0;
    const order = !never && !busy && img.from !== 'acervo' && canOrder() ? orderOf(subject, nextVariant) : null;
    if (img.order && img.src) note = 'Outra versão foi pedida. Quando o Antigravity terminar, ela troca esta.';
    const left = offer && server.remaining !== null ? `<span class="text-[11px] text-slate-400">Restam ${server.remaining} ${server.period === 'mes' ? 'neste mês' : 'hoje'}.</span>` : '';
    host.innerHTML = `
      ${illustrationImg(subject.kind, subject.data, ILLUSTRATION_WIDE.includes(subject.kind) ? 'w-full aspect-video rounded-xl border border-amber-400/45 object-cover' : 'w-full max-w-sm mx-auto aspect-square rounded-xl border border-amber-400/45 object-cover', { alt: subject.name })}
      <p role="status" class="text-xs text-amber-200">${esc(note)}</p>
      <p class="text-xs text-slate-300 leading-relaxed"><strong class="text-slate-100">O que se vê:</strong> ${esc(fichaOf(subject).appearance)}</p>
      ${offer ? `<div class="flex flex-wrap items-center gap-2"><button type="button" id="ilu-desenhar" class="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs">${img.src ? 'Gerar de novo' : 'Gerar imagem'}</button>${left}</div>` : ''}
      ${askCode ? `<form id="ilu-codigo" class="flex flex-wrap items-end gap-2">
        <label class="text-xs text-slate-300">Código das imagens
          <input name="codigo" type="password" autocomplete="off" required minlength="8" class="mt-1 block w-full rounded-lg bg-slate-950 border border-slate-700 text-slate-100 text-base px-3 py-2"></label>
        <button type="submit" class="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs">Liberar</button>
      </form>` : ''}
      ${order ? `<div class="space-y-2">
        <div class="flex flex-wrap items-center gap-2">
          <a id="ilu-pedir" href="${esc(order.link)}" target="_blank" rel="noopener" class="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs">${img.order ? 'Pedir outra vez no GitHub' : img.src ? 'Gerar de novo pelo GitHub' : 'Gerar pelo GitHub'}</a>
          <button type="button" id="ilu-copiar" class="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 text-xs">Copiar pedido</button>
        </div>
        <p class="text-xs text-slate-400">No GitHub, confirme o envio. Ou copie e cole no Antigravity. O pedido fica público e leva só a descrição.</p>
        <textarea id="ilu-pedido" readonly rows="5" aria-label="Texto do pedido" class="hidden w-full rounded-lg bg-slate-950 border border-slate-700 text-slate-200 text-xs p-2">${esc(order.text)}</textarea>
      </div>` : ''}`;
    const go = document.getElementById('ilu-desenhar');
    if (go) go.onclick = () => enqueue(subject, img.src ? (img.variant || 0) + 1 : img.variant || 0);
    const codeForm = document.getElementById('ilu-codigo');
    if (codeForm) codeForm.onsubmit = async (ev) => {
      ev.preventDefault();
      localStorage.setItem(CODE_KEY, codeForm.elements.codigo.value.trim());
      server = null;
      await askServer();
      // Quem digitou o código queria a imagem: com o certo, ela já começa a sair.
      if (canDraw() && !img.src) enqueue(subject, img.variant || 0);
      paintViewer();
    };
    if (!order) return;
    // O link abre antes de a janela ser redesenhada: por isso a anotação espera o toque terminar.
    document.getElementById('ilu-pedir').onclick = () => { setTimeout(() => void placeOrder(subject, nextVariant), 0); };
    document.getElementById('ilu-copiar').onclick = async () => {
      let copied = true;
      try { await navigator.clipboard.writeText(order.text); } catch (err) { copied = false; window.UVP.diag.log('imagens:copiar', err); }
      await placeOrder(subject, nextVariant);
      if (copied) return showToast('Pedido copiado. Cole no Antigravity.', 'ok');
      // Navegador que não deixa copiar: o texto aparece selecionado para copiar à mão.
      const box = document.getElementById('ilu-pedido');
      if (!box) return;
      box.classList.remove('hidden');
      box.focus();
      box.select();
    };
  }

  async function openViewer(key) {
    const subject = ILLUSTRATION_SUBJECTS.get(key);
    if (!subject) return;
    openKey = key;
    openModal(subject.name, '<div id="ilu-janela" class="space-y-3"></div>');
    paintViewer();
    // De boato, só o que o jogador já pediu: o rosto do acervo não aparece antes do encontro.
    await Promise.all([subject.rumor ? lookRumor(subject) : look(subject), askServer()]);
    paintViewer();
    recheckOrders();
  }

  window.UVP_ILLUSTRATIONS = Object.freeze({ readySrc, fichaOf });

  window.addEventListener('DOMContentLoaded', () => {
    if (typeof IntersectionObserver === 'function' && typeof MutationObserver === 'function') watchScreen();
  });
})();
