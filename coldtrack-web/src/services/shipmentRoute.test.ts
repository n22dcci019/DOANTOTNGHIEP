import { afterEach, describe, expect, it, vi } from 'vitest';
import { describeRoute, drivingRouteUrl, fetchDrivingRoute, searchAddresses } from './shipmentRoute';

afterEach(() => vi.unstubAllGlobals());

describe('shipment route preview', () => {
  const pickup = { lat: 10.77253, lng: 106.698037 };
  const delivery = { lat: 10.814942, lng: 106.710701 };
  const url = drivingRouteUrl(pickup, delivery);
  const signal = new AbortController().signal;

  it('uses Vietnamese address results with valid coordinates', async () => {
    const feature = {
      properties: { countrycode: 'VN', name: 'Chợ Bến Thành', city: 'TP.HCM' },
      geometry: { coordinates: [pickup.lng, pickup.lat] },
    };
    const features = [feature, feature, { ...feature, geometry: { coordinates: [0, 200] } }];
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ features })));
    expect(await searchAddresses('Bến Thành', signal)).toEqual([{ label: 'Chợ Bến Thành, TP.HCM', point: pickup }]);
  });

  it('uses the road distance and duration, reversing GeoJSON coordinates for Leaflet', async () => {
    expect(url).toContain('/driving/106.698037,10.772530;106.710701,10.814942');
    const coordinates = [[pickup.lng, pickup.lat], [106.71, 10.8], [delivery.lng, delivery.lat]];
    const route = { geometry: { coordinates }, distance: 6675, duration: 536 };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ code: 'Ok', routes: [route] })));
    const result = await fetchDrivingRoute(url, signal);
    expect(result?.path).toEqual([pickup, { lat: 10.8, lng: 106.71 }, delivery]);
    expect(describeRoute(result!)).toBe('6,7 km · khoảng 9 phút');
  });

  it('never reports a straight-line fallback as a driving route', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(Response.json({ code: 'NoRoute' }, { status: 400 }))
      .mockResolvedValueOnce(Response.json({ code: 'Ok', routes: [] })));
    expect(await fetchDrivingRoute(url, signal)).toBeNull();
    await expect(fetchDrivingRoute(url, signal)).rejects.toThrow();
  });
});
