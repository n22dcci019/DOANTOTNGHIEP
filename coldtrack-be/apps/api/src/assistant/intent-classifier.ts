export type AssistantIntent =
  | 'check_temperature'
  | 'check_door_and_cooling'
  | 'check_threshold_version'
  | 'check_alerts'
  | 'check_shipment_info'
  | 'add_trip_note'
  | 'acknowledge_alert'
  | 'forbidden_change_threshold'
  | 'forbidden_other_data'
  | 'help_capabilities'
  | 'out_of_scope';

export type RoleCode = 'admin' | 'driver' | 'customer';

export type ClassifierSource = 'local' | 'gemini' | 'groq' | 'ollama' | 'local_fallback';

export type ThermalStatusVi = 'Trong ngưỡng' | 'Tiến sát ngưỡng' | 'Vượt ngưỡng' | 'Nghiêm trọng';

const VALID_INTENTS = new Set<AssistantIntent>([
  'check_temperature',
  'check_door_and_cooling',
  'check_threshold_version',
  'check_alerts',
  'check_shipment_info',
  'add_trip_note',
  'acknowledge_alert',
  'forbidden_change_threshold',
  'forbidden_other_data',
  'help_capabilities',
  'out_of_scope',
]);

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

export function evaluateTemperatureStatus(temp: number, min: number, max: number): ThermalStatusVi {
  if (temp >= min && temp <= max) {
    const nearMargin = Math.min(temp - min, max - temp);
    return nearMargin >= 1 ? 'Trong ngưỡng' : 'Tiến sát ngưỡng';
  }
  const exceed = temp < min ? min - temp : temp - max;
  return exceed < 2 ? 'Vượt ngưỡng' : 'Nghiêm trọng';
}

export function formatTempDisplay(value: number): string {
  const fixed = Number.isInteger(value) ? `${value}.0` : value.toFixed(1);
  return `${fixed.replace('.', ',')} °C`;
}

export function formatTempSpoken(value: number): string {
  const rounded = Number(value.toFixed(1));
  const abs = Math.abs(rounded);
  const intPart = Math.trunc(abs);
  const decPart = Math.round((abs - intPart) * 10);
  const prefix = rounded < 0 ? 'âm ' : '';
  if (decPart === 0) {
    return `${prefix}${intPart} độ C`;
  }
  return `${prefix}${intPart} phẩy ${decPart} độ C`;
}

export function formatConfigStatusVi(status: string): string {
  switch (status) {
    case 'applied':
      return 'Đã áp dụng';
    case 'sent':
      return 'Đã gửi thiết bị';
    case 'approved':
      return 'Đã duyệt';
    case 'failed':
      return 'Thất bại';
    case 'superseded':
      return 'Đã thay thế';
    default:
      return status;
  }
}

export function formatTripStatusVi(status: string): string {
  switch (status) {
    case 'scheduled':
      return 'Chờ xuất phát';
    case 'in_transit':
      return 'Đang vận chuyển';
    case 'completed':
      return 'Hoàn thành';
    case 'cancelled':
      return 'Đã hủy';
    default:
      return status;
  }
}

export function formatShipmentStatusVi(status: string): string {
  switch (status) {
    case 'draft':
    case 'pending_review':
      return 'Chờ điều phối duyệt';
    case 'approved':
    case 'scheduled':
      return 'Chờ xuất phát';
    case 'in_transit':
      return 'Đang vận chuyển';
    case 'completed':
      return 'Hoàn thành';
    case 'rejected':
    case 'cancelled':
      return 'Từ chối';
    default:
      return status;
  }
}

export function formatAlertTypeVi(type: string): string {
  switch (type) {
    case 'temp_high':
      return 'Nhiệt độ vượt ngưỡng cao';
    case 'temp_low':
      return 'Nhiệt độ dưới ngưỡng thấp';
    case 'door_open':
      return 'Cửa thùng hàng mở lâu';
    case 'connection_lost':
      return 'Mất kết nối thiết bị';
    default:
      return 'Cảnh báo hệ thống';
  }
}

