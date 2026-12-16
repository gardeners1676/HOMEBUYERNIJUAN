/** Normalize a PH mobile number to 63XXXXXXXXXX, or null if it is not one. */
export function normalizePH(raw: string): string | null {
  const d = (raw || "").replace(/\D/g, "");
  if (/^09\d{9}$/.test(d)) return "63" + d.slice(1);
  if (/^9\d{9}$/.test(d)) return "63" + d;
  if (/^639\d{9}$/.test(d)) return d;
  return null;
}

/** 639171234567 -> 0917-123-4567 */
export function displayPH(n?: string | null): string {
  if (!n) return "";
  const d = n.startsWith("63") ? "0" + n.slice(2) : n;
  return d.length === 11 ? `${d.slice(0, 4)}-${d.slice(4, 7)}-${d.slice(7)}` : d;
}
