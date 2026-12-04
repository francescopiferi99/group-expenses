export interface CurrencyInfo {
  code: string;
  symbol: string;
  name: string;
}

export const SUPPORTED_CURRENCIES: CurrencyInfo[] = [
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
  { code: 'SEK', symbol: 'kr', name: 'Swedish Krona' },
  { code: 'NOK', symbol: 'kr', name: 'Norwegian Krone' },
  { code: 'DKK', symbol: 'kr', name: 'Danish Krone' },
  { code: 'PLN', symbol: 'zł', name: 'Polish Złoty' },
  { code: 'CZK', symbol: 'Kč', name: 'Czech Koruna' },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian Real' },
  { code: 'MXN', symbol: 'MX$', name: 'Mexican Peso' },
];

const FX_CACHE_KEY = 'equisplit_fx_cache_v1';
const FX_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

// Approximate EUR-base reference fallback rates used only if offline & uncached
const OFFLINE_EUR_RATES: Record<string, number> = {
  EUR: 1,
  USD: 1.08,
  GBP: 0.85,
  CHF: 0.95,
  JPY: 162.5,
  CAD: 1.48,
  AUD: 1.64,
  SEK: 11.4,
  NOK: 11.6,
  DKK: 7.46,
  PLN: 4.3,
  CZK: 25.2,
  BRL: 6.1,
  MXN: 21.4,
};

interface CachedRateEntry {
  rate: number;
  timestamp: number;
}

type RateCacheMap = Record<string, CachedRateEntry>;

function readFxCache(): RateCacheMap {
  try {
    const raw = localStorage.getItem(FX_CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as RateCacheMap;
  } catch {
    return {};
  }
}

function writeFxCache(pairKey: string, rate: number): void {
  try {
    const cache = readFxCache();
    cache[pairKey] = { rate, timestamp: Date.now() };
    localStorage.setItem(FX_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchExchangeRate(
  fromCurrency: string,
  toCurrency: string
): Promise<{ rate: number; source: 'identity' | 'cache' | 'live' | 'fallback' }> {
  const from = fromCurrency.toUpperCase();
  const to = toCurrency.toUpperCase();

  if (from === to) {
    return { rate: 1, source: 'identity' };
  }

  const pairKey = `${from}_${to}`;
  const cache = readFxCache();
  const cached = cache[pairKey];

  if (cached && Date.now() - cached.timestamp < FX_CACHE_TTL_MS && cached.rate > 0) {
    return { rate: cached.rate, source: 'cache' };
  }

  // Primary & mirror Frankfurter endpoints (free, no API key, CORS-friendly)
  const endpoints = [
    `https://api.frankfurter.dev/v1/latest?base=${encodeURIComponent(from)}&symbols=${encodeURIComponent(to)}`,
    `https://api.frankfurter.app/latest?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
  ];

  for (const url of endpoints) {
    try {
      const response = await fetch(url);
      if (!response.ok) continue;
      const json = (await response.json()) as { rates?: Record<string, number> };
      const liveRate = json?.rates?.[to];
      if (typeof liveRate === 'number' && liveRate > 0) {
        const rounded = Number(liveRate.toFixed(6));
        writeFxCache(pairKey, rounded);
        return { rate: rounded, source: 'live' };
      }
    } catch {
      // try next endpoint or fallback
    }
  }

  // Expired cache is still better than static fallback if offline
  if (cached && cached.rate > 0) {
    return { rate: cached.rate, source: 'cache' };
  }

  // Offline cross-rate fallback via EUR reference table
  const fromInEur = OFFLINE_EUR_RATES[from] ?? 1;
  const toInEur = OFFLINE_EUR_RATES[to] ?? 1;
  const fallbackRate = Number((toInEur / fromInEur).toFixed(6));
  return { rate: fallbackRate, source: 'fallback' };
}

export function formatCurrency(amount: number, currencyCode = 'EUR', locale = 'en-US'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currencyCode.toUpperCase(),
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeAmount);
  } catch {
    return `${safeAmount.toFixed(2)} ${currencyCode.toUpperCase()}`;
  }
}

export function getCurrencySymbol(code: string): string {
  return SUPPORTED_CURRENCIES.find((c) => c.code === code.toUpperCase())?.symbol ?? code;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
