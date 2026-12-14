import { useEffect, useState } from 'react';
import { fetchTripRoute, type TripRouteData } from '../../services/tripRouteApi';
import { TripRouteHistoryMap } from './TripRouteHistoryMap';

export function TripRouteDrawerSection({
  tripId,
  departedAt,
  completedAt,
}: {
  tripId: string;
  departedAt?: string | null;
  completedAt?: string | null;
}) {
  const [route, setRoute] = useState<TripRouteData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    void fetchTripRoute(tripId, { departedAt, completedAt }, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setRoute(data);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [tripId, departedAt, completedAt]);

  if (loading && !route) {
    return <p className="admin-muted">Đang tải dữ liệu hành trình GPS…</p>;
  }

  return (
    <TripRouteHistoryMap
      points={route?.points ?? []}
      distanceKm={route?.total_distance_km}
      durationSeconds={route?.total_duration_seconds}
      departedAt={route?.departed_at ?? departedAt}
      completedAt={route?.completed_at ?? completedAt}
    />
  );
}
