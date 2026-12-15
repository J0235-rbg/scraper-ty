import { Decimal } from 'decimal.js';

/**
 * Substituto do BigDecimal do Java: aritmética decimal exata, arredondamento HALF_UP.
 * Usado só no núcleo de cálculo (estratégias/sync); o resto do código trabalha com number.
 */
export const D = Decimal.clone({ precision: 50, rounding: Decimal.ROUND_HALF_UP });
export type Dec = InstanceType<typeof D>;

export const dec = (v: number | string): Dec => new D(v);

/** BigDecimal.setScale(n, RoundingMode.HALF_UP) devolvendo number. */
export const setScale = (v: Dec, casas = 2): number => v.toDecimalPlaces(casas, D.ROUND_HALF_UP).toNumber();
