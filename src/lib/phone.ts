/**
 * Phone helpers for the settings "Add phone number" modal. Same rules as the
 * sign-in page: a dialing-code selector plus national digits, or a typed "+…"
 * number taken as given, always sent to the API as E.164.
 */
export const COUNTRY_CODES: { code: string; label: string; flag: string }[] = [
  { code: "+1", label: "US/Canada", flag: "🇺🇸" },
  { code: "+44", label: "UK", flag: "🇬🇧" },
  { code: "+61", label: "Australia", flag: "🇦🇺" },
  { code: "+52", label: "Mexico", flag: "🇲🇽" },
  { code: "+91", label: "India", flag: "🇮🇳" },
  { code: "+49", label: "Germany", flag: "🇩🇪" },
  { code: "+33", label: "France", flag: "🇫🇷" },
  { code: "+81", label: "Japan", flag: "🇯🇵" },
  { code: "+55", label: "Brazil", flag: "🇧🇷" },
  { code: "+63", label: "Philippines", flag: "🇵🇭" },
];

export function toE164(dialCode: string, raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("+")) return "+" + trimmed.replace(/\D/g, "");
  return dialCode + trimmed.replace(/\D/g, "");
}

export function isValidPhone(e164: string): boolean {
  const d = e164.replace(/\D/g, "");
  return d.length >= 8 && d.length <= 15;
}
