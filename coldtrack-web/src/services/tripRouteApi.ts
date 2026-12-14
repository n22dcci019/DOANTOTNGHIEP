import { getSupabaseClient } from '../auth/supabase';
import { calculateRouteDistanceKm, filterStationaryPoints } from '../utils/geo';
import { DEMO_ROUTE_COORDINATES } from '../utils/gpsSimulator';

export interface TripRoutePoint {
  lat: number;
  lng: number;
  temperature_c: number | null;
  recorded_at: string;
}

export interface TripRouteData {
  trip_id: string;
  status: string;
  departed_at: string | null;
  completed_at: string | null;
  total_distance_km: number | null;
  total_duration_seconds: number | null;
  points: TripRoutePoint[];
}

export interface LocalSavedTripSummary {
  id: string;
  code: string;
  product: string;
  routeLabel: string;
  vehiclePlate: string;
  driverName: string;
  departed_at: string;
  completed_at: string;
  total_distance_km: number;
  total_duration_seconds: number;
  points: TripRoutePoint[];
}

const STORAGE_KEY = 'coldtrack:trip-routes:v1';

function getApiBase(): string {
  return import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') ?? '';
}

async function getAccessToken(): Promise<string | null> {
  if (!getApiBase()) return null;
  try {
    const { data, error } = await getSupabaseClient().auth.getSession();
    if (error || !data.session?.access_token) return null;
    return data.session.access_token;
  } catch {
    return null;
  }
}

export function loadLocalSavedTrips(): LocalSavedTripSummary[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalSavedTripSummary[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalCompletedTrip(trip: LocalSavedTripSummary): void {
  const existing = loadLocalSavedTrips().filter(item => item.id !== trip.id);
  const filteredPoints = filterStationaryPoints(trip.points, 10);
  const distanceKm = calculateRouteDistanceKm(filteredPoints);
  const next: LocalSavedTripSummary = {
    ...trip,
    points: filteredPoints,
    total_distance_km: trip.total_distance_km > 0 ? trip.total_distance_km : distanceKm,
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([next, ...existing].slice(0, 30)));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function buildFallbackRouteForTrip(tripId: string, departedAt?: string | null, completedAt?: string | null): TripRouteData {
  const local = loadLocalSavedTrips().find(item => item.id === tripId || item.code === tripId);
  if (local) {
    return {
      trip_id: local.id,
      status: 'completed',
      departed_at: local.departed_at,
      completed_at: local.completed_at,
      total_distance_km: local.total_distance_km,
      total_duration_seconds: local.total_duration_seconds,
      points: local.points,
    };
  }

  const endMs = completedAt ? new Date(completedAt).getTime() : Date.now();
  const baseEnd = Number.isFinite(endMs) ? endMs : Date.now();
  const points: TripRoutePoint[] = DEMO_ROUTE_COORDINATES.map((coord, idx) => ({
    lat: coord.lat,
    lng: coord.lng,
    temperature_c: Number((-19.0 + Math.sin(idx * 0.4) * 0.5).toFixed(1)),
    recorded_at: new Date(baseEnd - (DEMO_ROUTE_COORDINATES.length - 1 - idx) * 10000).toISOString(),
  }));

  const startIso = departedAt ?? points[0]?.recorded_at ?? null;
  const endIso = completedAt ?? points[points.length - 1]?.recorded_at ?? null;
  const durationSec =
    startIso && endIso
      ? Math.max(0, Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 1000))
      : (points.length - 1) * 10;

  return {
    trip_id: tripId,
    status: 'completed',
    departed_at: startIso,
    completed_at: endIso,
    total_distance_km: calculateRouteDistanceKm(points),
    total_duration_seconds: durationSec,
    points,
  };
}

export async function fetchTripRoute(
  tripId: string,
  fallbackMeta?: { departedAt?: string | null; completedAt?: string | null },
  signal?: AbortSignal,
): Promise<TripRouteData> {
  const local = loadLocalSavedTrips().find(item => item.id === tripId || item.code === tripId);
  if (local) {
    return {
      trip_id: local.id,
      status: 'completed',
      departed_at: local.departed_at,
      completed_at: local.completed_at,
      total_distance_km: local.total_distance_km,
      total_duration_seconds: local.total_duration_seconds,
      points: local.points,
    };
  }

  const base = getApiBase();
  const token = await getAccessToken();
  if (base && token) {
    try {
      const response = await fetch(`${base}/api/v1/trips/${encodeURIComponent(tripId)}/route`, {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      });
      if (response.ok) {
        const json = (await response.json()) as TripRouteData;
        if (json.points && json.points.length > 0) {
          return json;
        }
      }
    } catch {
      // Fallback below when offline or mock trip
    }
  }

  return buildFallbackRouteForTrip(tripId, fallbackMeta?.departedAt, fallbackMeta?.completedAt);
}
