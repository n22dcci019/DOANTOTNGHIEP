import { describe, expect, it } from '@jest/globals';
import {
  classifyLocalIntent,
  evaluateRolePolicy,
  evaluateTemperatureStatus,
  formatTempSpoken,
} from '../apps/api/src/assistant/intent-classifier.js';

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
