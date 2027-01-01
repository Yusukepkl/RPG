export function createSequentialTestRunner({ filters = [], stackLines = 14 } = {}) {
  const cases = [];

  function t(name, fn) {
    if (filters.length && !filters.some(filter => name.startsWith(filter))) return;
    cases.push({ name, fn });
  }

  async function finish() {
    let passed = 0;

    for (const { name, fn } of cases) {
      try {
        await fn();
        passed += 1;
        console.log('PASS:', name);
      } catch (error) {
        console.log('FAIL:', name);
        console.log('  ->', error && error.stack
          ? error.stack.split('\n').slice(0, stackLines).join('\n')
          : error);
      }

      await new Promise(resolve => setImmediate(resolve));
      if (typeof globalThis.gc === 'function') globalThis.gc();
    }

    return { passed, total: cases.length };
  }

  return { t, finish };
}
