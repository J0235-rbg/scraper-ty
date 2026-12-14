import cors from 'cors';
import express, { type ErrorRequestHandler, type Express } from 'express';
import type { Db } from './db/client.js';
import { attachUser, requireAuth } from './http/middleware/auth.js';
import { authRoutes } from './http/routes/auth.routes.js';
import { favoritoRoutes } from './http/routes/favoritos.routes.js';
import { pagamentoRoutes } from './http/routes/pagamentos.routes.js';
import { stockRoutes } from './http/routes/stocks.routes.js';
import { webhookRoutes } from './http/routes/webhooks.routes.js';
import type { Logger } from './lib/logger.js';
import { FavoritoRepository } from './repositories/favorito.repository.js';
import { StockRepository } from './repositories/stock.repository.js';
import { UsuarioRepository } from './repositories/usuario.repository.js';
import { JwtService } from './services/jwt.service.js';
import type { PaymentGateway } from './services/mercadopago.service.js';
import { PagamentoWebhookService } from './services/pagamento-webhook.service.js';
import type { SyncService } from './services/sync.service.js';

export interface AppDeps {
  db: Db;
  log: Logger;
  gateway: PaymentGateway;
  sync: SyncService;
  config: {
    jwtSecret: string;
    syncSecret: string;
    frontendUrl: string;
    paymentWebhookSecret: string;
    mpWebhookSecret: string;
    habilitarUpgradeDev: boolean;
  };
}

export function createApp({ db, log, gateway, sync, config }: AppDeps): Express {
  const usuarios = new UsuarioRepository(db);
  const jwt = new JwtService(config.jwtSecret);
  const webhookService = new PagamentoWebhookService(
    db,
    gateway,
    { paymentWebhookSecret: config.paymentWebhookSecret, mpWebhookSecret: config.mpWebhookSecret },
    log,
  );

  const app = express();
  app.disable('x-powered-by');

  app.use(
    cors({
      origin: [config.frontendUrl.replace(/\/$/, ''), 'http://localhost:5173'],
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Authorization', 'Content-Type', 'X-Sync-Secret'],
      credentials: true,
    }),
  );

  // Webhooks: corpo bruto (HMAC), autenticados pela assinatura. Antes do express.json().
  app.use('/api/webhooks', webhookRoutes(webhookService, log));

  app.use(express.json());
  app.use(attachUser(jwt, usuarios));

  app.use('/api/auth', authRoutes({ usuarios, jwt, habilitarUpgradeDev: config.habilitarUpgradeDev }));
  app.use('/api/favoritos', requireAuth, favoritoRoutes(new FavoritoRepository(db)));
  app.use('/api/pagamentos', requireAuth, pagamentoRoutes(gateway, log));
  app.use('/api/acoes', stockRoutes({ stocks: new StockRepository(db), usuarios, sync, syncSecret: config.syncSecret }));

  app.use((_req, res) => void res.status(404).json({ erro: 'Rota não encontrada.' }));

  const erro: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err?.type === 'entity.parse.failed') return void res.status(400).json({ erro: 'JSON inválido.' });
    log.error({ err }, 'Erro não tratado');
    res.status(500).json({ erro: 'Erro interno do servidor.' });
  };
  app.use(erro);

  return app;
}
