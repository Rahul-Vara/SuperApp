import { Prisma } from '@prisma/client';

/**
 * Parses a decimal monetary value into exact integer minor units (paise)
 * using decimal string splitting to avoid IEEE-754 binary float drift.
 */
export function toMinorUnits(
  value: Prisma.Decimal | number | string | null | undefined,
): number {
  if (value === null || value === undefined) return 0;
  const str =
    typeof value === 'object' && value !== null && 'toFixed' in value
      ? value.toFixed(2)
      : Number(value).toFixed(2);
  const negative = str.startsWith('-');
  const unsigned = negative ? str.slice(1) : str;
  const [wholePart = '0', fracPart = '00'] = unsigned.split('.');
  const paddedFrac = (fracPart + '00').slice(0, 2);
  const paise = Number(wholePart) * 100 + Number(paddedFrac);
  return negative ? -paise : paise;
}

export function minorUnitsToDecimal(paise: number): Prisma.Decimal {
  const safe = Math.round(paise);
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return new Prisma.Decimal(`${sign}${whole}.${frac}`);
}

export function minorUnitsToNumber(paise: number): number {
  return Number((Math.round(paise) / 100).toFixed(2));
}

export function toDecimal(
  value: Prisma.Decimal | number | string,
  scale = 2,
): Prisma.Decimal {
  if (value instanceof Prisma.Decimal) {
    return new Prisma.Decimal(value.toFixed(scale));
  }
  const num = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(num)) {
    throw new Error(`Invalid monetary number: ${String(value)}`);
  }
  return new Prisma.Decimal(num.toFixed(scale));
}

export function decimalToNumber(
  value: Prisma.Decimal | number | string | null | undefined,
  scale = 2,
): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'object' && value !== null && 'toFixed' in value) {
    return Number(value.toFixed(scale));
  }
  return Number(Number(value).toFixed(scale));
}

export function nullableDecimalToNumber(
  value: Prisma.Decimal | number | string | null | undefined,
  scale = 2,
): number | null {
  if (value === null || value === undefined) return null;
  return decimalToNumber(value, scale);
}

/**
 * Computes exact platform commission and net merchant payout in paise
 * using basis points (`ratePercent * 100`) so `commission + net === total`.
 */
export function computeCommissionSplit(
  grossAmount: Prisma.Decimal | number | string,
  commissionPercent: Prisma.Decimal | number | string,
): {
  grossDecimal: Prisma.Decimal;
  commissionDecimal: Prisma.Decimal;
  netDecimal: Prisma.Decimal;
  grossNumber: number;
  commissionNumber: number;
  netNumber: number;
} {
  const grossPaise = Math.max(0, toMinorUnits(grossAmount));
  const clampedPct = Math.max(0, Math.min(100, decimalToNumber(commissionPercent, 2)));
  const basisPoints = Math.round(clampedPct * 100); // e.g., 10.50% -> 1050 bps
  const commissionPaise = Math.round((grossPaise * basisPoints) / 10000);
  const netPaise = Math.max(0, grossPaise - commissionPaise);
  return {
    grossDecimal: minorUnitsToDecimal(grossPaise),
    commissionDecimal: minorUnitsToDecimal(commissionPaise),
    netDecimal: minorUnitsToDecimal(netPaise),
    grossNumber: minorUnitsToNumber(grossPaise),
    commissionNumber: minorUnitsToNumber(commissionPaise),
    netNumber: minorUnitsToNumber(netPaise),
  };
}

