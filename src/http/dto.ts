import type { Usuario } from '../db/schema.js';
import { isProAtivo } from '../domain/models.js';
import type { StockComAnalise } from '../repositories/stock.repository.js';

export const authResponse = (u: Usuario, token: string) => ({
  id: u.id,
  nome: u.nome,
  email: u.email,
  plano: u.plano,
  isPro: isProAtivo(u),
  dataExpiracaoPlano: u.dataExpiracaoPlano,
  token,
});

/** Free vê só o básico; campos PRO saem como null e proOnly=true (o front usa para o cadeado). */
export function stockResponse({ analise, stock }: StockComAnalise, isPro: boolean) {
  return {
    ticker: stock.ticker,
    nomeEmpresa: stock.nomeEmpresa,
    cotacao: stock.cotacao,
    scoreBuffett: analise.scoreBuffett,
    aprovadoBuffett: analise.aprovadoBuffett,
    roic: stock.roic,
    roe: stock.roe,
    dividaLiquidaEbitda: stock.dividaLiquidaEbitda,
    precoJustoGraham: isPro ? analise.precoJustoGraham : null,
    margemSegurancaGraham: isPro ? analise.margemSegurancaGraham : null,
    aprovadoGraham: isPro ? analise.aprovadoGraham : null,
    precoTetoBazin: isPro ? analise.precoTetoBazin : null,
    aprovadoBazin: isPro ? analise.aprovadoBazin : null,
    rankingGreenblatt: isPro ? analise.rankingGreenblatt : null,
    proOnly: !isPro,
  };
}

export const stockRankingResponse = ({ analise, stock }: StockComAnalise) => ({
  ticker: stock.ticker,
  nomeEmpresa: stock.nomeEmpresa,
  cotacao: stock.cotacao,
  pl: stock.pl,
  pvp: stock.pvp,
  roic: stock.roic,
  roe: stock.roe,
  dividendYield: stock.dividendYield,
  scoreBuffett: analise.scoreBuffett,
  aprovadoBuffett: analise.aprovadoBuffett,
  precoJustoGraham: analise.precoJustoGraham,
  margemSegurancaGraham: analise.margemSegurancaGraham,
  aprovadoGraham: analise.aprovadoGraham,
  precoTetoBazin: analise.precoTetoBazin,
  aprovadoBazin: analise.aprovadoBazin,
  rankingGreenblatt: analise.rankingGreenblatt,
});
