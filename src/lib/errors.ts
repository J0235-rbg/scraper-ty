/** Erro de entrada inválida -> HTTP 400 (equivale ao IllegalArgumentException do Java). */
export class BadRequestError extends Error {}

/** Já existe uma sincronização rodando. */
export class SyncEmAndamentoError extends Error {
  constructor() {
    super('Já existe uma sincronização em andamento.');
  }
}
