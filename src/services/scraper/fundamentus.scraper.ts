import * as cheerio from 'cheerio';
import type { Logger } from '../../lib/logger.js';

const URL_FUNDAMENTUS = 'https://www.fundamentus.com.br/resultado.php';
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';

export interface FundamentusItem {
  ticker: string;
  cotacao: number;
  pl: number;
  pvp: number;
  psr: number;
  dividendYield: number;
  margemLiquida: number;
  liquidezCorrente: number;
  roic: number;
  roe: number;
  liquidez2Meses: number;
  /** Vem da coluna "Dív.Brut/ Patrim." (igual ao scraper Java). */
  dividaLiquidaEbitda: number;
}

export interface StockScraper {
  extrairAcoes(): Promise<FundamentusItem[]>;
}

// Mesma gramática numérica do `new BigDecimal(String)` do Java (rejeita hex, "Infinity", etc.)
const NUMERO = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

/** "1.234,56" -> 1234.56 | "12,5%" -> 12.5 | vazio, "-" ou inválido -> 0 */
export function parseNumero(texto: string | null | undefined): number {
  if (!texto || texto === '-') return 0;
  const limpo = texto.replaceAll('.', '').replaceAll(',', '.').replaceAll('%', '').trim();
  return NUMERO.test(limpo) ? Number(limpo) : 0;
}

const normalizar = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Extrai a tabela #resultado. Posição das colunas é descoberta pelo <th>, com fallback fixo. */
export function parseTabelaFundamentus(html: string, log?: Pick<Logger, 'info' | 'error'>): FundamentusItem[] {
  const $ = cheerio.load(html);
  const tabela = $('table#resultado').first();
  if (tabela.length === 0) {
    log?.error('Tabela #resultado não encontrada no Fundamentus.');
    return [];
  }

  const colIndex = new Map<string, number>();
  tabela.find('thead th').each((i, th) => {
    colIndex.set(normalizar($(th).text()).toLowerCase(), i);
  });
  const idx = (nome: string, padrao: number) => colIndex.get(nome) ?? padrao;

  const iTicker = idx('papel', 0);
  const iCotacao = idx('cotação', 1);
  const iPl = idx('p/l', 2);
  const iPvp = idx('p/vp', 3);
  const iPsr = idx('psr', 4);
  const iDy = idx('div.yield', 5);
  const iMrgLiq = idx('mrg. líq.', 13);
  const iLiqCorr = idx('liq. corr.', 14);
  const iRoic = idx('roic', 15);
  const iRoe = idx('roe', 16);
  const iLiq2m = idx('liq.2meses', 17);
  const iDivPatrim = idx('dív.brut/ patrim.', 19);

  const itens: FundamentusItem[] = [];
  tabela.find('tbody > tr').each((_, tr) => {
    const cols = $(tr)
      .find('td')
      .map((__, td) => normalizar($(td).text()))
      .get();
    if (cols.length < 20) return;

    const ticker = (cols[iTicker] ?? '').toUpperCase();
    if (!ticker) return;

    itens.push({
      ticker,
      cotacao: parseNumero(cols[iCotacao]),
      pl: parseNumero(cols[iPl]),
      pvp: parseNumero(cols[iPvp]),
      psr: parseNumero(cols[iPsr]),
      dividendYield: parseNumero(cols[iDy]),
      margemLiquida: parseNumero(cols[iMrgLiq]),
      liquidezCorrente: parseNumero(cols[iLiqCorr]),
      roic: parseNumero(cols[iRoic]),
      roe: parseNumero(cols[iRoe]),
      liquidez2Meses: parseNumero(cols[iLiq2m]),
      dividaLiquidaEbitda: parseNumero(cols[iDivPatrim]),
    });
  });

  log?.info({ colunas: Object.fromEntries(colIndex), linhas: itens.length }, 'Tabela do Fundamentus lida');
  return itens;
}

/** O Fundamentus responde em ISO-8859-1; ler como UTF-8 estragaria "Cotação", "Líq." etc. */
export function decodificarHtml(bytes: ArrayBuffer, contentType: string | null): string {
  let charset = /charset=["']?([\w-]+)/i.exec(contentType ?? '')?.[1];
  if (!charset) {
    const cabeca = new TextDecoder('latin1').decode(bytes.slice(0, 2048));
    charset = /<meta[^>]+charset=["']?([\w-]+)/i.exec(cabeca)?.[1] ?? 'utf-8';
  }
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return new TextDecoder('utf-8').decode(bytes);
  }
}

export class FundamentusScraper implements StockScraper {
  constructor(
    private readonly log: Pick<Logger, 'info' | 'error'>,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async extrairAcoes(): Promise<FundamentusItem[]> {
    this.log.info('Iniciando scraping direto do Fundamentus...');
    try {
      const resp = await this.fetchImpl(URL_FUNDAMENTUS, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(30_000),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status} ao acessar ${URL_FUNDAMENTUS}`);

      const html = decodificarHtml(await resp.arrayBuffer(), resp.headers.get('content-type'));
      const itens = parseTabelaFundamentus(html, this.log);
      this.log.info(`Scraping finalizado. Total extraído: ${itens.length}`);
      return itens;
    } catch (e) {
      this.log.error({ err: e }, 'Falha ao executar o scraping do Fundamentus');
      throw new Error(`Erro no scraper: ${(e as Error).message}`);
    }
  }
}
