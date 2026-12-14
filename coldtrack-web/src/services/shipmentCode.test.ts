import { describe, expect, it } from 'vitest';
import { formatShipmentCode, isValidShipmentCode } from './shipmentCode';

describe('shipmentCode', () => {
  it('formats UUIDs deterministically into CT-YYYY-XXXX', () => {
    const id = 'cf036bbf-e30a-4a93-805e-ce49b38c35dc';
    const code = formatShipmentCode(id, '2026-12-11T11:42:02.268Z');

    expect(code).toMatch(/^CT-2026-\d{4}$/);
    expect(isValidShipmentCode(code)).toBe(true);
    expect(formatShipmentCode(id, '2026-12-11T11:42:02.268Z')).toBe(code);
  });

  it('preserves existing CT-YYYY-XXXX codes', () => {
    expect(formatShipmentCode('ct-2026-0901')).toBe('CT-2026-0901');
    expect(isValidShipmentCode('CT-2026-0901')).toBe(true);
    expect(isValidShipmentCode('cf036bbf-e30a-4a93-805e-ce49b38c35dc')).toBe(false);
  });
});
