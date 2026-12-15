import { sql, type Transaction } from 'kysely';
import type { DB } from '../../../../libs/database/schema.js';
import { resolveEffectiveConnectionState } from '../../../../libs/device-connection.js';
import type { VoiceQueryDto } from './assistant.dto.js';
import {
  deviceReferences,
  evaluateTemperatureStatus,
  formatConfigStatusVi,
  formatTempDisplay,
  normalizeVietnamese,
  type AssistantIntent,
} from './intent-classifier.js';

export function hasCurrentSample(state: {
  connection_state: string | null;
  last_received_at: Date | string | null;
  last_fresh_sample_at: Date | string | null;
  is_simulated: boolean;
}) {
  return (
    resolveEffectiveConnectionState({
      connectionState: state.connection_state,
      lastReceivedAt: state.last_fresh_sample_at ?? state.last_received_at,
      isSimulated: state.is_simulated,
    }) === 'online'
  );
}

function reply(message: string, context?: string, allowed = true) {
  return {
    allowed,
    display_text: message,
    spoken_text: message.replaceAll('°C', 'độ C'),
    pending_action: null,
    context_device_code: context ?? null,
  };
}

function normalizeCode(code: string) {
  return code.toUpperCase().replace(/[ .-]/g, '');
}

async function fleetRows(tx: Transaction<DB>, body: VoiceQueryDto, codes: string[]) {
  // Keep unassigned devices visible. Each device contributes at most one active trip.
  let query = tx
    .selectFrom('devices as d')
    .leftJoin('vehicles as v', 'v.id', 'd.vehicle_id')
    .leftJoin('device_latest_state as l', 'l.device_id', 'd.id')
    .leftJoinLateral(
      eb => {
        let trips = eb
          .selectFrom('trips as t')
          .innerJoin('shipments as s', 's.id', 't.shipment_id')
          .select(['t.id', 't.status', 't.shipment_id', 's.temp_min', 's.temp_max'])
          .whereRef('t.device_id', '=', 'd.id')
          .where('s.deleted_at', 'is', null)
          .where('t.status', 'in', ['in_transit', 'scheduled']);
        if (body.trip_id) trips = trips.where('t.id', '=', body.trip_id);
        if (body.shipment_id) trips = trips.where('t.shipment_id', '=', body.shipment_id);
        return trips.orderBy('t.status').orderBy('t.created_at', 'desc').limit(1).as('trip');
      },
      join => join.onTrue(),
    )
    .leftJoinLateral(
      eb =>
        eb
          .selectFrom('temperature_config_versions as tc')
          .select(['tc.config_version_no', 'tc.status', 'tc.target_min', 'tc.target_max'])
          .whereRef('tc.device_id', '=', 'd.id')
          .where(sql<boolean>`tc.trip_id is not distinct from trip.id`)
          .where('tc.status', 'in', ['approved', 'sent', 'applied'])
          .orderBy('tc.config_version_no', 'desc')
          .limit(1)
          .as('cfg'),
      join => join.onTrue(),
    )
    .select([
      'd.device_code',
      'v.plate',
      'd.is_simulated',
      'l.temperature_c',
      'l.humidity_pct',
      'l.door_open',
      'l.relay_state',
      'l.connection_state',
      'l.last_received_at',
      'l.last_fresh_sample_at',
      'l.config_version_no as device_version',
      'l.updated_at',
      'trip.status as trip_status',
      'cfg.config_version_no as server_version',
      'cfg.status as config_status',
      sql<string | null>`coalesce(cfg.target_min, trip.temp_min)`.as('min'),
      sql<string | null>`coalesce(cfg.target_max, trip.temp_max)`.as('max'),
    ])
    .select(eb =>
      eb
        .selectFrom('alerts as a')
        .select(eb => eb.fn.countAll<number>().as('count'))
        .whereRef('a.device_id', '=', 'd.id')
        .where('a.status', 'in', ['open', 'acknowledged'])
        .$if(Boolean(body.trip_id || body.shipment_id), q => q.whereRef('a.trip_id', '=', 'trip.id'))
        .as('alert_count'),
    )
    .where('d.status', '=', 'active');
  if (body.trip_id || body.shipment_id) query = query.where('trip.id', 'is not', null);
  if (codes.length) {
    query = query.where(eb =>
      eb.or([
        eb(sql<string>`translate(upper(d.device_code), ' .-', '')`, 'in', codes),
        eb(sql<string>`translate(upper(v.plate), ' .-', '')`, 'in', codes),
      ]),
    );
  }
  return query.orderBy('d.device_code').execute();
}

