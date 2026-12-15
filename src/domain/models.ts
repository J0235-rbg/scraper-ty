import type { Usuario } from '../db/schema.js';

export type Plano = 'Free' | 'Pro';

/** Dados de uma ação já normalizados (equivalente ao Stock do Java, só que sem JPA). */
export interface StockData {
  ticker: string;
  nomeEmpresa: string | null;
  cotacao: number;
  pl: number;
  pvp: number;
  psr: number;
  dividendYield: number;
  roic: number;
  roe: number;
  margemLiquida: number;
  dividaLiquidaEbitda: number;
  liquidezCorrente: number;
  lpa: number;
  vpa: number;
  liquidez2Meses: number;
  dataAtualizacao: Date;
}

/** Resultado das metodologias (equivalente ao AnaliseInvestidores do Java). */
export interface AnaliseResult {
  scoreBuffett: number | null;
  aprovadoBuffett: boolean | null;
  precoTetoBazin: number | null;
  aprovadoBazin: boolean | null;
  precoJustoGraham: number | null;
  margemSegurancaGraham: number | null;
  aprovadoGraham: boolean | null;
  rankingGreenblatt: number | null;
  dataCalculo: Date;
}

export const analiseVazia = (): AnaliseResult => ({
  scoreBuffett: null,
  aprovadoBuffett: null,
  precoTetoBazin: null,
  aprovadoBazin: null,
  precoJustoGraham: null,
  margemSegurancaGraham: null,
  aprovadoGraham: null,
  rankingGreenblatt: null,
  dataCalculo: new Date(),
});

/** Pro vitalício se não houver data de expiração; senão vale até vencer. */
export function isProAtivo(u: Pick<Usuario, 'plano' | 'dataExpiracaoPlano'>, agora: Date = new Date()): boolean {
  if (u.plano !== 'Pro') return false;
  return u.dataExpiracaoPlano === null || u.dataExpiracaoPlano.getTime() > agora.getTime();
}
