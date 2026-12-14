import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Navigation, Pause, Play, RotateCcw, Route } from 'lucide-react';
import { createEndpointDivIcon, createVehicleDivIcon, OSM_ATTRIBUTION, OSM_TILE_URL } from './leafletSetup';
import { calculateRouteDistanceKm, formatDurationVi, googleMapsDirectionsUrl } from '../../utils/geo';
import type { TripRoutePoint } from '../../services/tripRouteApi';

export interface TripRouteHistoryMapProps {
  points: TripRoutePoint[];
  distanceKm?: number | null;
  durationSeconds?: number | null;
  departedAt?: string | null;
  completedAt?: string | null;
  height?: number;
}

function formatDateTimeVi(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(d);
}

export function TripRouteHistoryMap({
  points,
  distanceKm,
  durationSeconds,
  departedAt,
  completedAt,
  height = 300,
}: TripRouteHistoryMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const replayMarkerRef = useRef<L.Marker | null>(null);

  const [playing, setPlaying] = useState(false);
  const [replayIndex, setReplayIndex] = useState(0);

  const validPoints = useMemo(
    () => points.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng)),
    [points],
  );

  const computedDistance = useMemo(
    () => (distanceKm != null ? distanceKm : calculateRouteDistanceKm(validPoints)),
    [distanceKm, validPoints],
  );

  useEffect(() => {
    setPlaying(false);
    setReplayIndex(0);
  }, [validPoints]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || validPoints.length === 0) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
      replayMarkerRef.current = null;
    }

    const latLngs: [number, number][] = validPoints.map(p => [p.lat, p.lng]);
    const map = L.map(el, {
      center: latLngs[0],
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
    }).addTo(map);

    const polyline = L.polyline(latLngs, {
      color: '#2563eb',
      weight: 4,
      opacity: 0.9,
    }).addTo(map);

    const startPt = validPoints[0];
    const endPt = validPoints[validPoints.length - 1];

    L.marker([startPt.lat, startPt.lng], { icon: createEndpointDivIcon('start') })
      .addTo(map)
      .bindPopup(`<b>Điểm xuất phát</b><br/>${formatDateTimeVi(startPt.recorded_at)}`);

    if (validPoints.length > 1) {
      L.marker([endPt.lat, endPt.lng], { icon: createEndpointDivIcon('end') })
        .addTo(map)
        .bindPopup(`<b>Điểm kết thúc</b><br/>${formatDateTimeVi(endPt.recorded_at)}`);
    }

    if (latLngs.length > 1) {
      map.fitBounds(polyline.getBounds(), { padding: [32, 32] });
    } else {
      map.setView(latLngs[0], 15);
    }

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      replayMarkerRef.current = null;
    };
  }, [validPoints]);

  // Replay timer
  useEffect(() => {
    if (!playing || validPoints.length < 2) return;
    const timer = window.setInterval(() => {
      setReplayIndex(prev => {
        if (prev + 1 >= validPoints.length) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 650);
    return () => window.clearInterval(timer);
  }, [playing, validPoints.length]);

  // Update replay marker position
  useEffect(() => {
    const map = mapRef.current;
    if (!map || validPoints.length === 0) return;
    const pt = validPoints[Math.min(replayIndex, validPoints.length - 1)];
    if (!pt) return;

    if (!replayMarkerRef.current) {
      replayMarkerRef.current = L.marker([pt.lat, pt.lng], {
        icon: createVehicleDivIcon('Xe', false),
        zIndexOffset: 500,
      }).addTo(map);
    } else {
      replayMarkerRef.current.setLatLng([pt.lat, pt.lng]);
    }
  }, [replayIndex, validPoints]);

  if (validPoints.length === 0) {
    return (
      <p className="admin-muted" style={{ fontSize: 13 }}>
        Chuyến đi này chưa có dữ liệu tọa độ GPS được ghi nhận.
      </p>
    );
  }

  const endPt = validPoints[validPoints.length - 1];
  const currentReplayPt = validPoints[Math.min(replayIndex, validPoints.length - 1)];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: 8,
          padding: '10px 12px',
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: 10,
          fontSize: 12,
        }}
      >
        <div>
          <span style={{ color: '#64748b', display: 'block' }}>Quãng đường (Haversine)</span>
          <strong style={{ color: '#0f172a', fontSize: 14 }}>
            {new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(computedDistance)} km
          </strong>
        </div>
        <div>
          <span style={{ color: '#64748b', display: 'block' }}>Thời lượng</span>
          <strong style={{ color: '#0f172a', fontSize: 14 }}>{formatDurationVi(durationSeconds)}</strong>
        </div>
        <div>
          <span style={{ color: '#64748b', display: 'block' }}>Số điểm GPS đã lọc</span>
          <strong style={{ color: '#0f172a', fontSize: 14 }}>{validPoints.length} điểm</strong>
        </div>
        <div>
          <span style={{ color: '#64748b', display: 'block' }}>Bắt đầu → Kết thúc</span>
          <strong style={{ color: '#0f172a', fontSize: 12 }}>
            {formatDateTimeVi(departedAt ?? validPoints[0].recorded_at)} → {formatDateTimeVi(completedAt ?? endPt.recorded_at)}
          </strong>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="admin-primary"
            disabled={validPoints.length < 2}
            onClick={() => {
              if (replayIndex >= validPoints.length - 1) setReplayIndex(0);
              setPlaying(prev => !prev);
            }}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? 'Tạm dừng' : 'Phát lại hành trình'}
          </button>
          <button
            type="button"
            className="admin-secondary"
            disabled={validPoints.length < 2}
            onClick={() => {
              setPlaying(false);
              setReplayIndex(0);
            }}
          >
            <RotateCcw size={14} />
            Đặt lại
          </button>
          <span style={{ fontSize: 12, color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Route size={13} />
            Điểm {replayIndex + 1}/{validPoints.length}
            {currentReplayPt?.temperature_c != null ? ` · ${currentReplayPt.temperature_c.toFixed(1)} °C` : ''}
          </span>
        </div>

        <a
          className="admin-secondary"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}
          href={googleMapsDirectionsUrl(endPt.lat, endPt.lng)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Navigation size={14} />
          Chỉ đường tới điểm cuối
        </a>
      </div>

      <div
        ref={containerRef}
        role="region"
        aria-label="Bản đồ lịch sử tuyến đường"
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
