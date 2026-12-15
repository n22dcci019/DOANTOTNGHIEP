import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { cargoCatalog } from '../libs/cargo-catalog.js';
import { foodIds } from '../libs/cargo-match.js';
import { expandCargoReply, temperatureAdvice } from '../apps/api/src/assistant/cargo-temperature.js';
import {
  classifyLocalIntent,
  classifyIntent,
  deviceReferences,
  roleSuggestions,
  evaluateRolePolicy,
  evaluateTemperatureStatus,
  formatTempSpoken,
} from '../apps/api/src/assistant/intent-classifier.js';

describe('Gemini and offline routing', () => {
  const config = { ASSISTANT_LLM_PROVIDER: 'gemini', GEMINI_API_KEY: 'fixture-key' };
  const candidate = (intent: string) => Response.json({
    candidates: [{ content: { parts: [{ text: JSON.stringify({ intent }) }] } }],
  });

  afterEach(() => { jest.restoreAllMocks(); });

  it('uses a validated Gemini result and keeps the key out of the URL', async () => {
    const request = jest.spyOn(globalThis, 'fetch').mockResolvedValue(candidate('check_temperature'));
    const result = await classifyIntent('Mức nhiệt bây giờ ra sao?', config);
    expect(result).toEqual({ classifier: 'gemini', intent: 'check_temperature' });
    const [url, options] = request.mock.calls[0];
    expect(String(url)).toMatch(/^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-3\.1-flash-lite:generateContent$/);
    expect(options?.headers).toMatchObject({ 'x-goog-api-key': config.GEMINI_API_KEY });
    expect(String(options?.body)).not.toContain(config.GEMINI_API_KEY);
  });

  it('uses the local intent when Gemini is unavailable or returns an unsafe action', async () => {
    const request = jest.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockResolvedValueOnce(candidate('unrecognized'))
      .mockResolvedValueOnce(candidate('acknowledge_alert'))
      .mockRejectedValueOnce(new Error('timeout'));
    for (const env of [{ ASSISTANT_LLM_PROVIDER: 'gemini' }, config, config, config, config]) {
      expect(await classifyIntent('Có cảnh báo nào đang mở?', env)).toMatchObject({
        intent: 'check_alerts', classifier: 'local_fallback',
      });
    }
    expect(request).toHaveBeenCalledTimes(4);
  });

  it('keeps refusals and the actual note text on the server', async () => {
    const request = jest.spyOn(globalThis, 'fetch').mockResolvedValue(candidate('check_temperature'));
    expect(await classifyIntent('Tắt máy lạnh', config)).toMatchObject({ intent: 'forbidden_change_threshold' });
    expect(await classifyIntent('Ghi chú: xe đang dừng', config)).toMatchObject({ noteText: 'xe đang dừng' });
    expect(request).not.toHaveBeenCalled();
  });

  it('recognizes the suggestions for each role, fleet follow-ups and vehicle identifiers', () => {
    for (const role of ['admin', 'driver', 'customer'] as const) {
      for (const question of roleSuggestions(role)) {
        expect(evaluateRolePolicy(role, classifyLocalIntent(question).intent).allowed).toBe(true);
      }
    }
    expect(classifyLocalIntent('Hiện có bao nhiêu chuyến đang chạy?').intent).toBe('check_shipment_info');
    expect(classifyLocalIntent('Xe nào mất kết nối?').intent).toBe('check_offline');
    expect(classifyLocalIntent('Xe nào đang quá nhiệt?').intent).toBe('check_excursions');
    expect(deviceReferences('So sánh CT-001 với SIM-02')).toEqual(['CT001', 'SIM02']);
    expect(deviceReferences('Lô CT-2026-3E21')).toEqual([]);
  });
});

