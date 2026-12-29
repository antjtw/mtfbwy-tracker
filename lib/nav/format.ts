/** Hours in words: under a day in hours, then days */
export function fmtHours(h: number): string {
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} minutes`;
  if (h < 36) return `${Math.round(h * 10) / 10} hours`.replace(".0 ", " ");
  const days = h / 24;
  return days < 14 ? `${Math.round(days * 10) / 10} days` : `${Math.round(days / 7 * 10) / 10} weeks`;
}
