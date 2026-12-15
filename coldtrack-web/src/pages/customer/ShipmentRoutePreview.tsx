import { ExternalLink, Route } from 'lucide-react';
import { ShipmentPlanMap } from '../../components/map/ShipmentPlanMap';
import type { ShipmentPins } from '../../mock/types';
import { describeRoute } from '../../services/shipmentRoute';
import { useDrivingRoute } from './useDrivingRoute';
import { formatCoordinates } from '../../utils/geo';
import type { GeoPoint } from '../../utils/geo';
import './shipmentRoute.css';

interface PreviewProps {
  pins: ShipmentPins;
  origin: string;
  destination: string;
  estimate: ReturnType<typeof useDrivingRoute>;
  hint?: string;
  onPick?: (point: GeoPoint) => void;
}

export function ShipmentRoutePreview({ pins, origin, destination, estimate, hint, onPick }: PreviewProps) {
  const { route, loading, error, retry } = estimate;
  const params = new URLSearchParams({
    api: '1',
    origin: pins.pickup ? formatCoordinates(pins.pickup) : origin,
    destination: pins.delivery ? formatCoordinates(pins.delivery) : destination,
    travelmode: 'driving',
  });
  return (
    <div className="shipment-preview">
      <div className="shipment-route-info">
        <div role="status">
          {hint ? <span>{hint}</span> : loading ? 'Đang tính đường ô tô…' : null}
          {!hint && error && <span>{error} <button type="button" onClick={retry}>Thử lại</button></span>}
          {!hint && route && <strong><Route size={17} aria-hidden />{describeRoute(route)}</strong>}
        </div>
        {origin && destination && (
          <a href={`https://www.google.com/maps/dir/?${params}`} target="_blank" rel="noreferrer">
            Google Maps <ExternalLink size={13} aria-hidden />
          </a>
        )}
      </div>
      <ShipmentPlanMap {...pins} path={route?.path} onPick={onPick} />
      {route && <small>Ước tính theo đường ô tô từ OSRM. Thời gian thực tế tùy giao thông và quy định cho xe tải.</small>}
    </div>
  );
}

export function SavedShipmentRoute({ pins, origin, destination }: Omit<PreviewProps, 'estimate' | 'hint' | 'onPick'>) {
  const estimate = useDrivingRoute(pins);
  return <ShipmentRoutePreview pins={pins} origin={origin} destination={destination} estimate={estimate} />;
}
