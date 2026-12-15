import { useMemo, useState } from 'react';
import { buildProductCatalog, findProductStandard, PRODUCT_CATEGORIES, SYSTEM_TEMPERATURE_DEFAULTS } from '../../rules/productCatalog';
import { rangeVi, type TemperatureConfig } from '../../services/adminTypes';
import { TemperatureAssistant } from './TemperatureAssistant';
import './temperaturePresets.css';

const presets = [
  { name: 'Đông lạnh', min: -22, max: -18 },
  { name: 'Bảo quản mát', min: 2, max: 8 },
  { name: 'Test nhiệt độ phòng', min: 22, max: 26 },
];

interface TemperaturePresetsProps {
  product?: string;
  tripRange?: { target_min: number; target_max: number } | null;
  temperature?: TemperatureConfig;
  min: number;
  max: number;
  disabled: boolean;
  onSelect: (min: number, max: number) => void;
}

export function TemperaturePresets({
  product, tripRange, temperature = SYSTEM_TEMPERATURE_DEFAULTS, min, max, disabled, onSelect,
}: TemperaturePresetsProps) {
  const products = useMemo(() => buildProductCatalog(temperature), [temperature]);
  const shipmentProduct = product ? findProductStandard(product, products) : undefined;
  const [selectedId, setSelectedId] = useState(shipmentProduct?.id ?? '');
  const selected = products.find(item => item.id === selectedId);
  const matches = selected && selected.min === min && selected.max === max;
  const matchesTrip = tripRange && min === tripRange.target_min && max === tripRange.target_max;

  return (
    <div className="ct-temp-presets" role="group" aria-label="Chọn nhanh dải nhiệt độ">
      {tripRange && (
        <div className="ct-trip-temperature">
          <span>Chuyến hiện tại · <strong>{product}</strong> · {rangeVi(tripRange.target_min, tripRange.target_max)}</span>
          {!matchesTrip && (
            <button type="button" disabled={disabled} onClick={() => {
              setSelectedId(shipmentProduct?.id ?? '');
              onSelect(tripRange.target_min, tripRange.target_max);
            }}>
              Dùng ngưỡng của chuyến
            </button>
          )}
        </div>
      )}
      <label className="ct-cargo-preset">
        <span>Mặt hàng</span>
        <select
          value={matches ? selectedId : ''}
          disabled={disabled}
          onChange={event => {
            const item = products.find(candidate => candidate.id === event.target.value);
            if (!item) return;
            setSelectedId(item.id);
            onSelect(item.min, item.max);
          }}
        >
          <option value="" disabled>Chọn mặt hàng để điền ngưỡng</option>
          {PRODUCT_CATEGORIES.map(category => (
            <optgroup key={category.id} label={category.label}>
              {products.filter(item => item.category === category.id).map(item => (
                <option key={item.id} value={item.id}>
                  {item.label} · {rangeVi(item.min, item.max)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <TemperatureAssistant
        product={matches ? selected.label : product}
        disabled={disabled}
        onSelect={range => {
          setSelectedId(range.product_id);
          onSelect(range.min, range.max);
        }}
      />
      {presets.map(preset => (
        <button
          key={preset.name}
          type="button"
          aria-pressed={min === preset.min && max === preset.max}
          disabled={disabled}
          onClick={() => {
            setSelectedId('');
            onSelect(preset.min, preset.max);
          }}
        >
          {preset.name} ({preset.min}°C → {preset.max}°C)
        </button>
      ))}
    </div>
  );
}
