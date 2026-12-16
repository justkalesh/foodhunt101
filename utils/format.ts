/** ₹50, ₹1,200 or ₹37.50 */
export const rs = (n: number | null | undefined): string => {
  const v = Number(n) || 0;
  return '₹' + (Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toFixed(2));
};

export const many = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

export const day = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export const clock = (iso: string): string =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

/** "Today", "Tomorrow" or "Sat, 19 Dec" */
export const nearDay = (iso: string): string => {
  const d = new Date(iso);
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
};

/** Places are typed by hand in admin, so "34 Block " and "34 Block" must count as one */
export const place = (location?: string | null): string => (location || '').trim();
