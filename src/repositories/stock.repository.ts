import { and, asc, desc, eq, gte, isNotNull, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { analiseInvestidores as a, stocks as s, type AnaliseRow, type StockRow } from '../db/schema.js';

export interface StockComAnalise {
  analise: AnaliseRow;
  stock: StockRow;
}

export class StockRepository {
  constructor(private readonly db: Db) {}

  private base() {
    return this.db.select({ analise: a, stock: s }).from(a).innerJoin(s, eq(a.acaoTicker, s.ticker));
  }

  findTopBuffett(limit: number): Promise<StockComAnalise[]> {
    return this.base()
      .where(and(eq(a.aprovadoBuffett, true), gte(s.cotacao, 1)))
      .orderBy(desc(a.scoreBuffett), desc(s.roic))
      .limit(limit);
  }

  /** Ordena pela folga entre o preço teto e a cotação, em percentual do teto. */
  findTopBazin(limit: number): Promise<StockComAnalise[]> {
    return this.base()
      .where(and(eq(a.aprovadoBazin, true), isNotNull(a.precoTetoBazin), gte(s.cotacao, 1)))
      .orderBy(desc(sql`(${a.precoTetoBazin} - ${s.cotacao}) / ${a.precoTetoBazin}`))
      .limit(limit);
  }

  findTopGraham(limit: number): Promise<StockComAnalise[]> {
    return this.base()
      .where(and(eq(a.aprovadoGraham, true), isNotNull(a.margemSegurancaGraham), gte(s.cotacao, 1)))
      .orderBy(desc(a.margemSegurancaGraham))
      .limit(limit);
  }

  findTopGreenblatt(limit: number): Promise<StockComAnalise[]> {
    return this.base().where(isNotNull(a.rankingGreenblatt)).orderBy(asc(a.rankingGreenblatt)).limit(limit);
  }

  async findByTickerIgnoreCase(ticker: string): Promise<StockComAnalise | undefined> {
    const [row] = await this.base()
      .where(sql`upper(${s.ticker}) = upper(${ticker})`)
      .limit(1);
    return row;
  }
}
