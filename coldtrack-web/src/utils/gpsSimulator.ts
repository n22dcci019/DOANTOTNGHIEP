export interface SimulatedGpsPoint {
  lat: number;
  lng: number;
  temperature_c: number;
  recorded_at: string;
}

// Realistic cold-chain route in Ho Chi Minh City (Thu Duc -> District 1 -> Binh Chanh)
export const DEMO_ROUTE_COORDINATES: ReadonlyArray<{ lat: number; lng: number }> = [
  { lat: 10.8411, lng: 106.8099 },
  { lat: 10.8358, lng: 106.7985 },
  { lat: 10.8295, lng: 106.7842 },
  { lat: 10.8211, lng: 106.7684 },
  { lat: 10.8124, lng: 106.7529 },
  { lat: 10.8038, lng: 106.7376 },
  { lat: 10.7991, lng: 106.7235 },
  { lat: 10.7924, lng: 106.7112 },
  { lat: 10.7846, lng: 106.7041 },
  { lat: 10.7769, lng: 106.7009 },
  { lat: 10.7685, lng: 106.6932 },
  { lat: 10.7594, lng: 106.6824 },
  { lat: 10.7492, lng: 106.6678 },
  { lat: 10.7386, lng: 106.6512 },
  { lat: 10.7294, lng: 106.6345 },
];

export function nextSimulatedPoint(stepIndex: number): SimulatedGpsPoint {
  const idx = stepIndex % DEMO_ROUTE_COORDINATES.length;
  const base = DEMO_ROUTE_COORDINATES[idx];
  const jitterLat = ((stepIndex % 3) - 1) * 0.00015;
  const jitterLng = ((stepIndex % 5) - 2) * 0.00012;
  return {
    lat: Number((base.lat + jitterLat).toFixed(6)),
    lng: Number((base.lng + jitterLng).toFixed(6)),
    temperature_c: Number((-19.2 + Math.sin(stepIndex * 0.5) * 0.6).toFixed(1)),
    recorded_at: new Date().toISOString(),
  };
}
