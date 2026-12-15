import { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import { Crosshair, MapPin, Navigation } from 'lucide-react';
import { createVehicleDivIcon, OSM_ATTRIBUTION, OSM_TILE_URL } from './leafletSetup';
import { googleMapsDirectionsUrl } from '../../utils/geo';

export interface RealtimeTrailPoint {
  lat: number;
  lng: number;
  time?: string;
  temperature?: number | null;
}

export interface RealtimeDeviceMapProps {
  deviceCode?: string;
  vehiclePlate?: string | null;
  lat: number | null;
  lng: number | null;
  gpsFix?: boolean;
  gpsStatus?: string | null;
  lastUpdatedAt?: string | null;
  trail?: RealtimeTrailPoint[];
  temperatureC?: number | null;
  isCritical?: boolean;
  height?: number;
}

const DEFAULT_CENTER: [number, number] = [10.7769, 106.7009];

function gpsWaitingLabel(status?: string | null) {
  switch (status) {
    case 'not_sampled': return 'Thiết bị chưa đọc GPS';
    case 'no_data': return 'Chưa nhận được dữ liệu từ mô-đun GPS';
    case 'no_fix': return 'GPS đang tìm vệ tinh';
    default: return 'Đang chờ tín hiệu GPS';
  }
}

function formatDateTimeVi(iso: string | null | undefined): string {
  if (!iso) return 'Chưa có dữ liệu';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Chưa có dữ liệu';
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(date);
}

export function RealtimeDeviceMap({
  deviceCode = 'IoT',
  vehiclePlate,
  lat,
  lng,
  gpsFix = true,
  gpsStatus,
  lastUpdatedAt,
  trail = [],
  temperatureC,
  isCritical = false,
  height = 380,
}: RealtimeDeviceMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);
  const hasCenteredRef = useRef(false);

  const hasCoords = gpsFix && lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

  const trailLatLngs = useMemo<[number, number][]>(() => {
    const pts = trail
      .filter(p => Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180)
      .map(p => [p.lat, p.lng] as [number, number]);
    if (hasCoords && lat !== null && lng !== null) {
      const last = pts[pts.length - 1];
      if (!last || last[0] !== lat || last[1] !== lng) {
        pts.push([lat, lng]);
      }
    }
    return pts;
  }, [trail, hasCoords, lat, lng]);

  // Initialize Leaflet map instance once (never reload map on GPS updates)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialCenter: [number, number] =
      hasCoords && lat !== null && lng !== null ? [lat, lng] : DEFAULT_CENTER;

    const map = L.map(el, {
      center: initialCenter,
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
    }).addTo(map);

    const polyline = L.polyline([], {
      color: '#2563eb',
      weight: 4,
      opacity: 0.85,
    }).addTo(map);

    mapRef.current = map;
    polylineRef.current = polyline;
    if (hasCoords) hasCenteredRef.current = true;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      polylineRef.current = null;
      hasCenteredRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    mapRef.current?.invalidateSize();
  }, [height]);

  // Update marker position & polyline smoothly without recreating the map
  useEffect(() => {
    const map = mapRef.current;
    const polyline = polylineRef.current;
    if (!map || !polyline) return;

    polyline.setLatLngs(trailLatLngs);

    if (!hasCoords || lat === null || lng === null) {
      markerRef.current?.remove();
      markerRef.current = null;
      hasCenteredRef.current = false;
      return;
    }

    const label = vehiclePlate || deviceCode;
    const icon = createVehicleDivIcon(label, isCritical);
    const popup = document.createElement('div');
    popup.style.cssText = 'font-size:12px;line-height:1.5;white-space:pre-line';
    const title = document.createElement('strong');
    title.textContent = label;
    popup.append(title, `\nTọa độ: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    if (temperatureC != null) popup.append(`\nNhiệt độ: ${temperatureC.toFixed(1)} °C`);
    popup.append(`\nCập nhật: ${formatDateTimeVi(lastUpdatedAt)}`);

    if (!markerRef.current) {
      markerRef.current = L.marker([lat, lng], { icon }).addTo(map).bindPopup(popup);
    } else {
      markerRef.current.setLatLng([lat, lng]);
      markerRef.current.setIcon(icon);
      markerRef.current.setPopupContent(popup);
    }

    if (!hasCenteredRef.current) {
      map.setView([lat, lng], 14, { animate: false });
      hasCenteredRef.current = true;
    } else if (!map.getBounds().contains([lat, lng])) {
      map.panTo([lat, lng]);
    }
  }, [hasCoords, lat, lng, trailLatLngs, deviceCode, vehiclePlate, temperatureC, lastUpdatedAt, isCritical]);

  const handleFocus = () => {
    if (mapRef.current && hasCoords && lat !== null && lng !== null) {
      mapRef.current.setView([lat, lng], 15, { animate: true });
      markerRef.current?.openPopup();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          padding: '10px 14px',
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: 10,
          fontSize: 12,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, color: '#334155' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, color: '#0f172a' }}>
            <MapPin size={15} color="#2563eb" />
            {hasCoords && lat !== null && lng !== null
              ? `${lat.toFixed(5)}, ${lng.toFixed(5)}`
              : gpsWaitingLabel(gpsStatus)}
          </span>
          <span style={{ color: '#64748b' }}>
            {hasCoords ? 'Cập nhật gần nhất' : 'Mẫu đo gần nhất'}: <strong>{formatDateTimeVi(lastUpdatedAt)}</strong>
          </span>
          {trailLatLngs.length > 1 && (
            <span style={{ color: '#2563eb', fontWeight: 500 }}>
              {trailLatLngs.length} điểm hành trình
            </span>
          )}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="admin-secondary"
            disabled={!hasCoords}
            onClick={handleFocus}
          >
            <Crosshair size={14} />
            Đưa thiết bị về giữa bản đồ
          </button>
          {hasCoords && lat !== null && lng !== null ? (
            <a
              className="admin-primary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}
              href={googleMapsDirectionsUrl(lat, lng)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Navigation size={14} />
              Chỉ đường tới thiết bị
            </a>
          ) : (
            <button type="button" className="admin-secondary" disabled>
              <Navigation size={14} />
              Chỉ đường tới thiết bị
            </button>
          )}
        </div>
      </div>

      <div
        ref={containerRef}
        role="region"
        aria-label={`Bản đồ theo dõi thiết bị ${vehiclePlate || deviceCode}`}
        style={{
          width: '100%',
          height,
          borderRadius: 12,
          border: '1px solid #e2e8f0',
          overflow: 'hidden',
          background: '#e2e8f0',
        }}
      />
    </div>
  );
}