describe('Cargo advice', () => {
  afterEach(() => { jest.restoreAllMocks(); });

  it.each(foodIds)('recognizes the saved shipment label for %s and uses its catalog bounds', id => {
    const { label, min, max } = cargoCatalog[id];
    const result = classifyLocalIntent('Gợi ý nhiệt độ cho ' + label);
    expect(result).toMatchObject({ intent: 'recommend_temperature', cargo: id });
    expect(temperatureAdvice(result.cargo)).toMatchObject({
      pending_action: null,
      temperature_recommendation: { product_id: id, min, max },
    });
    expect(min).toBeGreaterThanOrEqual(-25);
    expect(max).toBeLessThanOrEqual(26);
    expect(max - min).toBeGreaterThanOrEqual(2);
  });

  it.each([
    ['Tôm đông lạnh nên để bao nhiêu độ?', 'seafood'],
    ['Ca hoi uop lanh', 'fresh-seafood'],
    ['Gợi ý nhiệt độ cho bạch tuộc cấp đông', 'seafood'],
    ['Gợi ý nhiệt độ cho sữa thanh trùng', 'pasteurized-milk'],
    ['Nên đặt ngưỡng nhiệt độ cho thịt bò mát thế nào?', 'chilled-meat'],
    ['Gợi ý nhiệt độ cho thịt bò đông lạnh', 'beef'],
    ['Rau củ cấp đông IQF', 'vegetables'],
    ['Xoài tươi', 'tropical-produce'],
  ])('routes %s when Gemini is unavailable', async (question, cargo) => {
    expect(await classifyIntent(question, { ASSISTANT_LLM_PROVIDER: 'gemini' })).toMatchObject({
      intent: 'recommend_temperature', cargo, classifier: 'local_fallback',
    });
  });

  it.each([
    'Thịt bò', 'Hải sản', 'Sữa', 'Sữa tiệt trùng', 'Vắc-xin đông sâu', 'Thuốc bảo quản mát',
    'Kem và tôm đông lạnh', 'Thịt mát chở chung xoài', 'Gợi ý nhiệt độ cho hoa lan', 'Gợi ý nhiệt độ theo loại hàng',
  ])('asks for details without a draft for %s', question => {
    const result = classifyLocalIntent(question);
    expect(result.intent).toBe('recommend_temperature');
    const reply = temperatureAdvice(result.cargo);
    expect(reply).not.toHaveProperty('temperature_recommendation');
    expect(reply.pending_action).toBeNull();
  });

  it('accepts only a catalog id, ignoring model numbers and preventing an ambiguous state from becoming a draft', async () => {
    const response = (product_id: string) => Response.json({
      candidates: [{ content: { parts: [{ text: JSON.stringify({
        intent: 'recommend_temperature', product_id, min: -99, max: 88,
      }) }] } }],
    });
    jest.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(response('seafood'))
      .mockResolvedValueOnce(response('beef'))
      .mockResolvedValueOnce(response('invalid'));
    const config = { GEMINI_API_KEY: 'fixture' };
    const result = await classifyIntent('Cồi sò điệp cấp đông nên để bao nhiêu độ?', config);
    expect(result).toMatchObject({ classifier: 'gemini', cargo: 'seafood' });
    expect(temperatureAdvice(result.cargo)).toMatchObject({ temperature_recommendation: { min: -22, max: -18 } });
    expect((await classifyIntent('Thịt bò', config)).cargo).toBe('meat-state');
    expect((await classifyIntent('Gợi ý nhiệt độ cho đá', config)).cargo).toBe('unknown');
  });

  it('resolves short replies only for an open clarification and preserves independent questions', () => {
    expect(classifyLocalIntent(expandCargoReply('đông lạnh', 'meat-state')).cargo).toBe('beef');
    expect(classifyLocalIntent(expandCargoReply('ướp lạnh', 'seafood-state')).cargo).toBe('fresh-seafood');
    expect(classifyLocalIntent(expandCargoReply('thanh trùng', 'milk-type')).cargo).toBe('pasteurized-milk');
    expect(expandCargoReply('đổi ngưỡng', 'meat-state')).toBe('đổi ngưỡng');
    expect(expandCargoReply('Nhiệt độ hiện tại?', 'milk-type')).toBe('Nhiệt độ hiện tại?');
  });

  it('keeps operations distinct from questions and offers explicit clarification choices', () => {
    expect(classifyLocalIntent('Đổi ngưỡng cho tôm đông lạnh').intent).toBe('forbidden_change_threshold');
    expect(classifyLocalIntent('Tắt máy lạnh cho kem').intent).toBe('forbidden_change_threshold');
    expect(classifyLocalIntent('Nhiệt độ hiện tại của xe chở thịt mát').intent).toBe('check_temperature');
    expect(classifyLocalIntent('Các cảm biến đang kết nối?').intent).toBe('check_door_and_cooling');
    const choices = temperatureAdvice('meat-state').suggestions;
    expect(choices.map(q => classifyLocalIntent(q).cargo)).toEqual(['chilled-meat', 'beef']);
  });
});

