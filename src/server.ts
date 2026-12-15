import 'dotenv/config';
import { createApp } from './app.js';
import { loadEnv, resolveDatabaseUrl } from './config/env.js';
import { createDb, createPool } from './db/client.js';
import { logger } from './lib/logger.js';
import { iniciarAgendador } from './scheduler.js';
import { MercadoPagoService } from './services/mercadopago.service.js';
import { FundamentusScraper } from './services/scraper/fundamentus.scraper.js';
import { defaultStrategies } from './services/strategies/index.js';
import { SyncService } from './services/sync.service.js';

const env = loadEnv();
const pool = createPool(resolveDatabaseUrl(env));
const db = createDb(pool);

const sync = new SyncService(db, new FundamentusScraper(logger), defaultStrategies(), logger);
const gateway = new MercadoPagoService(
  {
    accessToken: env.MP_ACCESS_TOKEN,
    backendUrl: env.APP_BACKEND_URL,
    frontendUrl: env.APP_FRONTEND_URL,
    precoPlanoPro: env.MP_PLANO_PRO_PRECO,
  },
  logger,
);

const app = createApp({
  db,
  log: logger,
  gateway,
  sync,
  config: {
    jwtSecret: env.JWT_SECRET,
    syncSecret: env.SYNC_SECRET_KEY,
    frontendUrl: env.APP_FRONTEND_URL,
    paymentWebhookSecret: env.PAYMENT_WEBHOOK_SECRET,
    mpWebhookSecret: env.MP_WEBHOOK_SECRET,
    habilitarUpgradeDev: env.ENABLE_DEV_UPGRADE,
  },
});

const server = app.listen(env.SERVER_PORT, () => logger.info(`API no ar na porta ${env.SERVER_PORT}`));
const agendador = env.ENABLE_SCHEDULER ? iniciarAgendador(sync, logger) : undefined;
if (env.ENABLE_DEV_UPGRADE) logger.warn('ENABLE_DEV_UPGRADE=true: /api/auth/upgrade-pro libera Pro de graça. Não use em produção.');

const encerrar = () => {
  logger.info('Encerrando...');
  agendador?.parar();
  server.close(() => void pool.end().then(() => process.exit(0)));
};
process.on('SIGINT', encerrar);
process.on('SIGTERM', encerrar);
