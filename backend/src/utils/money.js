// Money helpers. All calculations are done in WHOLE CENTS (integers), so
// there are no floating-point errors like 0.1 + 0.2 = 0.30000000000004.
//   mysql2 returns DECIMAL columns as strings, e.g. "28000.00".
//   node-soap may return xsd:decimal as a number (28000) or a string.

// "28000.00" | 28000 | "28000.5"  ->  2800000 | 2800000 | 2800050
// Returns null for anything that is not a valid amount with max 2 decimals.
function toCents(value) {
  const text = String(value).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ''] = text.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

// 2800050 -> 28000.5   (a JSON number with at most 2 decimals)
function fromCents(cents) {
  return cents / 100;
}

// 2800050 -> "28000.50"   (string for storing in a DECIMAL(12,2) column)
function centsToDecimalString(cents) {
  const whole = Math.floor(cents / 100);
  const fraction = String(cents % 100).padStart(2, '0');
  return `${whole}.${fraction}`;
}

module.exports = { toCents, fromCents, centsToDecimalString };
