import type { AnaliseResult, StockData } from '../../domain/models.js';

/** Cada metodologia devolve apenas os campos que ela calcula. */
export interface InvestidorStrategy {
  analisar(stock: StockData): Partial<AnaliseResult>;
}

export const LIQUIDEZ_MINIMA = 100_000;
