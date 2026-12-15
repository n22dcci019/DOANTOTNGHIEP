export function serviceBase(value?: string): string {
  const origin = value?.trim().replace(/\/+$/, '') ?? '';
  if (import.meta.env.DEV && typeof window !== 'undefined' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname) &&
      /^https:\/\/[a-z0-9-]+\.ngrok-free\.(dev|app)$/i.test(origin)) {
    return window.location.origin + '/coldtrack-proxy';
  }
  return origin;
}
