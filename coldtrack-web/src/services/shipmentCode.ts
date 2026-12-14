export const SHIPMENT_CODE_PATTERN = /^CT-\d{4}-\d{4}$/;

export function isValidShipmentCode(value: string): boolean {
  return SHIPMENT_CODE_PATTERN.test(value.trim().toUpperCase());
}

export function formatShipmentCode(id: string, createdAt?: string | null): string {
  const trimmed = id.trim();
  if (!trimmed) return '';

  const upper = trimmed.toUpperCase();
  if (SHIPMENT_CODE_PATTERN.test(upper)) return upper;

  let year = new Date().getFullYear();
  if (createdAt) {
    const parsedYear = new Date(createdAt).getFullYear();
    if (Number.isInteger(parsedYear) && parsedYear >= 2000 && parsedYear <= 2099) {
      year = parsedYear;
    }
  }

  const normalized = trimmed.toLowerCase();
  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const num = ((hash >>> 0) % 9000) + 1000;
  return `CT-${year}-${String(num).padStart(4, '0')}`;
}
