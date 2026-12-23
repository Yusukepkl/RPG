// Guarda de escrita fora de transação (só para testes).
//
// Troca o `state` global do jogo (carregado num contexto `vm`) por um Proxy
// profundo. Toda escrita (set, delete, push, splice...) feita enquanto
// `UVP_TRANSACTION_ENGINE.isInTransaction()` é falso vira um registro com o
// caminho escrito e a pilha de chamadas. Leitura continua livre.
//
// Uso:
//   const guard = installTxWriteGuard(vm, sb);
//   guard.reset(); fazerAlgo(); const fora = guard.writes();
//   guard.uninstall();
import vmMod from 'node:vm';

/**
 * Instala o guarda no contexto `sb` (o objeto passado a vm.createContext).
 * @param {typeof vmMod} vm módulo node:vm
 * @param {object} sb contexto do jogo
 * @param {{ ignore?: RegExp[], strict?: boolean }} [opts] caminhos a ignorar; strict conta também
 *   as escritas feitas dentro de transação (desenho não pode abrir transação).
 */
export function installTxWriteGuard(vm, sb, opts = {}) {
  const ignore = opts.ignore || [];
  const records = [];
  const cache = new WeakMap();
  let armed = true;
  const raw = vm.runInContext('state', sb);

  const inTx = () => {
    const eng = sb.window.UVP_TRANSACTION_ENGINE;
    return Boolean(eng && eng.isInTransaction());
  };
  const note = (path, op) => {
    if (!armed || (!opts.strict && inTx())) return;
    if (ignore.some(rx => rx.test(path))) return;
    const stack = String(new Error().stack || '')
      .split('\n')
      .slice(2)
      .filter(l => /js\/\d\d-[\w-]+\.js/.test(l))
      .slice(0, 6)
      .map(l => l.trim());
    records.push({ path, op, stack });
  };
  const wrap = (obj, path) => {
    if (!obj || typeof obj !== 'object') return obj;
    if (cache.has(obj)) return cache.get(obj).proxy;
    const proxy = new Proxy(obj, {
      get(t, k, r) {
        const v = Reflect.get(t, k, r);
        if (typeof k === 'symbol') return v;
        return wrap(v, path + '.' + String(k));
      },
      set(t, k, v) {
        if (typeof k !== 'symbol' && t[k] !== v) note(path + '.' + String(k), 'set');
        return Reflect.set(t, k, v);
      },
      deleteProperty(t, k) {
        if (typeof k !== 'symbol' && k in t) note(path + '.' + String(k), 'delete');
        return Reflect.deleteProperty(t, k);
      }
    });
    cache.set(obj, { proxy });
    return proxy;
  };

  sb.__uvpGuardedState = wrap(raw, 'state');
  vm.runInContext('state = __uvpGuardedState', sb);

  return {
    reset() { records.length = 0; },
    writes() { return records.slice(); },
    pause() { armed = false; },
    resume() { armed = true; },
    uninstall() { sb.__uvpRawState = raw; vm.runInContext('state = __uvpRawState', sb); }
  };
}

/**
 * Agrupa registros por caminho (com índices numéricos trocados por [n]) e
 * pela primeira linha de pilha, para relatório legível.
 */
export function summarizeWrites(records) {
  const map = new Map();
  for (const r of records) {
    const p = r.path.replace(/\.\d+(?=\.|$)/g, '[n]');
    const where = r.stack[0] || '(sem pilha do jogo)';
    const key = p + ' @ ' + where;
    map.set(key, (map.get(key) || 0) + 1);
  }
  return [...map.entries()].map(([k, n]) => `${n}x ${k}`);
}