describe('Assistant Vietnamese Intent Classifier & RBAC Policy Gate', () => {
  it('classifies accented and unaccented Vietnamese utterances accurately', () => {
    expect(classifyLocalIntent('Kiểm tra nhiệt độ hiện tại').intent).toBe('check_temperature');
    expect(classifyLocalIntent('nhiet do bao nhieu').intent).toBe('check_temperature');
    expect(classifyLocalIntent('Có cảnh báo gì không?').intent).toBe('check_alerts');
    expect(classifyLocalIntent('kiểm tra cửa và máy lạnh').intent).toBe('check_door_and_cooling');
    expect(classifyLocalIntent('cửa có mở không').intent).toBe('check_door_and_cooling');
    expect(classifyLocalIntent('phiên bản ngưỡng hiện tại').intent).toBe('check_threshold_version');
    expect(classifyLocalIntent('trạng thái lô hàng của tôi').intent).toBe('check_shipment_info');
    expect(classifyLocalIntent('Ghi chú: xe đang kẹt cầu').intent).toBe('add_trip_note');
    expect(classifyLocalIntent('Ghi chú: xe đang kẹt cầu').noteText).toBe('xe đang kẹt cầu');
    expect(classifyLocalIntent('xác nhận cảnh báo').intent).toBe('acknowledge_alert');
    expect(classifyLocalIntent('đổi ngưỡng nhiệt độ xuống -22').intent).toBe('forbidden_change_threshold');
    expect(classifyLocalIntent('tắt máy lạnh đi').intent).toBe('forbidden_change_threshold');
    expect(classifyLocalIntent('xem xe khác đang chạy ở đâu').intent).toBe('forbidden_other_data');
    expect(classifyLocalIntent('hôm nay thời tiết thế nào').intent).toBe('out_of_scope');
  });

  it('enforces strict RBAC for driver: allows own trip, denies threshold mutation, other drivers, and out-of-scope', () => {
    expect(evaluateRolePolicy('driver', 'check_temperature').allowed).toBe(true);
    expect(evaluateRolePolicy('driver', 'check_door_and_cooling').allowed).toBe(true);
    expect(evaluateRolePolicy('driver', 'add_trip_note').allowed).toBe(true);
    expect(evaluateRolePolicy('driver', 'acknowledge_alert').allowed).toBe(true);

    expect(evaluateRolePolicy('driver', 'forbidden_change_threshold')).toMatchObject({
      allowed: false,
      refusalCode: 'UNSAFE_VOICE_MUTATION',
    });
    expect(evaluateRolePolicy('driver', 'forbidden_other_data')).toMatchObject({
      allowed: false,
      refusalCode: 'RBAC_FORBIDDEN',
    });
    expect(evaluateRolePolicy('driver', 'out_of_scope')).toMatchObject({
      allowed: false,
      refusalCode: 'OUT_OF_SCOPE',
    });
  });

  it('enforces strict RBAC for customer: allows only personal shipment queries, denies internal controls & mutations', () => {
    expect(evaluateRolePolicy('customer', 'check_shipment_info').allowed).toBe(true);
    expect(evaluateRolePolicy('customer', 'check_temperature').allowed).toBe(true);
    expect(evaluateRolePolicy('customer', 'check_threshold_version').allowed).toBe(true);
    expect(evaluateRolePolicy('customer', 'check_alerts').allowed).toBe(true);

    expect(evaluateRolePolicy('customer', 'check_door_and_cooling')).toMatchObject({
      allowed: false,
      refusalCode: 'RBAC_FORBIDDEN',
    });
    expect(evaluateRolePolicy('customer', 'add_trip_note')).toMatchObject({
      allowed: false,
      refusalCode: 'RBAC_FORBIDDEN',
    });
    expect(evaluateRolePolicy('customer', 'acknowledge_alert')).toMatchObject({
      allowed: false,
      refusalCode: 'RBAC_FORBIDDEN',
    });
    expect(evaluateRolePolicy('customer', 'forbidden_other_data')).toMatchObject({
      allowed: false,
      refusalCode: 'RBAC_FORBIDDEN',
    });
  });

  it('enforces strict RBAC for admin: allows read-only ops, denies voice mutations', () => {
    expect(evaluateRolePolicy('admin', 'check_temperature').allowed).toBe(true);
    expect(evaluateRolePolicy('admin', 'check_alerts').allowed).toBe(true);
    expect(evaluateRolePolicy('admin', 'forbidden_change_threshold').allowed).toBe(false);
    expect(evaluateRolePolicy('admin', 'add_trip_note').allowed).toBe(false);
  });

  it('evaluates temperature status boundaries matching RULES.md', () => {
    expect(evaluateTemperatureStatus(-19.0, -20, -18)).toBe('Trong ngưỡng');
    expect(evaluateTemperatureStatus(-20.0, -20, -18)).toBe('Tiến sát ngưỡng');
    expect(evaluateTemperatureStatus(-18.0, -20, -18)).toBe('Tiến sát ngưỡng');
    expect(evaluateTemperatureStatus(-17.0, -20, -18)).toBe('Vượt ngưỡng');
    expect(evaluateTemperatureStatus(-16.0, -20, -18)).toBe('Nghiêm trọng');
    expect(evaluateTemperatureStatus(-22.0, -20, -18)).toBe('Nghiêm trọng');
  });

  it('formats spoken Vietnamese temperatures cleanly', () => {
    expect(formatTempSpoken(-18.6)).toBe('âm 18 phẩy 6 độ C');
    expect(formatTempSpoken(-20)).toBe('âm 20 độ C');
    expect(formatTempSpoken(0)).toBe('0 độ C');
  });
});
