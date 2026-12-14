import { describe, expect, it } from 'vitest';
import { formatVnTruckPlate, VN_TRUCK_PLATE_PATTERN } from './vehiclePlate';

describe('vehiclePlate', () => {
  it('preserves valid Vietnamese truck plates', () => {
    expect(formatVnTruckPlate('51C-801.01')).toBe('51C-801.01');
    expect(formatVnTruckPlate('51d-800.10')).toBe('51D-800.10');
    expect(formatVnTruckPlate('50H-123.45')).toBe('50H-123.45');
  });

  it('maps demo vehicle plates to Vietnamese truck plates', () => {
    expect(formatVnTruckPlate('DEMO-CT-001', 'CT-001')).toBe('51C-801.01');
    expect(formatVnTruckPlate('DEMO-SIM-01', 'SIM-01')).toBe('51C-801.02');
    expect(formatVnTruckPlate('DEMO-SIM-04', 'SIM-04')).toBe('65C-305.05');
  });

  it('normalizes arbitrary non-VN plates deterministically', () => {
    const normalized = formatVnTruckPlate('RT38-0800bba0-d008-4431-8183-7ae359e0f8cf');
    expect(VN_TRUCK_PLATE_PATTERN.test(normalized)).toBe(true);
    expect(formatVnTruckPlate('RT38-0800bba0-d008-4431-8183-7ae359e0f8cf')).toBe(normalized);
    expect(formatVnTruckPlate(null, null)).toBe('—');
  });
});
