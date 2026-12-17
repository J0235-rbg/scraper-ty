import type { AnaliseResult, StockData } from '../../domain/models.js';
import { dec, setScale } from '../../lib/decimal.js';
import { LIQUIDEZ_MINIMA, type InvestidorStrategy } from './types.js';

// Trava para evitar margens absurdas de ações com VPA distorcido (ex: +5000% de upside)
const MARGEM_MAXIMA_SANIDADE = 300;

const LIMPO: Partial<AnaliseResult> = {
  precoJustoGraham: null,
  margemSegurancaGraham: null,
  aprovadoGraham: false,
};

export class GrahamStrategy implements InvestidorStrategy {
  analisar(stock: StockData): Partial<AnaliseResult> {
    const { lpa, vpa, cotacao, liquidez2Meses } = stock;

    if (!(liquidez2Meses >= LIQUIDEZ_MINIMA && lpa > 0 && vpa > 0 && cotacao > 0)) return { ...LIMPO };

    // Preço justo = raiz(22,5 * LPA * VPA). Como no Java, a raiz é calculada em double.
    const base = dec('22.5').mul(lpa).mul(vpa);
    const precoJusto = dec(Math.sqrt(base.toNumber())).toDecimalPlaces(2);
    if (!precoJusto.gt(0)) return { ...LIMPO };

    const margem = precoJusto.sub(cotacao).div(precoJusto).toDecimalPlaces(4).mul(100).toDecimalPlaces(2);
    if (margem.gt(MARGEM_MAXIMA_SANIDADE)) return { ...LIMPO }; // VPA contabilmente distorcido

    return {
      precoJustoGraham: setScale(precoJusto),
      margemSegurancaGraham: setScale(margem),
      aprovadoGraham: dec(cotacao).lte(precoJusto),
    };
  }
}
