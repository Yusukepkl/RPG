import http from 'http';
import path from 'path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  NOOP_VITE_CLIENT_SOURCE,
  buildViteDevServerOptions,
  isHmrDisabled,
} from './src/server/viteDevShim';
import { createApiApp } from './src/server/apiApp';

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = createApiApp();

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    if (isHmrDisabled(process.env)) {
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(NOOP_VITE_CLIENT_SOURCE);
      });
    }
    const vite = await createViteServer(buildViteDevServerOptions(process.env, httpServer));
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
