import { useEffect, useRef, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import type { ShipmentPins } from '../../mock/types';
import type { CustomerConfig, ShipmentForm } from '../../services/customerTypes';
import { MAX_ADDRESS_LENGTH, type shipmentJourney } from '../../services/customerValidation';
import { searchAddresses } from '../../services/shipmentRoute';
import type { AddressMatch } from '../../services/shipmentRoute';
import { formatCoordinates, parseCoordinates } from '../../utils/geo';
import type { GeoPoint } from '../../utils/geo';
import { ShipmentRoutePreview } from './ShipmentRoutePreview';
import type { useDrivingRoute } from './useDrivingRoute';

type Stop = keyof ShipmentPins;
const labels = { pickup: 'Điểm lấy hàng', delivery: 'Điểm giao hàng' };

interface JourneyProps {
  values: ShipmentForm;
  config: CustomerConfig;
  errors: Record<string, string>;
  journey: ReturnType<typeof shipmentJourney>;
  estimate: ReturnType<typeof useDrivingRoute>;
  onChange: (key: Stop, value: string, point?: GeoPoint) => void;
}

export function ShipmentJourneyFields({ values, config, errors, journey, estimate, onChange }: JourneyProps) {
  const [picking, setPicking] = useState<Stop>();
  const [search, setSearch] = useState<{ key: Stop; matches?: AddressMatch[]; error?: string }>();
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  function resetSearch() {
    request.current?.abort();
    setSearch(undefined);
    setPicking(undefined);
  }

  async function find(key: Stop) {
    resetSearch();
    const query = journey[key].label;
    if (!query || parseCoordinates(query)) return;
    const controller = new AbortController();
    request.current = controller;
    setSearch({ key });
    try {
      const matches = await searchAddresses(query, controller.signal);
      if (controller.signal.aborted) return;
      setSearch(matches.length ? { key, matches } : { key, error: 'Không tìm thấy địa chỉ. Thử thêm tỉnh, thành phố hoặc ghim trên bản đồ.' });
    } catch {
      if (!controller.signal.aborted) setSearch({ key, error: 'Chưa tìm được địa chỉ. Bạn có thể ghim trực tiếp trên bản đồ.' });
    }
  }

  function choose(key: Stop, label: string, point?: GeoPoint) {
    resetSearch();
    onChange(key, label, point);
  }

  function placePin(point: GeoPoint) {
    if (!picking) return;
    const label = journey[picking].label;
    choose(picking, !label || parseCoordinates(label) ? formatCoordinates(point) : label, point);
  }

  function renderStop(key: Stop) {
    const label = labels[key];
    const { point, approximate } = journey[key];
    const result = search?.key === key ? search : undefined;
    const id = `shipment-${key}`;
    return (
      <div className={`shipment-stop ${key}`}>
        <b aria-hidden>{key === 'pickup' ? 'A' : 'B'}</b>
        <label htmlFor={id}>
          <span>{label} <span className="auth-required">*</span></span>
        </label>
        <div className="shipment-address-row">
          <input
            id={id} name={key} required value={values[key]} maxLength={MAX_ADDRESS_LENGTH}
            list="shipment-addresses" autoComplete="off" placeholder="Nhập địa chỉ hoặc chọn gợi ý"
            aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `${id}-error` : undefined}
            onChange={event => choose(key, event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter') {
                event.preventDefault();
                void find(key);
              }
              if (event.key === 'Escape') resetSearch();
            }}
          />
          <button type="button" className="admin-secondary" aria-label={`Tìm ${label.toLowerCase()}`}
            disabled={!values[key].trim() || !!parseCoordinates(values[key])} onClick={() => void find(key)}>
            <Search size={15} aria-hidden /> Tìm
          </button>
          <button type="button" className="admin-secondary" aria-label={`Ghim ${label.toLowerCase()}`}
            aria-pressed={picking === key} onClick={() => {
              resetSearch();
              if (picking !== key) setPicking(key);
            }}>
            <MapPin size={15} aria-hidden /> {picking === key ? 'Hủy' : 'Ghim'}
          </button>
        </div>
        {errors[key] && <p className="auth-error" id={`${id}-error`} role="alert">{errors[key]}</p>}
        {point && <small>{approximate ? 'Vị trí mẫu gần đúng' : 'Đã định vị'} · {formatCoordinates(point)}</small>}
        {result && (
          <div className="shipment-address-results" aria-live="polite">
            {result.matches?.map(match => (
              <button type="button" key={match.label} onClick={() => choose(key, match.label, match.point)}>{match.label}</button>
            )) ?? result.error ?? 'Đang tìm địa chỉ…'}
          </div>
        )}
      </div>
    );
  }

  let hint: string | undefined;
  if (picking) hint = `Chạm vào bản đồ để đặt ${labels[picking].toLowerCase()}.`;
  else if (journey.duplicate) hint = 'Điểm giao phải khác điểm lấy hàng.';
  else if (!journey.pickup.point || !journey.delivery.point) hint = 'Chọn kết quả tìm kiếm hoặc ghim cả hai điểm để xem đường đi và quãng đường.';

  return (
    <div className="shipment-journey">
      <datalist id="shipment-addresses">
        {config.locations.map(item => <option key={item.id} value={item.label} />)}
      </datalist>
      {renderStop('pickup')}
      {renderStop('delivery')}
      <ShipmentRoutePreview pins={journey.pins} origin={journey.pickup.label} destination={journey.delivery.label}
        estimate={estimate} hint={hint} onPick={picking ? placePin : undefined} />
    </div>
  );
}
