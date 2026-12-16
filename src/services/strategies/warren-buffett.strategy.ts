import type { AnaliseResult, StockData } from '../../domain/models.js';
import { LIQUIDEZ_MINIMA, type InvestidorStrategy } from './types.js';

const entre = (v: number, min: number, max: number) => v >= min && v <= max;

export class WarrenBuffettStrategy implements InvestidorStrategy {
  analisar(stock: StockData): Partial<AnaliseResult> {
    const { liquidez2Meses, lpa, vpa } = stock;

    // Descarta empresas sem liquidez, com prejuízo (LPA <= 0) ou patrimônio líquido negativo (VPA <= 0)
    if (!(liquidez2Meses >= LIQUIDEZ_MINIMA) || lpa <= 0 || vpa <= 0) {
      return { scoreBuffett: 0, aprovadoBuffett: false };
    }

    let score = 0;
    if (entre(stock.roe, 15, 150)) score += 25; // ROE >= 15% (limitado a 150% p/ evitar distorção)
    if (entre(stock.roic, 12, 150)) score += 25; // ROIC >= 12%
    if (entre(stock.dividaLiquidaEbitda, 0, 2.5)) score += 25; // baixo endividamento
    if (entre(stock.margemLiquida, 10, 100)) score += 25; // margem líquida >= 10% (moat)

    return { scoreBuffett: score, aprovadoBuffett: score >= 75 };
  }
}
