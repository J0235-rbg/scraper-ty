import { bigint, boolean, integer, numeric, pgTable, timestamp, unique, varchar } from 'drizzle-orm/pg-core';

/**
 * Mapeamento 1:1 das tabelas que o Hibernate (ddl-auto=update) já criou no Supabase:
 * mesmos nomes de tabela/coluna, então dá para apontar este app para o banco existente.
 */
const n2 = (nome: string) => numeric(nome, { precision: 10, scale: 2, mode: 'number' });
const ts = (nome: string) => timestamp(nome, { precision: 6 });

export const stocks = pgTable('stocks', {
  ticker: varchar('ticker', { length: 10 }).primaryKey(),
  nomeEmpresa: varchar('nome_empresa', { length: 255 }),
  cotacao: n2('cotacao'),
  pl: n2('pl'),
  pvp: n2('pvp'),
  psr: n2('psr'),
  dividendYield: n2('dividend_yield'),
  roic: n2('roic'),
  roe: n2('roe'),
  margemLiquida: n2('margem_liquida'),
  // (a coluna mantém o typo "ebtida" do Java para continuar compatível com o banco atual)
  dividaLiquidaEbitda: n2('divida_liquida_ebtida'),
  liquidezCorrente: n2('liquidez_corrente'),
  lpa: n2('lpa'),
  vpa: n2('vpa'),
  liquidez2Meses: numeric('liquidez_2_meses', { precision: 19, scale: 2, mode: 'number' }),
  dataAtualizacao: ts('data_atualizacao'),
});

export const analiseInvestidores = pgTable('analise_investidores', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedByDefaultAsIdentity(),
  acaoTicker: varchar('acao_ticker', { length: 10 })
    .notNull()
    .unique()
    .references(() => stocks.ticker),
  scoreBuffett: integer('score_buffett'),
  aprovadoBuffett: boolean('aprovado_buffett'),
  precoTetoBazin: n2('preco_teto_bazin'),
  aprovadoBazin: boolean('aprovado_bazin'),
  precoJustoGraham: n2('preco_justo_graham'),
  margemSegurancaGraham: n2('margem_seguranca_graham'),
  aprovadoGraham: boolean('aprovado_graham'),
  rankingGreenblatt: integer('ranking_greenblatt'),
  dataCalculo: ts('data_calculo'),
});

export const users = pgTable('users', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedByDefaultAsIdentity(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  nome: varchar('nome', { length: 255 }).notNull(),
  senha: varchar('senha', { length: 255 }).notNull(),
  // varchar (e não enum nativo do Postgres) porque é assim que o Hibernate guarda @Enumerated(STRING)
  plano: varchar('plano', { length: 255 }).notNull().default('Free'),
  dataExpiracaoPlano: ts('data_expiracao_plano'),
  dataCriacao: ts('data_criacao'),
});

export const favoritos = pgTable(
  'favoritos',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedByDefaultAsIdentity(),
    usuarioId: bigint('usuario_id', { mode: 'number' })
      .notNull()
      .references(() => users.id),
    ticker: varchar('ticker', { length: 10 }).notNull(),
    criadoEm: ts('criado_em'),
  },
  (t) => [unique().on(t.usuarioId, t.ticker)],
);

export const webhookEventos = pgTable('webhook_eventos', {
  eventId: varchar('event_id', { length: 255 }).primaryKey(),
  tipoEvento: varchar('tipo_evento', { length: 255 }).notNull(),
  emailUsuario: varchar('email_usuario', { length: 255 }).notNull(),
  processadoEm: ts('processado_em'),
});

export type StockRow = typeof stocks.$inferSelect;
export type AnaliseRow = typeof analiseInvestidores.$inferSelect;
export type Usuario = typeof users.$inferSelect;