type DeviceRow = Awaited<ReturnType<typeof fleetRows>>[number];

function describeDevice(row: DeviceRow, intent: AssistantIntent) {
  const online =
    resolveEffectiveConnectionState({
      connectionState: row.connection_state,
      lastReceivedAt: row.last_received_at,
      updatedAt: row.updated_at,
      isSimulated: row.is_simulated,
    }) === 'online';
  const current = hasCurrentSample(row);
  const connection = online ? 'Trực tuyến' : 'Mất kết nối';
  const fresh = current ? '' : online ? 'Dữ liệu đã cũ. ' : 'Mất kết nối. ';
  const temp = current && row.temperature_c !== null ? Number(row.temperature_c) : null;
  const range =
    row.min !== null && row.max !== null
      ? formatTempDisplay(Number(row.min)) + ' đến ' + formatTempDisplay(Number(row.max))
      : null;
  const thermal =
    temp !== null && range ? evaluateTemperatureStatus(temp, Number(row.min), Number(row.max)) : null;
  const temperature =
    temp === null
      ? fresh + 'Chưa có nhiệt độ hiện tại'
      : formatTempDisplay(temp) + (thermal ? ' · ' + thermal : '');
  const door = row.door_open === null ? 'chưa rõ' : row.door_open ? 'mở' : 'đóng';
  const humidity = row.humidity_pct === null ? 'chưa rõ' : Number(row.humidity_pct).toLocaleString('vi-VN') + '%';
  const cooling = row.relay_state === 'on' ? 'bật' : row.relay_state === 'off' ? 'tắt' : 'chưa rõ';
  const sensors = current
    ? `Cửa ${door} · Độ ẩm ${humidity} · Máy lạnh ${cooling}`
    : fresh + 'Chưa có dữ liệu cảm biến mới';
  const alerts = Number(row.alert_count);
  let detail: string;
  switch (intent) {
    case 'check_temperature':
    case 'check_excursions':
      detail = temperature + (range ? ' · Ngưỡng ' + range : '');
      break;
    case 'check_offline':
      detail = connection;
      break;
    case 'check_door_and_cooling':
      detail = current ? connection + ' · ' + sensors : sensors;
      break;
    case 'check_threshold_version': {
      const server =
        row.server_version === null
          ? 'Chưa có phiên bản máy chủ'
          : `Máy chủ v${row.server_version} (${formatConfigStatusVi(row.config_status ?? '')})`;
      const device =
        row.device_version === null ? 'thiết bị chưa báo phiên bản' : 'thiết bị v' + row.device_version;
      detail = `${server} · ${device} · ${range ?? 'Chưa có dải nhiệt'}`;
      break;
    }
    case 'check_alerts':
      detail = alerts + ' cảnh báo đang mở';
      break;
    default: {
      const trip =
        row.trip_status === 'in_transit'
          ? 'Đang vận chuyển'
          : row.trip_status === 'scheduled'
            ? 'Chờ xuất phát'
            : 'Chưa có chuyến';
      detail = [
        trip,
        current ? connection : '',
        temperature,
        current ? sensors : '',
        range ? 'Ngưỡng ' + range : '',
        alerts + ' cảnh báo đang mở',
      ]
        .filter(Boolean)
        .join(' · ');
    }
  }
  return {
    line: row.device_code + ' — ' + detail,
    alerts,
    online,
    exceeded: thermal === 'Vượt ngưỡng' || thermal === 'Nghiêm trọng',
    unknown: thermal === null,
  };
}

