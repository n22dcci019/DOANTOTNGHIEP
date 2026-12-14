export interface DoorSensorInfo {
  door_sensor_status: string | null;
  door_distance_cm: number | null;
  door_threshold_cm: number | null;
}

export interface DoorTransitionCounts {
  door_open_count: number;
  door_close_count: number;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function toNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Extracts ultrasonic door sensor metadata from telemetry `sensor_status` JSON.
 * Firmware (`ct001_door.h`) writes:
 * - `sensor_status.door` / `sensor_status.door_open`: "ok" | "no_echo_or_disconnected" | "out_of_range" | "non_finite" | "not_sampled"
 * - `sensor_status.door_distance_cm`: measured distance in cm (or null on sensor error)
 * - `sensor_status.door_threshold_cm`: threshold in cm above which door is classified as open
 */
export function extractDoorSensorInfo(sensorStatus: unknown): DoorSensorInfo {
  if (!sensorStatus || typeof sensorStatus !== 'object' || Array.isArray(sensorStatus)) {
    return {
      door_sensor_status: null,
      door_distance_cm: null,
      door_threshold_cm: null,
    };
  }
  const raw = sensorStatus as Record<string, unknown>;
  const status = toNonEmptyString(raw.door) ?? toNonEmptyString(raw.door_open);
  const distanceCm = toFiniteNumber(raw.door_distance_cm);
  const thresholdCm = toFiniteNumber(raw.door_threshold_cm);
  return {
    door_sensor_status: status,
    door_distance_cm: distanceCm,
    door_threshold_cm: thresholdCm,
  };
}

/**
 * Counts door open (`false -> true`) and close (`true -> false`) transitions
 * across chronologically ordered samples, ignoring `null` readings caused by
 * transient ultrasonic errors.
 */
export function countDoorTransitions(
  samples: ReadonlyArray<{ door_open: boolean | null | undefined }>,
): DoorTransitionCounts {
  let openCount = 0;
  let closeCount = 0;
  let prev: boolean | null = null;

  for (const sample of samples) {
    if (typeof sample.door_open !== 'boolean') continue;
    if (prev === false && sample.door_open === true) {
      openCount += 1;
    } else if (prev === true && sample.door_open === false) {
      closeCount += 1;
    }
    prev = sample.door_open;
  }

  return {
    door_open_count: openCount,
    door_close_count: closeCount,
  };
}

export function formatDoorSensorStatusVi(status: string | null | undefined): string {
  switch (status) {
    case 'ok':
      return 'hoạt động tốt';
    case 'no_echo_or_disconnected':
      return 'mất tín hiệu hoặc chưa kết nối';
    case 'out_of_range':
      return 'ngoài phạm vi đo';
    case 'non_finite':
      return 'lỗi đọc dữ liệu';
    case 'not_sampled':
      return 'chưa lấy mẫu';
    default:
      return 'chưa có dữ liệu';
  }
}
