import { isCoordinate } from '../utils/geo';
import type { GeoPoint } from '../utils/geo';

const searchEndpoint = import.meta.env.VITE_PHOTON_URL || 'https://photon.komoot.io/api/';
const routeEndpoint = import.meta.env.VITE_OSRM_URL || 'https://router.project-osrm.org';

export interface AddressMatch { label: string; point: GeoPoint }
export interface DrivingRoute {
  path: GeoPoint[];
  distanceMeters: number;
  durationSeconds: number;
}

function readPoint(pair: unknown): GeoPoint | undefined {
  if (!Array.isArray(pair)) return undefined;
  const [lng, lat] = pair;
  return isCoordinate(lat, lng) ? { lat, lng } : undefined;
}

interface SearchFeature {
  geometry?: { coordinates?: unknown };
  properties?: Record<string, string>;
}

export async function searchAddresses(query: string, signal: AbortSignal): Promise<AddressMatch[]> {
  const params = new URLSearchParams({ q: query.trim(), limit: '8', bbox: '102,8,110,24' });
  const response = await fetch(`${searchEndpoint}?${params}`, {
    headers: { 'Accept-Language': 'vi-VN,vi;q=0.9' },
    signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
  });
  if (!response.ok) throw new Error('Address search failed');
  const data: { features: SearchFeature[] } = await response.json();
  const matches: AddressMatch[] = [];
  for (const feature of data.features) {
    const props = feature.properties;
    const point = readPoint(feature.geometry?.coordinates);
    if (!point || !props || props.countrycode !== 'VN') continue;
    const street = [props.housenumber, props.street].filter(Boolean).join(' ');
    const parts = [props.name, street, props.locality, props.district, props.city, props.state].filter(Boolean);
    const label = [...new Set(parts)].join(', ');
    if (label && !matches.some(item => item.label === label)) matches.push({ label, point });
  }
  return matches.slice(0, 5);
}

export function drivingRouteUrl(start: GeoPoint, end: GeoPoint): string {
  const coordinates = [start, end].map(p => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(';');
  return `${routeEndpoint}/route/v1/driving/${coordinates}?overview=simplified&geometries=geojson&radiuses=1000;1000`;
}

export async function fetchDrivingRoute(url: string, signal: AbortSignal): Promise<DrivingRoute | null> {
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  });
  const data = await response.json();
  if (['NoRoute', 'NoSegment'].includes(data.code)) return null;
  const route = data.routes?.[0];
  const coordinates: unknown = route?.geometry?.coordinates;
  if (!response.ok || data.code !== 'Ok' || !Array.isArray(coordinates) || coordinates.length < 2 ||
      !Number.isFinite(route.distance) || route.distance < 0 || !Number.isFinite(route.duration) || route.duration < 0) {
    throw new Error('Invalid driving route');
  }
  if (!route.distance) return null;
  const path = coordinates.map(pair => {
    const point = readPoint(pair);
    if (!point) throw new Error('Invalid route coordinates');
    return point;
  });
  return { path, distanceMeters: route.distance, durationSeconds: route.duration };
}

export function describeRoute(route: DrivingRoute): string {
  const distance = route.distanceMeters < 1000
    ? `${Math.round(route.distanceMeters)} m`
    : `${(route.distanceMeters / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} km`;
  const minutes = Math.max(1, Math.round(route.durationSeconds / 60));
  const hours = Math.floor(minutes / 60);
  const duration = [hours && `${hours} giờ`, minutes % 60 && `${minutes % 60} phút`].filter(Boolean).join(' ');
  return `${distance} · khoảng ${duration}`;
}
