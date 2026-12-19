import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import {
  NOOP_VITE_CLIENT_SOURCE,
  buildViteDevServerOptions,
  isHmrDisabled,
} from './viteDevShim';

test('isHmrDisabled detects DISABLE_HMR=true strictly', () => {
  assert.equal(isHmrDisabled({ DISABLE_HMR: 'true' }), true);
  assert.equal(isHmrDisabled({ DISABLE_HMR: 'false' }), false);
  assert.equal(isHmrDisabled({}), false);
});

test('buildViteDevServerOptions disables hmr/ws/watch when DISABLE_HMR=true', () => {
  const dummyServer = http.createServer();
  const opts = buildViteDevServerOptions({ DISABLE_HMR: 'true' }, dummyServer);
  assert.equal(opts.appType, 'spa');
  assert.equal(opts.server?.middlewareMode, true);
  assert.equal(opts.server?.hmr, false);
  assert.equal(opts.server?.ws, false);
  assert.equal(opts.server?.watch, null);
  dummyServer.close();
});

test('buildViteDevServerOptions binds ws.server to httpServer when HMR is enabled', () => {
  const dummyServer = http.createServer();
  const opts = buildViteDevServerOptions({}, dummyServer);
  assert.equal(opts.appType, 'spa');
  assert.equal(opts.server?.middlewareMode, true);
  assert.deepEqual(opts.server?.ws, { server: dummyServer });
  dummyServer.close();
});

test('NOOP_VITE_CLIENT_SOURCE exports all Vite client APIs without opening WebSockets', async () => {
  assert.equal(NOOP_VITE_CLIENT_SOURCE.includes('WebSocket'), false);
  const dataUrl = `data:text/javascript;base64,${Buffer.from(NOOP_VITE_CLIENT_SOURCE).toString('base64')}`;
  const mod = await import(dataUrl);

  assert.equal(typeof mod.updateStyle, 'function');
  assert.equal(typeof mod.removeStyle, 'function');
  assert.equal(typeof mod.injectQuery, 'function');
  assert.equal(typeof mod.createHotContext, 'function');
  assert.equal(typeof mod.ErrorOverlay, 'function');

  assert.equal(mod.injectQuery('/src/App.tsx?foo=1#bar', 'import'), '/src/App.tsx?import&foo=1#bar');
  assert.equal(mod.injectQuery('https://example.com/a.js', 'import'), 'https://example.com/a.js');

  const hot = mod.createHotContext('/src/App.tsx');
  assert.equal(hot.ownerPath, '/src/App.tsx');
  assert.deepEqual(hot.data, {});
  assert.doesNotThrow(() => {
    hot.accept();
    hot.acceptExports();
    hot.dispose();
    hot.prune();
    hot.decline();
    hot.invalidate();
    hot.on('vite:beforeUpdate', () => {});
    hot.off('vite:beforeUpdate', () => {});
    hot.send('custom', {});
  });
});
