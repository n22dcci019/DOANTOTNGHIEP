import { useCallback, useEffect, useRef, useState } from 'react';

const LIVE_POLL_INTERVAL_MS = 10_000;

export function useDashboardData<T>(service: { load(signal?: AbortSignal): Promise<T> }, live: boolean) {
  const [snapshot, setSnapshot] = useState<{ service: typeof service; data: T | null; error: string }>();
  const [refreshing, setRefreshing] = useState(false);
  const pending = useRef<AbortController | null>(null);

  const load = useCallback(async (background: boolean) => {
    // A background poll must never supersede an explicit refresh or a profile save.
    if (background && pending.current) return;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    if (!background) setRefreshing(true);
    try {
      const data = await service.load(controller.signal);
      if (!controller.signal.aborted) setSnapshot({ service, data, error: '' });
    } catch (failure) {
      if (!controller.signal.aborted && !background) {
        const error = failure instanceof Error ? failure.message : 'Không thể tải dữ liệu.';
        setSnapshot({ service, data: null, error });
      }
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        if (!background) setRefreshing(false);
      }
    }
  }, [service]);

  const refresh = useCallback(() => load(false), [load]);
  useEffect(() => {
    void refresh();
    return () => pending.current?.abort();
  }, [refresh]);

  useEffect(() => {
    if (!live || typeof document === 'undefined') return;
    const onVisible = () => {
      if (!document.hidden) void load(true);
    };
    const timer = window.setInterval(onVisible, LIVE_POLL_INTERVAL_MS);
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [live, load]);

  const current = snapshot?.service === service ? snapshot : undefined;
  return {
    data: current?.data ?? null,
    loading: refreshing || !current,
    error: refreshing ? '' : current?.error ?? '',
    refresh,
  };
}
