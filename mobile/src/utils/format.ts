const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (n: number) => String(n).padStart(2, '0');

/** '2026-12-31' -> '31 Dec 2026'. Parses the text directly, so time zones cannot shift the day. */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d || m < 1 || m > 12) return iso;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** True only for real calendar dates written as YYYY-MM-DD. */
export function isISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** Today plus `days`, as YYYY-MM-DD in the device's local calendar. */
export function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Whole days from today until the given YYYY-MM-DD date (0 = today, negative = past). */
export function daysUntil(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((Date.UTC(y, m - 1, d) - todayUtc) / 86_400_000);
}

export function endsInText(endDate: string): string {
  const n = daysUntil(endDate);
  if (n <= 0) return 'Ends today';
  if (n === 1) return 'Ends tomorrow';
  if (n <= 14) return `Ends in ${n} days`;
  return `Valid until ${formatDate(endDate)}`;
}

export function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : 'Something went wrong';
}

export function isAbort(e: unknown): boolean {
  return e instanceof Error && e.name === 'AbortError';
}
