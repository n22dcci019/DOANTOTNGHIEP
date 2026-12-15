import { identifyCargo } from '../../../coldtrack-be/libs/cargo-match';
import { cargoCatalog, type CargoId } from '../../../coldtrack-be/libs/cargo-catalog';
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
  defaultMin: cargoCatalog['frozen-food'].min,
  defaultMax: cargoCatalog['frozen-food'].max,
  nearMargin: 1,
  criticalMargin: 2,
};

export function buildProductCatalog(temperature: TemperatureConfig): (ProductPreset & { min: number; max: number })[] {
  function preset(id: CargoId) {
    const item = cargoCatalog[id];
    const min = id === 'frozen-food' ? temperature.defaultMin : item.min;
    const max = id === 'frozen-food' ? temperature.defaultMax : item.max;
    return { id, ...item, min, max, target: (min + max) / 2, tolerance: (max - min) / 2 };
  }

  return [
    // 1. Thực phẩm đông lạnh (Báo cáo mục 1.3: <= -18 °C)
    {
      ...preset('frozen-food'),
      sourceType: 'report',
      standard: 'Báo cáo mục 1.3 · FAO/UNEP & TCVN 9771:2013 (≤ -18 °C)',
      note: 'Duy trì ổn định từ -18 °C trở xuống nhằm ức chế hoàn toàn vi sinh vật và giữ nguyên chất lượng hàng đông lạnh.',
    },
    {
      ...preset('beef'),
      sourceType: 'report',
      standard: 'Báo cáo mục 1.3 · FAO/UNEP & TCVN 9771:2013 (-22 °C đến -18 °C)',
      note: 'Giữ tâm thịt đạt tối đa -18 °C, hạn chế dao động nhiệt độ để tránh mất nước và chảy dịch khi rã đông.',
    },
    {
      ...preset('seafood'),
      sourceType: 'report',
      standard: 'Báo cáo mục 1.3 · QCVN 02-09:2009/BNNPTNT & FAO (-22 °C đến -18 °C)',
      note: 'Thủy hải sản giàu protein và nước, cần bảo quản đông sâu ≤ -18 °C để ngăn oxy hóa và biến chất.',
    },
    {
      ...preset('ice-cream'),
      sourceType: 'web',
      standard: 'Khuyến nghị quốc tế · Codex STAN 207-1999 & USDA/ASHRAE (-25 °C đến -20 °C)',
      note: 'Kem rất nhạy cảm với sốc nhiệt; tránh tăng quá -18 °C để không gây tái kết tinh tinh thể đá làm xốp nhám.',
    },
    {
      ...preset('vegetables'),
      sourceType: 'web',
      standard: 'Khuyến nghị quốc tế · Codex STAN 320:2015 & TCVN 11511:2016 (≤ -18 °C)',
      note: 'Duy trì liên tục từ -18 °C trở xuống để giữ màu sắc, độ giòn và hàm lượng vitamin của rau củ cấp đông nhanh.',
    },

    // 2. Thực phẩm tươi sống, thịt mát & sữa (Báo cáo mục 1.3: 0 °C -> +4 °C)
    {
      ...preset('chilled-meat'),
      sourceType: 'report',
      standard: 'Báo cáo mục 1.3 · FAO/UNEP & TCVN 7046:2019 (0 °C đến +4 °C)',
      note: 'Bảo quản lạnh mát sát điểm đóng băng nhưng không đông đá nhằm giữ độ tươi mềm và ức chế vi khuẩn.',
    },
    {
      ...preset('fresh-seafood'),
      sourceType: 'web',
      standard: 'Khuyến nghị quốc tế · FAO / Codex thủy sản tươi (0 °C đến +2 °C)',
      note: 'Giữ sát điểm đóng băng 0 °C đến +2 °C kết hợp đá vảy để hạn chế tối đa vi khuẩn ưa lạnh.',
    },
    {
      ...preset('pasteurized-milk'),
      sourceType: 'report',
      standard: 'Báo cáo mục 1.3 · FAO/UNEP & Codex sữa (0 °C đến +4 °C, tối ưu +2 °C đến +4 °C)',
      note: 'Tuyệt đối không để đông băng (gây tách lớp sữa/sữa chua) và không vượt quá +4 °C để tránh lên men chua.',
    },

    // 3. Thuốc, dược phẩm & vắc-xin (Báo cáo mục 1.3: WHO TRS 961, GSP 12/VBHN-BYT, GDP 10/VBHN-BYT, TT 13/2026/TT-BYT)
    {
      ...preset('vaccine'),
      sourceType: 'report',
      standard: 'Báo cáo mục 1.3 · WHO TRS 961 (Annex 9), GSP 12/VBHN-BYT, GDP 10/VBHN-BYT, TT 13/2026/TT-BYT (+2 °C đến +8 °C)',
      note: 'Kiểm soát nghiêm ngặt từ +2 °C đến +8 °C và tuyệt đối tránh đông băng (≤ 0 °C) làm hỏng cấu trúc hoạt chất.',
    },
    {
      ...preset('cool-pharma'),
      sourceType: 'report',
      standard: 'Báo cáo mục 1.3 · GSP (12/VBHN-BYT / TT 36/2018/TT-BYT) & GDP 10/VBHN-BYT (+8 °C đến +15 °C)',
      note: 'Áp dụng cho dược phẩm nhạy cảm với nhiệt độ phòng cao; duy trì môi trường mát ổn định từ +8 °C đến +15 °C.',
    },
    {
      ...preset('ambient-pharma'),
      sourceType: 'web',
      standard: 'Khuyến nghị chuẩn dược · GSP 12/VBHN-BYT & WHO / USP <659> (+15 °C đến +25 °C)',
      note: 'Dành cho thuốc viên, kháng sinh và dung dịch thông thường cần chống nóng trong vận chuyển đường dài.',
    },
    {
      ...preset('frozen-vaccine'),
      sourceType: 'web',
      standard: 'Khuyến nghị chuẩn y tế · WHO Cold Chain & GSP 12/VBHN-BYT (-20 °C đến -15 °C)',
      note: 'Áp dụng cho một số vắc-xin hoặc sinh phẩm đặc thù yêu cầu bảo quản đông sâu theo khuyến cáo nhà sản xuất.',
    },

    // 4. Nông sản tươi & Rau củ quả (Báo cáo mục 1.3 + USDA Handbook 66 / FAO / TCVN 10924:2015)
    {
      ...preset('tropical-produce'),
      sourceType: 'report',
      standard: 'Báo cáo mục 1.3 · FAO/UNEP & USDA Handbook 66 (+10 °C đến +15 °C)',
      note: 'Duy trì +10 °C đến +15 °C để tránh tổn thương lạnh (chilling injury) gây thâm vỏ và sượng ruột nông sản nhiệt đới.',
    },
    {
      ...preset('leafy-produce'),
      sourceType: 'web',
      standard: 'Khuyến nghị quốc tế · USDA Handbook 66, ASHRAE & TCVN 10924:2015 (0 °C đến +4 °C)',
      note: 'Rau ăn lá và rau củ ôn đới hô hấp mạnh sau thu hoạch; giữ 0 °C đến +4 °C (không đóng băng) để giữ độ tươi giòn.',
    },
    {
      ...preset('citrus-produce'),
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

  const id = identifyCargo(nameOrId);
  return catalog.find(item => item.id === id);
}
