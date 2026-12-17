import type { AnaliseResult, StockData } from '../../domain/models.js';
import { dec, setScale } from '../../lib/decimal.js';
import { LIQUIDEZ_MINIMA, type InvestidorStrategy } from './types.js';

const DY_MINIMO = 6;
// Acima de 40% ao ano na B3 indica evento não recorrente (amortização/redução de capital)
const DY_MAXIMO_RECORRENTE = 40;

export class BazinStrategy implements InvestidorStrategy {
  analisar(stock: StockData): Partial<AnaliseResult> {
    const { dividendYield: dy, cotacao, liquidez2Meses } = stock;

    const temLiquidez = liquidez2Meses >= LIQUIDEZ_MINIMA;
    const dyValido = dy > 0 && dy <= DY_MAXIMO_RECORRENTE;

    if (!(temLiquidez && dyValido && cotacao > 0)) {
      return { precoTetoBazin: null, aprovadoBazin: false };
    }

    // Dividendo estimado em R$ = cotação * (DY/100)  |  preço teto = dividendo / 0,06
    const dividendoPago = dec(cotacao).mul(dec(dy).div(100).toDecimalPlaces(6));
    const precoTeto = dividendoPago.div('0.06').toDecimalPlaces(2);

    return {
      precoTetoBazin: setScale(precoTeto),
      aprovadoBazin: dy >= DY_MINIMO && dec(cotacao).lte(precoTeto),
    };
  }
}
