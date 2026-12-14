import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export function createVehicleDivIcon(label = 'IoT', isCritical = false): L.DivIcon {
  const bg = isCritical ? '#dc2626' : '#2563eb';
  return L.divIcon({
    className: 'coldtrack-vehicle-marker',
    html: `<div style="display:flex;align-items:center;justify-content:center;min-width:34px;height:34px;padding:0 8px;border-radius:999px;background:${bg};color:#fff;font-size:11px;font-weight:700;border:2.5px solid #fff;box-shadow:0 4px 12px rgba(15,23,42,0.35);white-space:nowrap;">${label}</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

export function createEndpointDivIcon(kind: 'start' | 'end'): L.DivIcon {
  const bg = kind === 'start' ? '#16a34a' : '#dc2626';
  const text = kind === 'start' ? 'A' : 'B';
  return L.divIcon({
    className: `coldtrack-endpoint-marker-${kind}`,
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:999px;background:${bg};color:#fff;font-size:12px;font-weight:700;border:2.5px solid #fff;box-shadow:0 3px 8px rgba(15,23,42,0.3);">${text}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
export const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