export async function answerFleetQuery(tx: Transaction<DB>, intent: AssistantIntent, body: VoiceQueryDto) {
  const question = normalizeVietnamese(body.text);
  const codes = deviceReferences(body.text);
  const compare = question.includes('so sanh');
  const fleet =
    /\b(tong quan|bao nhieu chuyen|chuyen nao|xe nao|thiet bi nao|tat ca|toan doi|danh sach|co canh bao nao dang mo)\b/.test(
      question,
    );
  const scoped = Boolean(body.trip_id || body.shipment_id);
  if (body.context_device_code && !scoped && !fleet && (!codes.length || compare)) {
    const previous = normalizeCode(body.context_device_code);
    if (!codes.includes(previous)) codes.unshift(previous);
  }
  if (codes.length > 2 || (compare && codes.length !== 2)) {
    return reply('Hãy cung cấp hai mã thiết bị để so sánh, ví dụ CT001 và CT002.', codes[0]);
  }

  if (!scoped && !codes.length && intent === 'check_shipment_info') {
    const totals = await tx
      .selectFrom('trips as t')
      .innerJoin('shipments as s', 's.id', 't.shipment_id')
      .where('s.deleted_at', 'is', null)
      .where('t.status', 'in', ['in_transit', 'scheduled'])
      .select(['t.status', tx.fn.countAll<number>().as('total')])
      .groupBy('t.status')
      .execute();
    const count = (status: string) => Number(totals.find(row => row.status === status)?.total ?? 0);
    return reply(
      `Có ${count('in_transit')} chuyến đang vận chuyển và ${count('scheduled')} chuyến chờ xuất phát.`,
    );
  }
  const devices = await fleetRows(tx, body, codes);
  for (const code of codes) {
    const matches = devices.filter(row =>
      [row.device_code, row.plate ?? ''].some(value => normalizeCode(value) === code),
    );
    if (matches.length !== 1)
      return reply('Không xác định được thiết bị ' + code + '. Vui lòng kiểm tra lại mã xe.', undefined, false);
  }
  if (!devices.length) return reply('Chưa có thiết bị đang hoạt động phù hợp với yêu cầu.');
  const context = devices.length === 1 ? devices[0].device_code : undefined;
  const rows = devices.map(row => describeDevice(row, intent));
  let visible = rows;
  let title = '';
  if (intent === 'check_alerts' && !codes.length && !scoped) {
    const total = await tx
      .selectFrom('alerts')
      .where('status', 'in', ['open', 'acknowledged'])
      .select(tx.fn.countAll<number>().as('count'))
      .executeTakeFirstOrThrow();
    title = `Có ${total.count} cảnh báo đang mở.`;
    visible = rows.filter(row => row.alerts > 0);
  } else if (intent === 'check_offline' && !codes.length) {
    visible = rows.filter(row => !row.online);
    title = `Có ${visible.length} thiết bị mất kết nối.`;
  } else if (intent === 'check_excursions' && !codes.length) {
    visible = rows.filter(row => row.exceeded);
    const unknown = rows.filter(row => row.unknown).length;
    title =
      `Có ${visible.length} thiết bị ngoài ngưỡng.` +
      (unknown ? ` Thiếu dữ liệu đánh giá ${unknown} thiết bị.` : '');
  }
  const lines = visible.slice(0, 8).map(row => row.line);
  if (visible.length > lines.length)
    lines.push(`Còn ${visible.length - lines.length} thiết bị. Hãy nhập mã xe để xem chi tiết.`);
  return reply([title, ...lines].filter(Boolean).join('\n'), context);
}
