import type { TemperatureConfig } from '../services/adminTypes';
import type { ProductCategory, ProductPreset } from '../services/customerTypes';

export const PRODUCT_CATEGORIES: { id: ProductCategory; label: string; shortLabel: string }[] = [
  { id: 'frozen', label: 'Thực phẩm đông lạnh', shortLabel: 'Đông lạnh' },
  { id: 'chilled', label: 'Thực phẩm tươi mát & Sữa', shortLabel: 'Tươi mát & Sữa' },
  { id: 'pharma', label: 'Thuốc, dược phẩm & Vắc-xin', shortLabel: 'Thuốc & Vắc-xin' },
  { id: 'produce', label: 'Nông sản tươi & Rau củ quả', shortLabel: 'Nông sản' },
];

export const SYSTEM_TEMPERATURE_DEFAULTS: TemperatureConfig = {
  min: -25,
  max: 25,
  defaultMin: -20,
  defaultMax: -18,
  nearMargin: 1,
  criticalMargin: 2,
};

export function buildProductCatalog(temperature: TemperatureConfig): ProductPreset[] {
  const frozenDefaultTarget = (temperature.defaultMin + temperature.defaultMax) / 2;
  const frozenDefaultTolerance = (temperature.defaultMax - temperature.defaultMin) / 2;

  return [
    // 1. Thực phẩm đông lạnh (Báo cáo mục 1.3: <= -18 °C)
    {
      id: 'frozen-food',
      label: 'Thực phẩm đông lạnh tổng hợp',
      category: 'frozen',
      target: frozenDefaultTarget,
      tolerance: frozenDefaultTolerance,
      min: temperature.defaultMin,
      max: temperature.defaultMax,
      sourceType: 'report',
      standard: 'Báo cáo mục 1.3 · FAO/UNEP & TCVN 9771:2013 (≤ -18 °C)',
      note: 'Duy trì ổn định từ -18 °C trở xuống nhằm ức chế hoàn toàn vi sinh vật và giữ nguyên chất lượng hàng đông lạnh.',
    },
    {
      id: 'beef',
      label: 'Thịt bò / Thịt đông lạnh',
      category: 'frozen',
      target: -19.5,
      tolerance: 1.5,
      min: -21,
      max: -18,
      sourceType: 'report',
      standard: 'Báo cáo mục 1.3 · FAO/UNEP & TCVN 9771:2013 (-22 °C đến -18 °C)',
      note: 'Giữ tâm thịt đạt tối đa -18 °C, hạn chế dao động nhiệt độ để tránh mất nước và chảy dịch khi rã đông.',
    },
    {
      id: 'seafood',
      label: 'Thủy hải sản đông lạnh',
      category: 'frozen',
      target: -20,
      tolerance: 2,
      min: -22,
      max: -18,
      sourceType: 'report',
      standard: 'Báo cáo mục 1.3 · QCVN 02-09:2009/BNNPTNT & FAO (-22 °C đến -18 °C)',
      note: 'Thủy hải sản giàu protein và nước, cần bảo quản đông sâu ≤ -18 °C để ngăn oxy hóa và biến chất.',
    },
    {
      id: 'ice-cream',
      label: 'Kem',
      category: 'frozen',
      target: -22,
      tolerance: 2,
      min: -24,
      max: -20,
      sourceType: 'web',
      standard: 'Khuyến nghị quốc tế · Codex STAN 207-1999 & USDA/ASHRAE (-25 °C đến -20 °C)',
      note: 'Kem rất nhạy cảm với sốc nhiệt; tránh tăng quá -18 °C để không gây tái kết tinh tinh thể đá làm xốp nhám.',
    },
    {
      id: 'vegetables',
      label: 'Rau củ đông lạnh (IQF)',
      category: 'frozen',
      target: -19,
      tolerance: 1,
      min: -20,
      max: -18,
      sourceType: 'web',
      standard: 'Khuyến nghị quốc tế · Codex STAN 320:2015 & TCVN 11511:2016 (≤ -18 °C)',
      note: 'Duy trì liên tục từ -18 °C trở xuống để giữ màu sắc, độ giòn và hàm lượng vitamin của rau củ cấp đông nhanh.',
    },

    // 2. Thực phẩm tươi sống, thịt mát & sữa (Báo cáo mục 1.3: 0 °C -> +4 °C)
    {
      id: 'chilled-meat',
      label: 'Thịt mát & Thực phẩm tươi chế biến',
      category: 'chilled',
      target: 2,
      tolerance: 2,
      min: 0,
      max: 4,
      sourceType: 'report',
      standard: 'Báo cáo mục 1.3 · FAO/UNEP & TCVN 7046:2019 (0 °C đến +4 °C)',
      note: 'Bảo quản lạnh mát sát điểm đóng băng nhưng không đông đá nhằm giữ độ tươi mềm và ức chế vi khuẩn.',
    },
    {
      id: 'fresh-seafood',
      label: 'Thủy hải sản tươi sống (ướp lạnh)',
      category: 'chilled',
      target: 1,
      tolerance: 1,
      min: 0,
      max: 2,
      sourceType: 'web',
      standard: 'Khuyến nghị quốc tế · FAO / Codex thủy sản tươi (0 °C đến +2 °C)',
      note: 'Giữ sát điểm đóng băng 0 °C đến +2 °C kết hợp đá vảy để hạn chế tối đa vi khuẩn ưa lạnh.',
    },
    {
      id: 'pasteurized-milk',
      label: 'Sữa thanh trùng & Chế phẩm sữa',
      category: 'chilled',
      target: 3,
      tolerance: 1,
      min: 2,
      max: 4,
      sourceType: 'report',
      standard: 'Báo cáo mục 1.3 · FAO/UNEP & Codex sữa (0 °C đến +4 °C, tối ưu +2 °C đến +4 °C)',
      note: 'Tuyệt đối không để đông băng (gây tách lớp sữa/sữa chua) và không vượt quá +4 °C để tránh lên men chua.',
    },

    // 3. Thuốc, dược phẩm & vắc-xin (Báo cáo mục 1.3: WHO TRS 961, GSP 12/VBHN-BYT, GDP 10/VBHN-BYT, TT 13/2026/TT-BYT)
    {
      id: 'vaccine',
      label: 'Vắc-xin & Sinh phẩm y tế',
      category: 'pharma',
      target: 5,
      tolerance: 3,
      min: 2,
      max: 8,
      sourceType: 'report',
      standard: 'Báo cáo mục 1.3 · WHO TRS 961 (Annex 9), GSP 12/VBHN-BYT, GDP 10/VBHN-BYT, TT 13/2026/TT-BYT (+2 °C đến +8 °C)',
      note: 'Kiểm soát nghiêm ngặt từ +2 °C đến +8 °C và tuyệt đối tránh đông băng (≤ 0 °C) làm hỏng cấu trúc hoạt chất.',
    },
    {
      id: 'cool-pharma',
      label: 'Thuốc / Dược phẩm bảo quản mát',
      category: 'pharma',
      target: 11.5,
      tolerance: 3.5,
      min: 8,
      max: 15,
      sourceType: 'report',
      standard: 'Báo cáo mục 1.3 · GSP (12/VBHN-BYT / TT 36/2018/TT-BYT) & GDP 10/VBHN-BYT (+8 °C đến +15 °C)',
      note: 'Áp dụng cho dược phẩm nhạy cảm với nhiệt độ phòng cao; duy trì môi trường mát ổn định từ +8 °C đến +15 °C.',
    },
    {
      id: 'ambient-pharma',
      label: 'Thuốc / Dược phẩm nhiệt độ phòng kiểm soát',
      category: 'pharma',
      target: 20,
      tolerance: 5,
      min: 15,
      max: 25,
      sourceType: 'web',
      standard: 'Khuyến nghị chuẩn dược · GSP 12/VBHN-BYT & WHO / USP <659> (+15 °C đến +25 °C)',
      note: 'Dành cho thuốc viên, kháng sinh và dung dịch thông thường cần chống nóng trong vận chuyển đường dài.',
    },
    {
      id: 'frozen-vaccine',
      label: 'Vắc-xin / Sinh phẩm đông sâu',
      category: 'pharma',
      target: -17.5,
      tolerance: 2.5,
      min: -20,
      max: -15,
      sourceType: 'web',
      standard: 'Khuyến nghị chuẩn y tế · WHO Cold Chain & GSP 12/VBHN-BYT (-20 °C đến -15 °C)',
      note: 'Áp dụng cho một số vắc-xin hoặc sinh phẩm đặc thù yêu cầu bảo quản đông sâu theo khuyến cáo nhà sản xuất.',
    },

    // 4. Nông sản tươi & Rau củ quả (Báo cáo mục 1.3 + USDA Handbook 66 / FAO / TCVN 10924:2015)
    {
      id: 'tropical-produce',
      label: 'Nông sản & Trái cây nhiệt đới (xoài, chuối, thanh long, bơ…)',
      category: 'produce',
      target: 12.5,
      tolerance: 2.5,
      min: 10,
      max: 15,
      sourceType: 'report',
      standard: 'Báo cáo mục 1.3 · FAO/UNEP & USDA Handbook 66 (+10 °C đến +15 °C)',
      note: 'Duy trì +10 °C đến +15 °C để tránh tổn thương lạnh (chilling injury) gây thâm vỏ và sượng ruột nông sản nhiệt đới.',
    },
    {
      id: 'leafy-produce',
      label: 'Nông sản: Rau ăn lá & Rau ăn củ tươi (xà lách, cải, cà rốt, dâu tây…)',
      category: 'produce',
      target: 2,
      tolerance: 2,
      min: 0,
      max: 4,
      sourceType: 'web',
      standard: 'Khuyến nghị quốc tế · USDA Handbook 66, ASHRAE & TCVN 10924:2015 (0 °C đến +4 °C)',
      note: 'Rau ăn lá và rau củ ôn đới hô hấp mạnh sau thu hoạch; giữ 0 °C đến +4 °C (không đóng băng) để giữ độ tươi giòn.',
    },
    {
      id: 'citrus-produce',
      label: 'Nông sản: Trái cây có múi & Củ quả nhạy lạnh trung bình (cam, chanh, bưởi, ớt chuông…)',
      category: 'produce',
      target: 6.5,
      tolerance: 1.5,
      min: 5,
      max: 8,
      sourceType: 'web',
      standard: 'Khuyến nghị quốc tế · USDA Handbook 66 & FAO (+5 °C đến +8 °C)',
      note: 'Phù hợp trái cây có múi và quả nhạy lạnh trung bình; không xếp chung khoang với rau lá (0–4 °C) hoặc trái cây nhiệt đới (10–15 °C).',
    },
  ];
}

