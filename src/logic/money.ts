// Money is integer cents. Typed text is parsed by splitting on the dot, never parseFloat x 100.

export function parseDollars(text: string): number | null {
  const t = text.replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d{0,2})?$/.test(t)) return null;
  const [whole, frac = ''] = t.split('.');
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'));
}

export function parseWhole(text: string): number | null {
  const t = text.replace(/[,\s]/g, '');
  if (!/^\d+$/.test(t)) return null;
  return Number(t);
}

const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const usd2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 });
const whole = new Intl.NumberFormat('en-US');

export const fmtUsd = (cents: number) => (cents % 100 === 0 ? usd0.format(cents / 100) : usd2.format(cents / 100));
export const fmtPts = (n: number) => whole.format(Math.round(n));
export const fmtCpp = (cpp: number) => `${cpp.toFixed(2)}¢`;
export const centsToText = (cents: number) => (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2));
