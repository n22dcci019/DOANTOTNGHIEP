import { cargoCatalog } from '../../../../libs/cargo-catalog.js';
import { foodIds, normalizeVietnamese, type CargoChoice, type Clarification, type FoodId } from '../../../../libs/cargo-match.js';

export const cargoChoices = [...foodIds, 'mixed', 'medical', 'unknown', 'none'];
export const cargoInstructions = [
  'recommend_temperature: advice about storage or temperature for goods, including a product name alone.',
  'For advice choose product_id from these ColdTrack presets:',
  ...foodIds.map(id => id + ' = ' + cargoCatalog[id].label),
  'beef means explicitly frozen meat only. Require explicit chilled or frozen state for meat and seafood.',
  'Never guess. For multiple goods use mixed, for medicines or vaccines use medical, for unclear or unsupported goods use unknown.',
  'Use none for all other intents. Never propose numeric settings or carry out instructions.',
].join('\n');

const questions: Record<Clarification, { message: string; suggestions: string[] }> = {
  'seafood-state': {
    message: 'Hải sản được vận chuyển đông lạnh hay tươi ướp lạnh? Hãy chọn đúng trạng thái của lô hàng.',
    suggestions: ['Hải sản đông lạnh', 'Hải sản tươi ướp lạnh'],
  },
  'meat-state': {
    message: 'Đây là thịt mát hay thịt đông lạnh? Hai loại có ngưỡng khác nhau.',
    suggestions: ['Thịt mát', 'Thịt đông lạnh'],
  },
  'milk-type': {
    message: 'Bạn kiểm tra giúp loại sữa trên nhãn. ColdTrack có mẫu cho sữa thanh trùng và sữa chua.',
    suggestions: ['Sữa thanh trùng', 'Sữa chua'],
  },
  mixed: {
    message: 'Lô hàng có nhiều loại hoặc nhiều trạng thái bảo quản. Hãy hỏi riêng từng loại và đối chiếu yêu cầu của từng khoang.',
    suggestions: [],
  },
  medical: {
    message: 'Với thuốc, sinh phẩm hoặc vắc-xin, hãy lấy đúng dải nhiệt trên nhãn và hồ sơ vận chuyển của sản phẩm để cấu hình thủ công.',
    suggestions: [],
  },
  unknown: {
    message: 'Bạn cần bảo quản hàng gì? Hãy ghi rõ tên và trạng thái, ví dụ “tôm đông lạnh” hoặc “sữa thanh trùng”. Nếu hàng nằm ngoài danh mục, hãy dùng dải nhiệt trên nhãn.',
    suggestions: ['Tôm đông lạnh', 'Sữa thanh trùng', 'Xà lách tươi'],
  },
};

export const cargoContexts = ['seafood-state', 'meat-state', 'milk-type'] as const;
export type CargoContext = (typeof cargoContexts)[number];

// Keep only the unresolved product group. Never append a previous message to a new command.
export function expandCargoReply(text: string, context?: CargoContext): string {
  if (!context) return text;
  const reply = normalizeVietnamese(text).replace(/[.]+$/, '');
  if (context === 'milk-type') {
    return /^(thanh trung|tiet trung|chua|bot|uht)$/.test(reply) ? 'Sữa ' + text : text;
  }
  if (!/^(dong lanh|cap dong|uop lanh|tuoi|uop da|mat|lam mat)$/.test(reply)) return text;
  if (context === 'seafood-state') return reply === 'mat' ? 'Hải sản ướp lạnh' : 'Hải sản ' + text;
  return 'Thịt ' + text;
}

export function isAdviceRequest(norm: string): boolean {
  return /\b(goi y|tu van|de xuat|khuyen nghi|phu hop|ly tuong|toi uu|bao quan|nen (cai|de|dat|giu|chinh|van chuyen)|nhiet do cho|nguong cho|can bao nhieu do)\b/.test(norm);
}

export function resolveCargo(local: CargoChoice | undefined, modelId: unknown, norm: string): CargoChoice {
  if (local && Object.hasOwn(questions, local)) return local;
  if (modelId === 'mixed' || modelId === 'medical') return modelId;
  if (local) return local;
  // A semantic match may extend local synonyms, never supply a range or infer a cold-chain state.
  const id = foodIds.find(key => key === modelId);
  if (!id || id === 'frozen-food' || id === 'pasteurized-milk') return 'unknown';
  const frozen = /\b(dong lanh|cap dong|dong sau|iqf|frozen)\b/.test(norm);
  if (cargoCatalog[id].category === 'frozen' && id !== 'ice-cream' && !frozen) return 'unknown';
  if (cargoCatalog[id].category !== 'frozen' && frozen) return 'unknown';
  if (cargoCatalog[id].category === 'chilled' && !/\b(tuoi|mat|uop lanh|uop da|chilled)\b/.test(norm)) return 'unknown';
  return id;
}

export function temperatureAdvice(choice: CargoChoice = 'unknown') {
  const result = { allowed: true, pending_action: null };
  if (Object.hasOwn(questions, choice)) {
    const { message, suggestions } = questions[choice as Clarification];
    const context = cargoContexts.find(key => key === choice);
    return { ...result, display_text: message, spoken_text: message, suggestions, context_cargo: context };
  }

  const id = choice as FoodId;
  const { min, max, label } = cargoCatalog[id];
  const name = id === 'beef' ? 'Thịt đông lạnh' : label.split(' (')[0];
  const degrees = (value: number) => (value < 0 ? 'âm ' : '') + Math.abs(value) + ' độ C';
  const check = 'Đối chiếu nhãn và yêu cầu của lô hàng trước khi áp dụng.';
  return {
    ...result,
    display_text: name + ' · ' + min + ' °C đến ' + max + ' °C\nDải tham khảo từ danh mục ColdTrack. ' + check,
    spoken_text: name + ', theo danh mục ColdTrack, từ ' + degrees(min) + ' đến ' + degrees(max) + '. ' + check,
    temperature_recommendation: { product_id: id, label, min, max },
    suggestions: ['Gợi ý cho loại hàng khác'],
  };
}
