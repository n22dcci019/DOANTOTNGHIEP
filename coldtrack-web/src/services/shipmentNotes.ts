import type { ShipmentPins } from '../mock/types';
import { parseCoordinates } from '../utils/geo';

export interface ParsedWarehouseNotes {
  pins?: ShipmentPins;
  diemLay?: string;
  diemGiao?: string;
  khoiLuongKg?: number;
  quyCachDongGoi?: string;
  thoiGianKhoiHanh?: string;
  ghiChu?: string;
}

function parseWeightKg(rawValue: string): number | undefined {
  const cleaned = rawValue.trim().replace(/\s*kg\s*$/i, '').replace(/\s+/g, '');
  if (!/^\d+(?:[.,]\d+)*$/.test(cleaned)) return undefined;

  const hasDot = cleaned.includes('.');
  const hasComma = cleaned.includes(',');
  let normalized = cleaned;

  if (hasDot && hasComma) {
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    if (lastComma > lastDot) {
      normalized = cleaned.replaceAll('.', '').replace(',', '.');
    } else {
      normalized = cleaned.replaceAll(',', '');
    }
  } else if (hasComma) {
    if (/^\d{1,3}(?:,\d{3})+$/.test(cleaned)) {
      normalized = cleaned.replaceAll(',', '');
    } else {
      normalized = cleaned.replace(',', '.');
    }
  } else if (hasDot) {
    const dotCount = (cleaned.match(/\./g) ?? []).length;
    if (dotCount > 1) {
      normalized = cleaned.replaceAll('.', '');
    }
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function formatPlannedDeparture(rawValue: string): string {
  const trimmed = rawValue.trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}:\d{2})$/);
  if (!match) return trimmed;
  const [, year, month, day, time] = match;
  return `${day}/${month}/${year} ${time}`;
}

export function parseWarehouseNotes(raw: string | null | undefined): ParsedWarehouseNotes {
  if (!raw || !raw.trim()) return {};

  const segments = raw
    .trim()
    .split(/\s*\|\s*(?=(?:Tuyến|Tọa độ lấy|Tọa độ giao|Khối lượng|Đóng gói|Khởi hành dự kiến|Ghi chú)\s*:)/i);

  const result: ParsedWarehouseNotes = {};
  const explicitNotes: string[] = [];
  const unparsedParts: string[] = [];

  for (const segment of segments) {
    const part = segment.trim();
    if (!part) continue;

    const routeMatch = part.match(/^Tuyến\s*:\s*(.+)$/i);
    if (routeMatch) {
      const routeParts = routeMatch[1].split(/\s*(?:->|→)\s*/);
      if (routeParts.length >= 2) {
        const pickup = routeParts[0].trim();
        const delivery = routeParts.slice(1).join(' → ').trim();
        if (pickup) result.diemLay = pickup;
        if (delivery) result.diemGiao = delivery;
      }
      continue;
    }

    const pinMatch = part.match(/^Tọa độ (lấy|giao)\s*:\s*(.+)$/i);
    if (pinMatch && explicitNotes.length) {
      explicitNotes.push(part);
      continue;
    }
    if (pinMatch) {
      const point = parseCoordinates(pinMatch[2]);
      if (point) {
        const key = pinMatch[1].toLowerCase() === 'lấy' ? 'pickup' : 'delivery';
        result.pins = { ...result.pins, [key]: point };
        continue;
      }
    }

    const weightMatch = part.match(/^Khối lượng\s*:\s*(.+)$/i);
    if (weightMatch) {
      const weight = parseWeightKg(weightMatch[1]);
      if (weight !== undefined) result.khoiLuongKg = weight;
      continue;
    }

    const packagingMatch = part.match(/^Đóng gói\s*:\s*(.+)$/i);
    if (packagingMatch) {
      const packaging = packagingMatch[1].trim();
      if (packaging) result.quyCachDongGoi = packaging;
      continue;
    }

    const departureMatch = part.match(/^Khởi hành dự kiến\s*:\s*(.+)$/i);
    if (departureMatch) {
      const departure = formatPlannedDeparture(departureMatch[1]);
      if (departure) result.thoiGianKhoiHanh = departure;
      continue;
    }

    const noteMatch = part.match(/^Ghi chú\s*:\s*(.+)$/i);
    if (noteMatch) {
      const note = noteMatch[1].trim();
      if (note) explicitNotes.push(note);
      continue;
    }

    unparsedParts.push(part);
  }

  const combinedNotes = [...unparsedParts, ...explicitNotes].filter(Boolean).join(' | ');
  if (combinedNotes) {
    result.ghiChu = combinedNotes;
  }

  return result;
}

export function resolveShipmentWeightKg(
  row: { weight_kg?: number | string | null },
  parsed: ParsedWarehouseNotes,
): number {
  if (row.weight_kg !== null && row.weight_kg !== undefined && row.weight_kg !== '') {
    const direct = Number(row.weight_kg);
    if (Number.isFinite(direct) && direct > 0) return direct;
  }
  return parsed.khoiLuongKg ?? 0;
}
