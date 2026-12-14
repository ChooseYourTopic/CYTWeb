/**
 * Member join price for a community. The owner sets it; 0 means free.
 * Members pay it when they join (monthly). Stripe is stubbed during beta.
 */
export const MAX_JOIN_PRICE_CENTS = 99_900;

export function formatJoinPrice(cents: number | null | undefined): string {
  if (!cents || cents <= 0) return "Free";
  const dollars = cents / 100;
  return `$${Number.isInteger(dollars) ? dollars : dollars.toFixed(2)}/mo`;
}

/** "9.99" -> 999. Empty or 0 -> 0. Returns null when the text isn't a valid price ($1 to $999). */
export function parseJoinPrice(text: string): number | null {
  const t = text.trim().replace(/^\$/, "");
  if (t === "") return 0;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return null;
  const cents = Math.round(parseFloat(t) * 100);
  if (cents !== 0 && cents < 100) return null;
  return cents > MAX_JOIN_PRICE_CENTS ? null : cents;
}

export function centsToInput(cents: number | null | undefined): string {
  if (!cents) return "";
  return (cents / 100).toFixed(2);
}