function containsAny(norm: string, patterns: string[]): boolean {
  return patterns.some(p => norm.includes(p));
}

function extractNoteText(rawText: string): string | undefined {
  const match = rawText.match(/(?:ghi\s*ch[uú]|note|b[aá]o\s*c[aá]o)\s*[:-]?\s*(.+)$/i);
  const extracted = match?.[1]?.trim();
  if (extracted && extracted.length >= 2) {
    return extracted.slice(0, 300);
  }
  return undefined;
}

export function classifyLocalIntent(text: string): { intent: AssistantIntent; noteText?: string } {
  const norm = normalizeVietnamese(text);
  if (!norm) {
    return { intent: 'out_of_scope' };
  }

  // 1. Safety: block voice-triggered threshold / compressor mutations first.
  const mutationVerb = containsAny(norm, [
    'doi nguong',
    'chinh nguong',
    'thay doi nguong',
    'sua nguong',
    'dat nguong',
    'cap nhat nguong',
    'nang nguong',
    'ha nguong',
    'doi nhiet do muc tieu',
    'tat may lanh',
    'ngat may lanh',
    'bat may lanh',
    'chinh may lanh',
  ]);
  if (mutationVerb) {
    return { intent: 'forbidden_change_threshold' };
  }

  // 2. Scope / privacy: asking about other drivers, other customers, or fleet-wide details.
  if (
    containsAny(norm, [
      'xe khac',
      'tai xe khac',
      'chuyen khac',
      'khach hang khac',
      'don cua nguoi khac',
      'tat ca lo hang',
      'tat ca cac xe',
      'toan doi',
      'so dien thoai tai xe',
      'bien so xe',
    ])
  ) {
    return { intent: 'forbidden_other_data' };
  }

  // 3. Confirmation-gated driver actions.
  if (containsAny(norm, ['ghi chu', 'them ghi chu', 'luu ghi chu', 'note'])) {
    return { intent: 'add_trip_note', noteText: extractNoteText(text) };
  }
  if (containsAny(norm, ['xac nhan canh bao', 'da nhan canh bao', 'xac nhan da nhan', 'dong y canh bao'])) {
    return { intent: 'acknowledge_alert' };
  }

  // 4. Operational queries.
  if (containsAny(norm, ['canh bao', 'su co', 'bao dong', 'nguy hiem'])) {
    return { intent: 'check_alerts' };
  }
  if (containsAny(norm, ['phien ban', 'nguong', 'dai nhiet', 'muc tieu', 'version'])) {
    return { intent: 'check_threshold_version' };
  }
  if (
    text.toLowerCase().includes('cửa') ||
    containsAny(norm, ['cua thung', 'dong cua', 'mo cua', 'trang thai cua', 'cua xe', 'cua co mo', 'cua dang', 'may lanh', 'do am', 'ket noi', 'cam bien', 'thung xe'])
  ) {
    return { intent: 'check_door_and_cooling' };
  }
  if (containsAny(norm, ['nhiet do', 'bao nhieu do', 'nong', 'lanh', 'kiem tra nhiet'])) {
    return { intent: 'check_temperature' };
  }
  if (containsAny(norm, ['lo hang', 'hang hoa', 'chuyen xe', 'don hang', 'trang thai', 'thong tin'])) {
    return { intent: 'check_shipment_info' };
  }
  if (containsAny(norm, ['tro giup', 'giup', 'lam duoc gi', 'ho tro gi', 'huong dan', 'quyen'])) {
    return { intent: 'help_capabilities' };
  }

  return { intent: 'out_of_scope' };
}

