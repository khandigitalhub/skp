/**
 * Money helpers. All amounts are stored as INTEGER minor units (poisha/cents)
 * so wallet and commission arithmetic never suffers float drift.
 */
export function toMinor(value) {
  if (value === null || value === undefined || value === '') return 0;
  const cleaned = String(value).replace(/[^0-9.\-]/g, '');
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

export function toMajor(minor) {
  return Math.round(Number(minor) || 0) / 100;
}

export function formatMoney(minor, lang = 'en', currency = 'BDT') {
  const locale = lang === 'bn' ? 'bn-BD' : 'en-US';
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(toMajor(minor));
  } catch {
    return `${currency} ${toMajor(minor).toFixed(2)}`;
  }
}

export function percentOf(minor, percent) {
  return Math.round((Number(minor) || 0) * (Number(percent) || 0) / 100);
}
