#!/usr/bin/env node
// Roda todas as suítes do jogo em sequência: testes do servidor (node:test via tsx)
// e as suítes scripts/test-*.mjs. Sobe o servidor de desenvolvimento na porta 3000
// quando ele ainda não está no ar, porque as suítes de navegador real dependem dele.
//
// Uso: npm test                 (todas)
//      npm test -- block4 evo   (só as suítes cujo nome contém algum dos filtros)
//      npm test -- --parte=2/4  (uma de quatro partes; juntas, elas cobrem todas as suítes, cada uma uma vez)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { findChrome } from './lib/chrome-path.mjs';

const ROOT = process.cwd();
const BASE_URL = process.env.UVP_BASE_URL || 'http://localhost:3000';
const SERVER_TIMEOUT_MS = 90000;
const SUITE_TIMEOUT_MS = 600000;
const SUITE_TIMEOUTS_MS = Object.freeze({
  'test-raca-e-elementos.mjs': 20 * 60 * 1000
});
const part = (process.argv.find(a => a.startsWith('--parte=')) || '').slice(8).split('/').map(Number);
const filters = process.argv.slice(2).filter(a => a && !a.startsWith('--parte='));
const TEST_ENV = {
  ...process.env,
  NODE_OPTIONS: [process.env.NODE_OPTIONS, '--expose-gc'].filter(Boolean).join(' ')
};

/** Argumentos extras exigidos por suítes específicas. */
const SUITE_ARGS = Object.freeze({
  'test-baseline-characterization.mjs': ['verify']
});

function ping(url) {
  return new Promise(resolve => {
    const req = http.get(url, res => { res.resume(); resolve(res.statusCode === 200); });
    req.on('error', () => resolve(false));
    req.setTimeout(3000, () => { req.destroy(); resolve(false); });
  });
}

async function waitForServer(url, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await ping(url)) return true;
    await new Promise(r => setTimeout(r, 500));
  }
  return false;
}

function runProcess(cmd, args, label, timeoutMs) {
  return new Promise(resolve => {
    const started = Date.now();
    const child = spawn(cmd, args, { cwd: ROOT, env: TEST_ENV, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { out += d; });
    const timer = setTimeout(() => { out += '\n[run-all-tests] tempo esgotado, suíte interrompida.'; child.kill('SIGKILL'); }, timeoutMs);
    child.on('close', code => {
      clearTimeout(timer);
      resolve({ label, code, ms: Date.now() - started, out });
    });
  });
}

async function main() {
  const tsxBin = path.join(ROOT, 'node_modules', '.bin', process.platform === 'win32' ? 'tsx.cmd' : 'tsx');
  if (!fs.existsSync(tsxBin)) {
    console.error('Dependências ausentes: rode "npm install" (ou "bun install") antes de "npm test".');
    process.exit(2);
  }

  const chrome = findChrome();
  if (chrome) {
    process.env.UVP_CHROME_PATH = chrome;
    console.log('[run-all-tests] Chromium: ' + chrome);
  } else {
    console.log('[run-all-tests] Chromium não encontrado; as suítes de navegador real vão falhar. Defina UVP_CHROME_PATH.');
  }

  let server = null;
  if (await ping(BASE_URL + '/game.html')) {
    console.log('[run-all-tests] Servidor já está no ar em ' + BASE_URL);
  } else {
    console.log('[run-all-tests] Subindo servidor de desenvolvimento...');
    server = spawn(tsxBin, ['server.ts'], { cwd: ROOT, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
    let serverLog = '';
    server.stdout.on('data', d => { serverLog += d; });
    server.stderr.on('data', d => { serverLog += d; });
    if (!(await waitForServer(BASE_URL + '/game.html', SERVER_TIMEOUT_MS))) {
      console.error('[run-all-tests] Servidor não respondeu em ' + SERVER_TIMEOUT_MS + 'ms.\n' + serverLog);
      server.kill('SIGTERM');
      process.exit(1);
    }
  }

  const suites = [{ label: 'src/server (node:test)', cmd: tsxBin, args: ['--test', ...fs.readdirSync(path.join(ROOT, 'src', 'server')).filter(f => f.endsWith('.test.ts')).map(f => path.join('src', 'server', f))] }];
  fs.readdirSync(path.join(ROOT, 'scripts'))
    .filter(f => /^test-.*\.mjs$/.test(f))
    .sort()
    .forEach(f => suites.push({ label: f, cmd: process.execPath, args: [path.join('scripts', f), ...(SUITE_ARGS[f] || [])] }));

  const wanted = filters.length ? suites.filter(s => filters.some(fl => s.label.includes(fl))) : suites;
  const [nth, of] = part;
  if (part.length > 1 && !(Number.isInteger(nth) && Number.isInteger(of) && nth >= 1 && nth <= of)) { console.error('Use --parte=1/4, com a primeira parte valendo 1.'); process.exit(2); }
  const selected = of ? wanted.filter((_, i) => i % of === nth - 1) : wanted;
  const results = [];
  try {
    if (of) console.log('[run-all-tests] Parte ' + nth + ' de ' + of + ': ' + selected.length + ' de ' + wanted.length + ' suítes.');
    for (const s of selected) {
      process.stdout.write('[run-all-tests] ' + s.label + ' ... ');
      const r = await runProcess(s.cmd, s.args, s.label, SUITE_TIMEOUTS_MS[s.label] || SUITE_TIMEOUT_MS);
      results.push(r);
      console.log(r.code === 0 ? 'ok (' + r.ms + 'ms)' : 'FALHOU (código ' + r.code + ')');
      if (r.code !== 0) console.log(r.out.split('\n').slice(-40).join('\n'));
    }
  } finally {
    if (server) server.kill('SIGTERM');
  }

  const failed = results.filter(r => r.code !== 0);
  console.log('\n[run-all-tests] ' + (results.length - failed.length) + '/' + results.length + ' suítes passaram.');
  if (failed.length) {
    console.log('[run-all-tests] Falharam: ' + failed.map(f => f.label).join(', '));
    process.exit(1);
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
