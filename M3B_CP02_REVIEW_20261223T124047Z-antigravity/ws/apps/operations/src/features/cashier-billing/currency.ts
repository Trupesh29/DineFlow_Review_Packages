export function formatInrFromMinor(minorStr: string | bigint): string {
  const minor = typeof minorStr === 'bigint' ? minorStr : BigInt(minorStr || '0');
  const sign = minor < 0n ? '-' : '';
  const abs = minor < 0n ? -minor : minor;
  const rupees = abs / 100n;
  const paise = abs % 100n;
  return `${sign}₹${rupees.toString()}.${paise.toString().padStart(2, '0')}`;
}

export function parseRupeesInputToMinor(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(trimmed);
  if (!match) return null;
  const rupees = BigInt(match[1]!);
  const paiseStr = (match[2] ?? '').padEnd(2, '0');
  const paise = BigInt(paiseStr);
  const total = rupees * 100n + paise;
  if (total <= 0n) return null;
  return total.toString();
}
