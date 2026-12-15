import { cargoCatalog, type CargoId } from './cargo-catalog.js';

export type FoodId = {
  [Id in CargoId]: (typeof cargoCatalog)[Id]['category'] extends 'pharma' ? never : Id;
}[CargoId];

export type Clarification = 'seafood-state' | 'meat-state' | 'milk-type' | 'mixed' | 'medical' | 'unknown';
export type CargoChoice = FoodId | Clarification;

export const foodIds = (Object.keys(cargoCatalog) as CargoId[]).filter(
  (id): id is FoodId => cargoCatalog[id].category !== 'pharma',
);

export function normalizeVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9\s.,:-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Match whole words so that “các xe”, “cảm biến” and “kèm theo” cannot select a food.
export function identifyCargo(text: string, normalized = normalizeVietnamese(text)): CargoChoice | undefined {
  const norm = normalized.replace(/[.,:-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (/\b(thuoc|duoc pham|vac xin|vacxin|vaccine|sinh pham|insulin|y te)\b/.test(norm.replace(/thuoc ve/g, ''))) return 'medical';

  // Shipment records store full product labels, some of which contain lists of examples.
  const raw = text.toLowerCase().normalize('NFC').trim().replace(/[?.!]+$/, '');
  const exact = foodIds.find(id => raw === cargoCatalog[id].label.toLowerCase() ||
    raw === 'gợi ý nhiệt độ cho ' + cargoCatalog[id].label.toLowerCase());
  if (exact) return exact;
  if (/\b(banh kem|kem duong|kem danh rang|kem chong nang|sua me|sua bot|nuoc ep|ruou|do hop|ca phe)\b/.test(norm)) return 'unknown';

  const frozen = /\b(dong lanh|dong sau|cap dong|iqf|dong da|frozen)\b/.test(norm);
  const chilled = /\b(tuoi|uop da|uop lanh|lam mat|thit mat|giu mat|bao quan mat|chilled)\b/.test(norm);
  const seafood = /\b(hai san|thuy san|tom|bach tuoc|muc ong|muc nang|ca hoi|ca ngu|ca tra|ca basa|ca bien|seafood|shrimp|fish)\b/.test(norm)
    || (/(^|\s)cá(\s|$)/.test(raw) && !/\bca (nhan|biet)\b/.test(norm))
    || /\b(ca|muc) (dong lanh|uop lanh|tuoi|cap dong)\b/.test(norm);
  const meat = /\b(thit|beef|pork|chicken|ga dong lanh|bo dong lanh)\b/.test(norm);
  const cream = /\b(kem que|kem oc que|kem an|kem hop|kem vien|ice cream|gelato)\b/.test(norm) ||
    (/(^|\s)kem(\s|$)/.test(raw) && !/\b(kem duong|kem danh rang|kem chong nang|banh kem|kem theo|kem voi)\b/.test(norm));
  const milk = /\b(sua|milk|yogurt)\b/.test(norm) && !raw.includes('sửa ');
  const leafy = /\b(rau|xa lach|cai thao|ca rot|dau tay|bap cai|sup lo|bong cai|lettuce)\b/.test(norm);
  const tropical = /\b(xoai|chuoi|thanh long|sau rieng|trai cay nhiet doi|qua bo|mango|banana)\b/.test(norm);
  const citrus = /\b(chanh|buoi|ot chuong|trai cay co mui|cam sanh|orange)\b/.test(norm)
    || (/(^|\s)cam(\s|$)/.test(raw) && !/\bcam bien\b/.test(norm));
  const count = [seafood, meat, cream, milk, leafy, tropical, citrus].filter(Boolean).length;

  if (count > 1 || (count && /\b(hon hop|cho chung|chung khoang|lan voi|va ca|dong lanh va|tuoi va|kem va)\b/.test(norm))) return 'mixed';
  if (count && /\b(khong dong|ra dong|say kho|dong hop|da nau|nuoc ep|khong phai)\b/.test(norm)) return 'unknown';
  if (seafood || meat) {
    if (frozen && chilled) return 'mixed';
    if (frozen) return seafood ? 'seafood' : 'beef';
    if (chilled || /\b(thit (bo|ga|heo|lon) mat)\b/.test(norm)) return seafood ? 'fresh-seafood' : 'chilled-meat';
    return seafood ? 'seafood-state' : 'meat-state';
  }
  if (cream) return 'ice-cream';
  if (milk) {
    if (frozen || /\b(tiet trung|uht|sua bot|sua dac|sua me)\b/.test(norm)) return 'unknown';
    return /\b(thanh trung|sua chua|pasteurized|yogurt)\b/.test(norm) ? 'pasteurized-milk' : 'milk-type';
  }
  if (leafy) {
    if (frozen) return 'vegetables';
    if (/\b(rau cu qua|rau qua)\b/.test(norm)) return 'unknown';
    return 'leafy-produce';
  }
  if (tropical || citrus) return frozen ? 'unknown' : tropical ? 'tropical-produce' : 'citrus-produce';
  if (frozen && /\b(thuc pham|hang dong lanh)\b/.test(norm)) return 'frozen-food';
  return undefined;
}
