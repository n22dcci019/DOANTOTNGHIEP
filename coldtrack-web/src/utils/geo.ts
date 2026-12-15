const EARTH_RADIUS_KM = 6371.0088;

export interface GeoPoint { lat: number; lng: number }

export function isCoordinate(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180;
}

export function parseCoordinates(value: string): GeoPoint | undefined {
  const match = value.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return undefined;
  const lat = Number(match[1]), lng = Number(match[2]);
  return isCoordinate(lat, lng) ? { lat, lng } : undefined;
}

export function formatCoordinates(point: GeoPoint): string {
  return `${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}`;
}

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Calculate great-circle distance in kilometers between two WGS84 coordinates
 * using the Haversine formula.
 */
export function haversineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const clamped = Math.min(1, Math.max(0, a));
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(clamped));
}

/**
 * Sum Haversine distances along an ordered sequence of GPS points.
 */
export function calculateRouteDistanceKm(points: ReadonlyArray<{ lat: number; lng: number }>): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += haversineDistanceKm(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng);
  }
  return Math.round(total * 1000) / 1000;
}

/**
 * Filter out stationary/duplicate GPS points whose distance from the last kept
 * point is below `minDistanceMeters` (always keeping the first and last point).
 */
export function filterStationaryPoints<T extends { lat: number; lng: number }>(
  points: ReadonlyArray<T>,
  minDistanceMeters = 10,
): T[] {
  if (points.length <= 2) return [...points];
  const minKm = minDistanceMeters / 1000;
  const kept: T[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = kept[kept.length - 1];
    if (haversineDistanceKm(prev.lat, prev.lng, points[i].lat, points[i].lng) >= minKm) {
      kept.push(points[i]);
    }
  }
  const last = points[points.length - 1];
  const prev = kept[kept.length - 1];
  if (haversineDistanceKm(prev.lat, prev.lng, last.lat, last.lng) >= 0.001 || kept.length === 1) {
    kept.push(last);
  }
  return kept;
}

export function googleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function formatDurationVi(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return '—';
  const totalSec = Math.round(seconds);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) return `${hours} giờ ${minutes} phút`;
  if (minutes > 0) return `${minutes} phút ${secs} giây`;
  return `${secs} giây`;
}
