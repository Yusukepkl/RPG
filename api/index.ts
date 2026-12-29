// Função da Vercel: atende /api/* com as mesmas rotas do servidor local.
import { createApiApp } from '../src/server/apiApp.js';

export default createApiApp();
