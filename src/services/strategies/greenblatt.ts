import type { AnaliseResult, StockData } from '../../domain/models.js';
import { LIQUIDEZ_MINIMA } from './types.js';

export interface ItemAnalisado {
  stock: StockData;
  analise: AnaliseResult;
}

/**
 * Magic Formula (Joel Greenblatt). É global (depende do universo inteiro), por isso não é uma
 * InvestidorStrategy. Rankeia por menor P/L e maior ROIC, soma as posições e ordena pela soma.
 * Array.prototype.sort é estável, como o List.sort do Java, então os desempates são idênticos.
 */
export function calcularRankingGreenblatt(itens: ItemAnalisado[]): void {
  for (const i of itens) i.analise.rankingGreenblatt = null; // limpa posições antigas

  const elegiveis = itens.filter(
    ({ stock: s }) => s.liquidez2Meses >= LIQUIDEZ_MINIMA && s.cotacao >= 1 && s.pl > 0 && s.roic > 0,
  );

  const posicoes = (ordenado: ItemAnalisado[]) => new Map(ordenado.map((i, idx) => [i.stock.ticker, idx + 1]));

  const rankPL = posicoes([...elegiveis].sort((a, b) => a.stock.pl - b.stock.pl)); // mais barato
  const rankRoic = posicoes([...elegiveis].sort((a, b) => b.stock.roic - a.stock.roic)); // mais rentável

  const soma = (i: ItemAnalisado) => rankPL.get(i.stock.ticker)! + rankRoic.get(i.stock.ticker)!;
  [...elegiveis].sort((a, b) => soma(a) - soma(b)).forEach((item, idx) => {
    item.analise.rankingGreenblatt = idx + 1;
  });
}
