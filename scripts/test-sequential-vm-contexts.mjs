#!/usr/bin/env node
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createSequentialTestRunner } from './lib/sequential-test-runner.mjs';

let previousContext;
const { t, finish } = createSequentialTestRunner({
  filters: [],
  stackLines: 5
});

t('drops each sandbox before the following case', () => {
  const sandbox = {};
  vm.createContext(sandbox);
  previousContext = new WeakRef(sandbox);
});

t('allows the previous sandbox to be collected between cases', () => {
  assert.equal(typeof globalThis.gc, 'function', 'run with --expose-gc');
  assert.equal(previousContext.deref(), undefined);
});

assert.deepEqual(await finish(), { passed: 2, total: 2 });
