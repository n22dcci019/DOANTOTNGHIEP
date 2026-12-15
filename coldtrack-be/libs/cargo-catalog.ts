// Shared by the shipment form and assistant. Only catalog values may fill a draft.
export const cargoCatalog = {
  'frozen-food': { label: 'Thực phẩm đông lạnh tổng hợp', category: 'frozen', min: -20, max: -18 },
  'beef': { label: 'Thịt bò / Thịt đông lạnh', category: 'frozen', min: -21, max: -18 },
  'seafood': { label: 'Thủy hải sản đông lạnh', category: 'frozen', min: -22, max: -18 },
  'ice-cream': { label: 'Kem', category: 'frozen', min: -24, max: -20 },
  'vegetables': { label: 'Rau củ đông lạnh (IQF)', category: 'frozen', min: -20, max: -18 },
  'chilled-meat': { label: 'Thịt mát & Thực phẩm tươi chế biến', category: 'chilled', min: 0, max: 4 },
  'fresh-seafood': { label: 'Thủy hải sản tươi sống (ướp lạnh)', category: 'chilled', min: 0, max: 2 },
  'pasteurized-milk': { label: 'Sữa thanh trùng & Chế phẩm sữa', category: 'chilled', min: 2, max: 4 },
  'vaccine': { label: 'Vắc-xin & Sinh phẩm y tế', category: 'pharma', min: 2, max: 8 },
  'cool-pharma': { label: 'Thuốc / Dược phẩm bảo quản mát', category: 'pharma', min: 8, max: 15 },
  'ambient-pharma': { label: 'Thuốc / Dược phẩm nhiệt độ phòng kiểm soát', category: 'pharma', min: 15, max: 25 },
  'frozen-vaccine': { label: 'Vắc-xin / Sinh phẩm đông sâu', category: 'pharma', min: -20, max: -15 },
  'tropical-produce': { label: 'Nông sản & Trái cây nhiệt đới (xoài, chuối, thanh long, bơ…)', category: 'produce', min: 10, max: 15 },
  'leafy-produce': { label: 'Nông sản: Rau ăn lá & Rau ăn củ tươi (xà lách, cải, cà rốt, dâu tây…)', category: 'produce', min: 0, max: 4 },
  'citrus-produce': { label: 'Nông sản: Trái cây có múi & Củ quả nhạy lạnh trung bình (cam, chanh, bưởi, ớt chuông…)', category: 'produce', min: 5, max: 8 },
} as const;

export type CargoId = keyof typeof cargoCatalog;
