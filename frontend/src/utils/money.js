const fractionDigits = (currency) =>
  new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits;

export function formatMoney(minorUnits, currency) {
  const digits = fractionDigits(currency);
  const numeric = Number(minorUnits || 0);
  return new Intl.NumberFormat("en-NG", { style: "currency", currency }).format(numeric / (10 ** digits));
}

export function toMinorUnits(value, currency) {
  const digits = fractionDigits(currency);
  const text = String(value ?? "").trim();
  if (!/^\d+(?:\.\d*)?$/.test(text)) return 0;
  const [whole, fraction = ""] = text.split(".");
  if (fraction.length > digits && /[1-9]/.test(fraction.slice(digits))) return 0;
  const scale = 10n ** BigInt(digits);
  const fractionMinor = (fraction + "0".repeat(digits)).slice(0, digits) || "0";
  const amount = (BigInt(whole) * scale) + BigInt(fractionMinor);
  return Number(amount);
}
