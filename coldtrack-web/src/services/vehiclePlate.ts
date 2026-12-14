export const VN_TRUCK_PLATE_PATTERN = /^\d{2}[CDH]-\d{3}\.\d{2}$/i;

export const DEMO_VN_TRUCK_PLATES: Record<string, string> = {
  'CT-001': '51C-801.01',
  'DEMO-CT-001': '51C-801.01',
  'SIM-01': '51C-801.02',
  'DEMO-SIM-01': '51C-801.02',
  'SIM-02': '51C-801.03',
  'DEMO-SIM-02': '51C-801.03',
  'SIM-03': '61C-402.04',
  'DEMO-SIM-03': '61C-402.04',
  'SIM-04': '65C-305.05',
  'DEMO-SIM-04': '65C-305.05',
};

const TRUCK_PREFIXES = ['51C', '50H', '61C', '60C', '65C'] as const;

export function formatVnTruckPlate(plate: string | null | undefined, deviceCode?: string | null): string {
  const rawPlate = plate?.trim() ?? '';
  if (rawPlate && VN_TRUCK_PLATE_PATTERN.test(rawPlate)) {
    return rawPlate.toUpperCase();
  }

  if (rawPlate) {
    const mappedByPlate = DEMO_VN_TRUCK_PLATES[rawPlate.toUpperCase()];
    if (mappedByPlate) return mappedByPlate;
  }

  const rawDevice = deviceCode?.trim() ?? '';
  if (rawDevice) {
    const mappedByDevice = DEMO_VN_TRUCK_PLATES[rawDevice.toUpperCase()];
    if (mappedByDevice) return mappedByDevice;
  }

  const seed = rawPlate || rawDevice;
  if (!seed) return '—';

  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const unsigned = hash >>> 0;
  const prefix = TRUCK_PREFIXES[unsigned % TRUCK_PREFIXES.length];
  const block3 = String((unsigned % 900) + 100);
  const block2 = String(((unsigned >>> 10) % 99) + 1).padStart(2, '0');
  return `${prefix}-${block3}.${block2}`;
}