async function classifyWithFreeLlm(
  text: string,
  provider: 'gemini' | 'groq' | 'ollama',
  env: Record<string, string | undefined>,
): Promise<{ intent: AssistantIntent; noteText?: string } | null> {
  const systemPrompt =
    'You are an intent classifier for ColdTrack cold-chain logistics. ' +
    'Classify the Vietnamese utterance into EXACTLY ONE intent from: ' +
    Array.from(VALID_INTENTS).join(', ') +
    '. Respond ONLY with compact JSON: {"intent":"<enum>","note_text":null}.';

  try {
    let rawContent = '';
    if (provider === 'gemini') {
      const apiKey = env.GEMINI_API_KEY?.trim();
      if (!apiKey) return null;
      const model = env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\nUtterance: ${text}` }] }],
            generationConfig: { temperature: 0, maxOutputTokens: 80 },
          }),
          signal: AbortSignal.timeout(4000),
        },
      );
      if (!res.ok) return null;
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      rawContent = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    } else if (provider === 'groq') {
      const apiKey = env.GROQ_API_KEY?.trim();
      if (!apiKey) return null;
      const model = env.GROQ_MODEL?.trim() || 'llama-3.1-8b-instant';
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0,
          max_tokens: 80,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: text },
          ],
        }),
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      rawContent = json.choices?.[0]?.message?.content ?? '';
    } else {
      const baseUrl = (env.OLLAMA_BASE_URL?.trim() || 'http://127.0.0.1:11434').replace(/\/+$/, '');
      const model = env.OLLAMA_MODEL?.trim() || 'qwen2.5:3b';
      const res = await fetch(`${baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          prompt: `${systemPrompt}\nUtterance: ${text}`,
          stream: false,
          format: 'json',
        }),
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { response?: string };
      rawContent = json.response ?? '';
    }

    const match = rawContent.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]) as { intent?: string; note_text?: string | null };
    if (!parsed.intent || !VALID_INTENTS.has(parsed.intent as AssistantIntent)) {
      return null;
    }
    return {
      intent: parsed.intent as AssistantIntent,
      noteText: typeof parsed.note_text === 'string' && parsed.note_text.trim() ? parsed.note_text.trim() : undefined,
    };
  } catch {
    return null;
  }
}

export async function classifyIntent(
  text: string,
  env: Record<string, string | undefined>,
): Promise<{ intent: AssistantIntent; noteText?: string; classifier: ClassifierSource }> {
  const local = classifyLocalIntent(text);
  // Hard safety pre-check: never let an external LLM override a safety refusal.
  if (local.intent === 'forbidden_change_threshold') {
    return { ...local, classifier: 'local' };
  }

  const provider = (env.ASSISTANT_LLM_PROVIDER?.trim().toLowerCase() || 'local') as
    | 'local'
    | 'gemini'
    | 'groq'
    | 'ollama';
  if (provider === 'gemini' || provider === 'groq' || provider === 'ollama') {
    const llmResult = await classifyWithFreeLlm(text, provider, env);
    if (llmResult) {
      return { ...llmResult, classifier: provider };
    }
    return { ...local, classifier: 'local_fallback' };
  }

  return { ...local, classifier: 'local' };
}

