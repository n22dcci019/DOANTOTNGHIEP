import { z } from 'zod';

// Validate the complete published row before exposing the three-field signal.
// No business-row subscription or client-side business-data stripping is used.
const signal = z.object({
  id: z.union([z.string().regex(/^\d+$/), z.number().int().positive()]),
  target_user_id: z.uuid(), source_table: z.enum(['alerts', 'notifications']),
  source_id: z.uuid(), event: z.enum(['INSERT', 'UPDATE']),
  created_at: z.iso.datetime({ offset: true }),
}).strict();

export function toRealtimeSignal(row: unknown) {
  const parsed = signal.parse(row);
  return { source_table: parsed.source_table, event: parsed.event, source_id: parsed.source_id };
}
