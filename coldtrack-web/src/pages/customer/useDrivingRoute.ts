import { useEffect, useState } from 'react';
import type { ShipmentPins } from '../../mock/types';
import { drivingRouteUrl, fetchDrivingRoute } from '../../services/shipmentRoute';
import type { DrivingRoute } from '../../services/shipmentRoute';

interface RouteResult {
  url: string;
  route?: DrivingRoute;
  error?: string;
}

export function useDrivingRoute({ pickup, delivery }: ShipmentPins, duplicate = false) {
  const url = pickup && delivery && !duplicate ? drivingRouteUrl(pickup, delivery) : '';
  const [result, setResult] = useState<RouteResult>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const route = await fetchDrivingRoute(url, controller.signal);
        if (controller.signal.aborted) return;
        setResult(route ? { url, route } : { url, error: 'Không tìm thấy đường ô tô. Hãy kiểm tra hai ghim gần đường xe chạy.' });
      } catch {
        if (!controller.signal.aborted) setResult({ url, error: 'Chưa tải được tuyến đường.' });
      }
    }, 450);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [url, attempt]);

  const current = result?.url === url ? result : undefined;
  return {
    route: current?.route,
    error: current?.error,
    loading: !!url && !current,
    retry() {
      setResult(undefined);
      setAttempt(value => value + 1);
    },
  };
}
