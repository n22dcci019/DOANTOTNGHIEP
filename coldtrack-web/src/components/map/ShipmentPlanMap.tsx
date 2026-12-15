import { useEffect, useRef } from 'react';
import Leaflet from 'leaflet';
import { createEndpointDivIcon, OSM_ATTRIBUTION, OSM_TILE_URL } from './leafletSetup';
import type { GeoPoint } from '../../utils/geo';
import type { ShipmentPins } from '../../mock/types';

interface MapProps extends ShipmentPins {
  path?: GeoPoint[];
  onPick?: (point: GeoPoint) => void;
}

export function ShipmentPlanMap({ pickup, delivery, path, onPick }: MapProps) {
  const container = useRef<HTMLDivElement>(null);
  const instance = useRef<Leaflet.Map | null>(null);
  useEffect(() => {
    const element = container.current!;
    const map = Leaflet.map(element, { scrollWheelZoom: false }).setView([10.78, 106.69], 10);
    Leaflet.tileLayer(OSM_TILE_URL, { attribution: OSM_ATTRIBUTION, maxZoom: 19 }).addTo(map);
    instance.current = map;
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => map.invalidateSize());
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      map.remove();
      instance.current = null;
    };
  }, []);

  useEffect(() => {
    const map = instance.current!;
    if (!onPick) return;
    function pick({ latlng }: Leaflet.LeafletMouseEvent) {
      onPick?.({ lat: +latlng.lat.toFixed(6), lng: +latlng.lng.toFixed(6) });
    }
    map.on('click', pick);
    return () => { map.off('click', pick); };
  }, [onPick]);

  const startLat = pickup?.lat, startLng = pickup?.lng;
  const endLat = delivery?.lat, endLng = delivery?.lng;
  useEffect(() => {
    const map = instance.current!;
    const layers = Leaflet.featureGroup().addTo(map);
    if (path) Leaflet.polyline(path, { color: '#1d4ed8', weight: 5, opacity: 0.9 }).addTo(layers);
    if (startLat != null && startLng != null) {
      Leaflet.marker([startLat, startLng], { icon: createEndpointDivIcon('start'), title: 'A · Điểm lấy hàng' }).addTo(layers);
    }
    if (endLat != null && endLng != null) {
      Leaflet.marker([endLat, endLng], { icon: createEndpointDivIcon('end'), title: 'B · Điểm giao hàng' }).addTo(layers);
    }
    const bounds = layers.getBounds();
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [28, 28], maxZoom: 15, animate: false });
    return () => { map.removeLayer(layers); };
  }, [startLat, startLng, endLat, endLng, path]);

  return <div ref={container} aria-label="Bản đồ hành trình dự kiến" role="region"
    className={onPick ? 'shipment-plan-map is-picking' : 'shipment-plan-map'} />;
}
