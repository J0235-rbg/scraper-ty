import { drizzle } from 'drizzle-orm/node-postgres';
import type { PgDatabase } from 'drizzle-orm/pg-core';
import pg from 'pg';
import * as schema from './schema.js';

/** Tipo comum aos drivers (node-postgres em produção, PGlite nos testes) e às transações. */
export type Db = PgDatabase<any, typeof schema>;

export function createPool(connectionString: string): pg.Pool {
  // O JDBC com sslmode=require só criptografa (não valida o certificado). O pg trata "require" como
  // verify-full, o que quebra no Supabase; então replicamos o comportamento do JDBC explicitamente.
  const url = new URL(connectionString);
  const sslmode = url.searchParams.get('sslmode');
  url.searchParams.delete('sslmode');
  const ssl = sslmode && sslmode !== 'disable' ? { rejectUnauthorized: sslmode === 'verify-full' || sslmode === 'verify-ca' } : undefined;

  // Mesmos valores do HikariCP do application.properties
  return new pg.Pool({
    connectionString: url.toString(),
    ssl,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 30_000,
    maxLifetimeSeconds: 60,
    keepAlive: true,
    keepAliveInitialDelayMillis: 15_000,
  });
}

export function createDb(pool: pg.Pool): Db {
  return drizzle(pool, { schema });
}