export function findProductStandard(nameOrId: string, products?: ProductPreset[]): ProductPreset | undefined {
  const catalog = products ?? buildProductCatalog(SYSTEM_TEMPERATURE_DEFAULTS);
  const raw = nameOrId.trim().toLowerCase();
  if (!raw) return undefined;

  const exact = catalog.find(item => item.id.toLowerCase() === raw || item.label.toLowerCase() === raw);
  if (exact) return exact;

  const byId = (id: string) => catalog.find(item => item.id === id);

  if (raw.includes('vắc-xin đông') || raw.includes('đông sâu')) return byId('frozen-vaccine');
  if (raw.includes('vắc-xin') || raw.includes('vaccine') || raw.includes('sinh phẩm')) return byId('vaccine');
  if ((raw.includes('thuốc') || raw.includes('dược phẩm')) && (raw.includes('phòng') || raw.includes('thường'))) {
    return byId('ambient-pharma');
  }
  if (raw.includes('thuốc') || raw.includes('dược phẩm')) return byId('cool-pharma');
  if (raw.includes('kem')) return byId('ice-cream');
  if (raw.includes('thịt bò') || raw.includes('thịt đông')) return byId('beef');
  if (raw.includes('thịt mát') || raw.includes('thịt tươi')) return byId('chilled-meat');
  if (raw.includes('sữa')) return byId('pasteurized-milk');
  if (raw.includes('hải sản tươi') || raw.includes('thủy sản tươi')) return byId('fresh-seafood');
  if (raw.includes('hải sản') || raw.includes('thủy sản') || raw.includes('tôm') || raw.includes('cá')) return byId('seafood');
  if (raw.includes('rau củ đông') || raw.includes('iqf')) return byId('vegetables');
  if (
    raw.includes('nhiệt đới') ||
    raw.includes('xoài') ||
    raw.includes('chuối') ||
    raw.includes('thanh long') ||
    raw.includes('bơ') ||
    raw.includes('sầu riêng')
  ) {
    return byId('tropical-produce');
  }
  if (raw.includes('có múi') || raw.includes('cam') || raw.includes('chanh') || raw.includes('bưởi') || raw.includes('ớt chuông')) {
    return byId('citrus-produce');
  }
  if (raw.includes('nông sản') || raw.includes('rau') || raw.includes('củ') || raw.includes('trái cây') || raw.includes('dâu')) {
    return byId('leafy-produce');
  }
  if (raw.includes('đông lạnh')) return byId('frozen-food');
  return undefined;
}
