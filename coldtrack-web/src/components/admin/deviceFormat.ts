import { numberVi } from '../../services/adminTypes';

const timeOptions: Intl.DateTimeFormatOptions = {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  timeZone: 'Asia/Ho_Chi_Minh',
};

export const deviceTime = new Intl.DateTimeFormat('vi-VN', timeOptions);
const deviceDateTime = new Intl.DateTimeFormat('vi-VN', {
  ...timeOptions,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

export function formatDateTimeVi(iso: string | null | undefined): string {
  const time = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(time) ? deviceDateTime.format(time) : '—';
}

export function formatDoorSensorStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case 'ok':
      return 'Hoạt động tốt';
    case 'no_echo_or_disconnected':
      return 'Mất tín hiệu / chưa gắn';
    case 'out_of_range':
      return 'Ngoài phạm vi đo';
    case 'non_finite':
      return 'Lỗi đọc dữ liệu';
    case 'not_sampled':
      return 'Chưa lấy mẫu';
    default:
      return 'Chưa có dữ liệu';
  }
}

export function formatDistanceCmVi(distanceCm: number | null | undefined): string {
  if (distanceCm === null || distanceCm === undefined || !Number.isFinite(distanceCm)) return '—';
  return `${numberVi(distanceCm, 1)} cm`;
}
