import { getTableColumns, sql, type SQL } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { analiseInvestidores, stocks } from '../db/schema.js';
import { analiseVazia, type AnaliseResult, type StockData } from '../domain/models.js';
import { dec, setScale } from '../lib/decimal.js';
import { SyncEmAndamentoError } from '../lib/errors.js';
import type { Logger } from '../lib/logger.js';
import type { FundamentusItem, StockScraper } from './scraper/fundamentus.scraper.js';
import { calcularRankingGreenblatt, type ItemAnalisado } from './strategies/greenblatt.js';
import type { InvestidorStrategy } from './strategies/types.js';

const TAMANHO_LOTE = 200;

/** Cabe em NUMERIC(10,2); valores absurdos viram 0 (como no Java). */
export function normalizarEscala(valor: number | null | undefined): number {
  if (valor === null || valor === undefined) return 0;
  const v = dec(valor);
  return v.abs().gt(99_999_999) ? 0 : setScale(v);
}

/** Liquidez cabe em NUMERIC(19,2). */
export function normalizarLiquidez(valor: number | null | undefined): number {
  return valor === null || valor === undefined || valor < 0 ? 0 : setScale(dec(valor));
}

/** LPA = cotação / P/L e VPA = cotação / P/VP, apenas quando ambos são positivos. */
const dividir = (cotacao: number, indicador: number): number =>
  indicador > 0 && cotacao > 0 ? setScale(dec(cotacao).div(indicador)) : 0;

export function montarStock(item: FundamentusItem, agora: Date = new Date()): StockData {
  const cotacao = normalizarEscala(item.cotacao);
  const pl = normalizarEscala(item.pl);
  const pvp = normalizarEscala(item.pvp);
  return {
    ticker: item.ticker.trim().toUpperCase(),
    nomeEmpresa: null,
    cotacao,
    pl,
    pvp,
    psr: normalizarEscala(item.psr),
    dividendYield: normalizarEscala(item.dividendYield),
    roic: normalizarEscala(item.roic),
    roe: normalizarEscala(item.roe),
    margemLiquida: normalizarEscala(item.margemLiquida),
    liquidezCorrente: normalizarEscala(item.liquidezCorrente),
    dividaLiquidaEbitda: normalizarEscala(item.dividaLiquidaEbitda),
    lpa: dividir(cotacao, pl),
    vpa: dividir(cotacao, pvp),
    liquidez2Meses: normalizarLiquidez(item.liquidez2Meses),
    dataAtualizacao: agora,
  };
}

/** Roda todas as metodologias por ação e, depois, o ranking global da Magic Formula. */
export function analisarUniverso(itens: FundamentusItem[], strategies: InvestidorStrategy[], agora: Date = new Date()): ItemAnalisado[] {
  // Se o mesmo ticker aparecer duas vezes, vale a última ocorrência (o upsert em lote não aceita duplicados).
  const unicos = new Map<string, FundamentusItem>();
  for (const item of itens) {
    const ticker = item.ticker?.trim().toUpperCase();
    if (ticker) unicos.set(ticker, { ...item, ticker });
  }

  const analisados: ItemAnalisado[] = [...unicos.values()].map((item) => {
    const stock = montarStock(item, agora);
    const analise: AnaliseResult = { ...analiseVazia(), dataCalculo: agora };
    for (const strategy of strategies) Object.assign(analise, strategy.analisar(stock));
    return { stock, analise };
  });

  calcularRankingGreenblatt(analisados);
  return analisados;
}

/** SET col = excluded.col para todas as colunas, exceto as listadas em `fora`. */
function atualizarComExcluded(table: typeof stocks | typeof analiseInvestidores, fora: string[]): Record<string, SQL> {
  return Object.fromEntries(
    Object.entries(getTableColumns(table))
      .filter(([chave]) => !fora.includes(chave))
      .map(([chave, coluna]) => [chave, sql.raw(`excluded."${coluna.name}"`)]),
  );
}

const LIMITE_NUMERIC_10_2 = 100_000_000; // NUMERIC(10,2) comporta até 99.999.999,99
const LIMITE_NUMERIC_19_2 = 1e17;

/**
 * O cálculo de LPA/VPA (cotação / indicador) pode estourar NUMERIC(10,2) com indicadores quase
 * zero. No Java isso derrubava a sincronização inteira; aqui o papel inválido é pulado.
 */
export function cabeNoBanco({ stock: s }: ItemAnalisado): boolean {
  const pequenos = [s.cotacao, s.pl, s.pvp, s.psr, s.dividendYield, s.roic, s.roe, s.margemLiquida, s.liquidezCorrente, s.dividaLiquidaEbitda, s.lpa, s.vpa];
  return pequenos.every((v) => Math.abs(v) < LIMITE_NUMERIC_10_2) && Math.abs(s.liquidez2Meses) < LIMITE_NUMERIC_19_2;
}

const lotes = <T>(lista: T[], n: number): T[][] => Array.from({ length: Math.ceil(lista.length / n) }, (_, i) => lista.slice(i * n, (i + 1) * n));

export class SyncService {
  private emAndamento = false;

  constructor(
    private readonly db: Db,
    private readonly scraper: StockScraper,
    private readonly strategies: InvestidorStrategy[],
    private readonly log: Pick<Logger, 'info' | 'warn' | 'error'>,
  ) {}

  /** Coleta, calcula e persiste. Lança se o scraper voltar vazio ou se já houver outra execução. */
  async executarSincronizacao(): Promise<{ total: number }> {
    if (this.emAndamento) throw new SyncEmAndamentoError();
    this.emAndamento = true;
    try {
      const itens = await this.scraper.extrairAcoes();
      if (itens.length === 0) throw new Error('Scraper retornou vazio.');
      return await this.processarEPersistir(itens);
    } finally {
      this.emAndamento = false;
    }
  }

  private async processarEPersistir(itens: FundamentusItem[]): Promise<{ total: number }> {
    this.log.info(`Processando ${itens.length} ações recebidas...`);
    const todos = analisarUniverso(itens, this.strategies);
    const analisados = todos.filter(cabeNoBanco);
    if (analisados.length < todos.length) {
      const pulados = todos.filter((i) => !cabeNoBanco(i)).map((i) => i.stock.ticker);
      this.log.warn(`Ativos com valores fora da faixa do banco foram ignorados: ${pulados.join(', ')}`);
    }

    this.log.info('Gravando ações e análises via UPSERT em lote...');
    const setStocks = atualizarComExcluded(stocks, ['ticker', 'nomeEmpresa']); // nome_empresa nunca é sobrescrito
    const setAnalise = atualizarComExcluded(analiseInvestidores, ['id', 'acaoTicker']);

    await this.db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL statement_timeout = 0`);

      for (const lote of lotes(analisados, TAMANHO_LOTE)) {
        await tx
          .insert(stocks)
          // nomeEmpresa fica de fora: o scraper não o preenche e o upsert nunca o sobrescreve
          .values(lote.map(({ stock: { nomeEmpresa: _nome, ...campos } }) => campos))
          .onConflictDoUpdate({ target: stocks.ticker, set: setStocks });
      }
      for (const lote of lotes(analisados, TAMANHO_LOTE)) {
        await tx
          .insert(analiseInvestidores)
          .values(lote.map(({ stock, analise }) => ({ acaoTicker: stock.ticker, ...analise })))
          .onConflictDoUpdate({ target: analiseInvestidores.acaoTicker, set: setAnalise });
      }
    });

    this.log.info(`Sincronização finalizada. Ativos persistidos: ${analisados.length}`);
    return { total: analisados.length };
  }
}
