/**
 * Formats a commute label ("7–35 min", "15 min", etc.) as a single weekday 09:00
 * average estimate using the existing free-flow (low) and peak (high) bounds.
 * Since 09:00 on a weekday sits inside morning rush, it weights peak at 65%.
 */
export function formatWeekday9amCommute(
  label: string | null | undefined,
  fallbackMinutes?: number | null,
): string | null {
  const raw = (label ?? "").trim();
  const rangeMatch = /^~?\s*(\d{1,3})\s*[-–]\s*(\d{1,3})\s*min\b/i.exec(raw);
  if (rangeMatch) {
    const low = Number(rangeMatch[1]);
    const high = Number(rangeMatch[2]);
    if (Number.isFinite(low) && Number.isFinite(high)) {
      const avg = Math.round(low * 0.35 + high * 0.65);
      return `~${avg} min (9h)`;
    }
  }
  const singleMatch = /^~?\s*(\d{1,3})\s*min\b/i.exec(raw);
  if (singleMatch) {
    return `${singleMatch[1]} min`;
  }
  if (typeof fallbackMinutes === "number" && Number.isFinite(fallbackMinutes)) {
    return `~${Math.round(fallbackMinutes)} min (9h)`;
  }
  return raw || null;
}
