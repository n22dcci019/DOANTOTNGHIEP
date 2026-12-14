export function apiCorsOptions(origins?: string) {
  return {
    origin: (origins?.trim() || 'http://localhost:5173')
      .split(',')
      .map(origin => origin.trim())
      .filter(Boolean),
    allowedHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key'],
    credentials: false,
  };
}
