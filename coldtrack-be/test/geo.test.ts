import { describe, expect, it } from '@jest/globals';
import { calculateRouteDistanceKm, filterStationaryPoints, haversineDistanceKm } from '../libs/geo.js';

describe('geo Haversine and stationary filtering', () => {
  it('computes Haversine distance between two HCMC coordinates', () => {
    const km = haversineDistanceKm(10.8411, 106.8099, 10.7769, 106.7009);
    expect(km).toBeGreaterThan(13);
    expect(km).toBeLessThan(15);
  });

  it('filters stationary points within 10 meters while preserving start and end', () => {
    const points = [
      { lat: 10.8411, lng: 106.8099 },
      { lat: 10.841101, lng: 106.809901 }, // ~0.15m away -> filtered
      { lat: 10.8358, lng: 106.7985 },
      { lat: 10.835802, lng: 106.798501 }, // ~0.25m away -> filtered
      { lat: 10.7769, lng: 106.7009 },
    ];
    const filtered = filterStationaryPoints(points, 10);
    expect(filtered).toHaveLength(3);
    expect(filtered[0]).toEqual(points[0]);
    expect(filtered[1]).toEqual(points[2]);
    expect(filtered[2]).toEqual(points[4]);
    expect(calculateRouteDistanceKm(filtered)).toBeGreaterThan(13);
  });
});