export function evaluateRolePolicy(
  role: RoleCode,
  intent: AssistantIntent,
): {
  allowed: boolean;
  refusalCode?: 'RBAC_FORBIDDEN' | 'UNSAFE_VOICE_MUTATION' | 'OUT_OF_SCOPE';
  displayText?: string;
  spokenText?: string;
} {
  if (intent === 'forbidden_change_threshold') {
    return {
      allowed: false,
      refusalCode: 'UNSAFE_VOICE_MUTATION',
      displayText:
        'Không thể thay đổi ngưỡng nhiệt độ hoặc tắt máy lạnh bằng giọng nói. Việc thiết lập ngưỡng do Người quản lý xác nhận trực tiếp trên màn hình cấu hình.',
      spokenText:
        'Không thể thay đổi ngưỡng nhiệt độ hoặc tắt máy lạnh bằng giọng nói. Vui lòng liên hệ điều phối hoặc xác nhận trực tiếp trên màn hình quản lý.',
    };
  }

  if (intent === 'out_of_scope') {
    const scopeHint =
      role === 'driver'
        ? 'tra cứu thông số chuyến xe được phân công, cảnh báo và ghi chú của bạn'
        : role === 'customer'
          ? 'tra cứu trạng thái, nhiệt độ và cảnh báo của các lô hàng thuộc tài khoản của bạn'
          : 'tra cứu nhanh trạng thái chuyến xe, phiên bản ngưỡng và cảnh báo vận hành';
    return {
      allowed: false,
      refusalCode: 'OUT_OF_SCOPE',
      displayText: `Trợ lý giọng nói ColdTrack không phải chatbot đa năng và chỉ hỗ trợ ${scopeHint}.`,
      spokenText: `Trợ lý chỉ hỗ trợ ${scopeHint}.`,
    };
  }

  if (role === 'driver') {
    if (intent === 'forbidden_other_data') {
      return {
        allowed: false,
        refusalCode: 'RBAC_FORBIDDEN',
        displayText: 'Bạn chỉ được phép xem thông tin chuyến xe đang được phân công cho tài khoản Tài xế của mình.',
        spokenText: 'Bạn chỉ được phép xem thông tin chuyến xe đang được phân công cho chính mình.',
      };
    }
    return { allowed: true };
  }

  if (role === 'customer') {
    if (intent === 'forbidden_other_data' || intent === 'check_door_and_cooling') {
      return {
        allowed: false,
        refusalCode: 'RBAC_FORBIDDEN',
        displayText:
          'Tài khoản Khách hàng chỉ được xem thông tin lô hàng của chính bạn (trạng thái, nhiệt độ, dải yêu cầu và cảnh báo), không hiển thị thông tin xe, tài xế hoặc điều khiển nội bộ.',
        spokenText:
          'Tài khoản khách hàng chỉ được xem thông tin lô hàng của chính bạn, không truy cập được thông tin xe hay tài xế nội bộ.',
      };
    }
    if (intent === 'add_trip_note' || intent === 'acknowledge_alert') {
      return {
        allowed: false,
        refusalCode: 'RBAC_FORBIDDEN',
        displayText: 'Tài khoản Khách hàng chỉ có quyền tra cứu lô hàng cá nhân, không thực hiện thao tác vận hành chuyến.',
        spokenText: 'Tài khoản khách hàng chỉ có quyền tra cứu lô hàng cá nhân.',
      };
    }
    return { allowed: true };
  }

  // Admin: read-only operational queries allowed; voice mutations refused so changes go through Hình 4.8 confirmation UI.
  if (intent === 'add_trip_note' || intent === 'acknowledge_alert') {
    return {
      allowed: false,
      refusalCode: 'UNSAFE_VOICE_MUTATION',
      displayText: 'Vui lòng thực hiện thao tác xác nhận trực tiếp trên màn hình quản lý.',
      spokenText: 'Vui lòng thực hiện thao tác xác nhận trực tiếp trên màn hình quản lý.',
    };
  }

  return { allowed: true };
}

export function roleSuggestions(role: RoleCode): string[] {
  if (role === 'driver') {
    return [
      'Kiểm tra nhiệt độ',
      'Có cảnh báo gì không?',
      'Kiểm tra cửa và máy lạnh',
      'Phiên bản ngưỡng hiện tại',
    ];
  }
  if (role === 'customer') {
    return [
      'Trạng thái lô hàng của tôi',
      'Nhiệt độ lô hàng hiện tại',
      'Ngưỡng nhiệt độ yêu cầu',
      'Lô hàng có cảnh báo gì không?',
    ];
  }
  return [
    'Tổng quan chuyến đang chạy',
    'Có cảnh báo nào đang mở?',
    'Kiểm tra phiên bản ngưỡng',
  ];
}

export function roleScopeLabel(role: RoleCode): string {
  if (role === 'driver') return 'Phạm vi cá nhân • Tài xế';
  if (role === 'customer') return 'Phạm vi cá nhân • Khách hàng';
  return 'Phạm vi vận hành • Người quản lý';
}
