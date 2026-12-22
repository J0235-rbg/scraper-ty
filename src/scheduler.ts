import cron from 'node-cron';
import { SyncEmAndamentoError } from './lib/errors.js';
import type { Logger } from './lib/logger.js';
import type { SyncService } from './services/sync.service.js';

/** Mesmas duas rotinas do Java: diária às 06:00 e seg-sex às 18:30 (America/Sao_Paulo, pós-fechamento da B3). */
export function iniciarAgendador(sync: SyncService, log: Pick<Logger, 'info' | 'warn' | 'error'>) {
  const rodar = (nome: string) => async () => {
    log.info(`Iniciando sincronização agendada (${nome})...`);
    try {
      await sync.executarSincronizacao();
      log.info(`Sincronização agendada (${nome}) concluída.`);
    } catch (e) {
      if (e instanceof SyncEmAndamentoError) log.warn(`Sincronização (${nome}) ignorada: já existe uma em andamento.`);
      else log.error({ err: e }, `Falha na sincronização agendada (${nome})`);
    }
  };

  const tarefas = [
    cron.schedule('0 6 * * *', rodar('diária 06:00')),
    cron.schedule('30 18 * * 1-5', rodar('pós-fechamento B3'), { timezone: 'America/Sao_Paulo' }),
  ];
  return { parar: () => tarefas.forEach((t) => void t.stop()) };
}
