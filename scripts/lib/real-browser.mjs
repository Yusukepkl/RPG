// Chromium de verdade para as suítes, pelo protocolo de depuração (CDP), sem dependência no projeto.
import { spawn } from 'node:child_process';
import { findChrome } from './chrome-path.mjs';

const BASE_URL = process.env.UVP_BASE_URL || 'http://localhost:3000';
const pause = ms => new Promise(r => setTimeout(r, ms));

/** Ligação com uma aba: envia comandos e avalia código na página. */
class PageClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    /** Exceções não tratadas da página, em ordem. */
    this.exceptions = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', ev => {
      const msg = JSON.parse(String(ev.data));
      if (msg.method === 'Runtime.exceptionThrown') this.exceptions.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
      const waiting = msg.id && this.pending.get(msg.id);
      if (!waiting) return;
      this.pending.delete(msg.id);
      if (msg.error) waiting.reject(new Error(msg.error.message));
      else waiting.resolve(msg.result);
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error('Erro na página: ' + (res.exceptionDetails.exception?.description || res.exceptionDetails.text));
    return res.result.value;
  }

  async size(width, height, mobile = false) {
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
  }

  /** Abre (ou reabre) o jogo e espera o boot terminar. */
  async openGame() {
    await this.send('Page.navigate', { url: BASE_URL + '/game.html' });
    for (let i = 0; i < 150; i++) {
      await pause(100);
      if (await this.eval(`document.readyState === 'complete' && Boolean(window.UVP_CHARACTER_CREATION) && Boolean(document.querySelector('#tab-jogar *'))`).catch(() => false)) return;
    }
    throw new Error('O jogo não abriu em 15 s');
  }

  /** Tecla de verdade (keydown e keyup), com os modificadores do CDP (2 = Ctrl). */
  async press(key, code, windowsVirtualKeyCode, modifiers = 0) {
    const base = { key, code, windowsVirtualKeyCode, modifiers };
    await this.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  }

  async type(text) {
    for (const ch of text) await this.send('Input.dispatchKeyEvent', { type: 'char', text: ch });
  }
}

/** @returns {Promise<{page: PageClient, close: () => void}>} */
export async function openRealBrowser() {
  const proc = spawn(process.env.UVP_CHROME_PATH || findChrome(), [
    '--headless=new', '--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--remote-debugging-port=0', 'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const endpoint = await new Promise((resolve, reject) => {
    let log = '';
    const timer = setTimeout(() => reject(new Error('O Chromium não abriu: ' + log)), 15000);
    proc.stderr.on('data', chunk => {
      log += chunk;
      const m = /DevTools listening on (ws:\/\/\S+)/.exec(log);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
    proc.once('exit', code => { clearTimeout(timer); reject(new Error(`O Chromium saiu com código ${code}: ${log}`)); });
  });
  const targets = await (await fetch(`http://127.0.0.1:${new URL(endpoint).port}/json/list`)).json();
  const page = new PageClient(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await page.send('Page.enable');
  await page.send('Runtime.enable');
  return { page, close: () => { page.ws.close(); proc.kill('SIGKILL'); } };
}
