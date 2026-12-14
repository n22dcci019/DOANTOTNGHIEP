import { describe, expect, it } from '@jest/globals';
import {
  countDoorTransitions,
  extractDoorSensorInfo,
  formatDoorSensorStatusVi,
} from '../libs/door-sensor.js';

describe('door sensor metadata & transition counting', () => {
  it('extracts ultrasonic sensor status, distance, and threshold from sensor_status', () => {
    expect(
      extractDoorSensorInfo({
        door: 'ok',
        door_open: 'ok',
        door_distance_cm: 24.6,
        door_threshold_cm: 15,
      }),
    ).toEqual({
      door_sensor_status: 'ok',
      door_distance_cm: 24.6,
      door_threshold_cm: 15,
    });

    expect(
      extractDoorSensorInfo({
        door: 'no_echo_or_disconnected',
        door_distance_cm: null,
        door_threshold_cm: 15,
      }),
    ).toEqual({
      door_sensor_status: 'no_echo_or_disconnected',
      door_distance_cm: null,
      door_threshold_cm: 15,
    });

    expect(extractDoorSensorInfo(null)).toEqual({
      door_sensor_status: null,
      door_distance_cm: null,
      door_threshold_cm: null,
    });
  });

  it('counts open and close transitions while ignoring null ultrasonic error readings', () => {
    const samples = [
      { door_open: false },
      { door_open: false },
      { door_open: null }, // transient sensor timeout should not affect transition count
      { door_open: true }, // open #1
      { door_open: true },
      { door_open: null },
      { door_open: false }, // close #1
      { door_open: true }, // open #2
      { door_open: false }, // close #2
      { door_open: true }, // open #3
    ];

    expect(countDoorTransitions(samples)).toEqual({
      door_open_count: 3,
      door_close_count: 2,
    });

    expect(countDoorTransitions([])).toEqual({
      door_open_count: 0,
      door_close_count: 0,
    });
  });

  it('formats ultrasonic status labels in Vietnamese', () => {
    expect(formatDoorSensorStatusVi('ok')).toBe('hoạt động tốt');
    expect(formatDoorSensorStatusVi('no_echo_or_disconnected')).toBe('mất tín hiệu hoặc chưa kết nối');
    expect(formatDoorSensorStatusVi('out_of_range')).toBe('ngoài phạm vi đo');
    expect(formatDoorSensorStatusVi(null)).toBe('chưa có dữ liệu');
  });
});
