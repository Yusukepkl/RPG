// Localiza um Chromium headless para as suítes que dirigem o navegador real via CDP.
// Ordem: variável UVP_CHROME_PATH, caminhos conhecidos, pastas de navegadores do
// Playwright e, por fim, binários do sistema no PATH.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const LEGACY_PATH = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';

/**
 * Procura executáveis de Chromium dentro de uma pasta de navegadores do Playwright.
 * @param {string} root pasta que contém subpastas como chromium_headless_shell-1243
 * @returns {string[]} caminhos encontrados, headless shell primeiro
 */
function scanPlaywrightRoot(root) {
  if (!root || !fs.existsSync(root)) return [];
  const shells = [];
  const fulls = [];
  for (const dir of fs.readdirSync(root).sort().reverse()) {
    const base = path.join(root, dir);
    for (const rel of [
      'chrome-headless-shell-linux64/chrome-headless-shell',
      'chrome-linux64/chrome',
      'chrome-linux/chrome',
      'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
      'chrome-win/chrome.exe'
    ]) {
      const candidate = path.join(base, rel);
      if (fs.existsSync(candidate)) {
        (rel.includes('headless-shell') ? shells : fulls).push(candidate);
      }
    }
  }
  return shells.concat(fulls);
}

/**
 * Devolve o caminho de um Chromium utilizável ou null se nenhum for encontrado.
 * @returns {string|null}
 */
export function findChrome() {
  const fromEnv = process.env.UVP_CHROME_PATH || process.env.CHROME_PATH;
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv;
  if (fs.existsSync(LEGACY_PATH)) return LEGACY_PATH;
  const roots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    '/opt/pw-browsers',
    path.join(os.homedir(), '.cache', 'ms-playwright'),
    '/root/.cache/ms-playwright'
  ];
  for (const root of roots) {
    const found = scanPlaywrightRoot(root);
    if (found.length) return found[0];
  }
  for (const bin of ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome']) {
    if (fs.existsSync(bin)) return bin;
  }
  try {
    const out = execFileSync('bash', ['-lc', 'command -v chromium chromium-browser google-chrome 2>/dev/null | head -n1'], { encoding: 'utf8' }).trim();
    if (out) return out;
  } catch (e) {
    return null;
  }
  return null;
}

/**
 * Igual a findChrome, mas falha com mensagem clara quando não há navegador.
 * @returns {string}
 */
export function requireChrome() {
  const found = findChrome();
  if (!found) {
    throw new Error('Chromium não encontrado. Defina UVP_CHROME_PATH com o caminho do executável (ex.: chrome-headless-shell do Playwright).');
  }
  return found;
}
