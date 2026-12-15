import { getSupabaseClient } from '../auth/supabase';
import { apiRequest, type ApiMeResponse } from './apiClient';

export async function readMyProfile(signal?: AbortSignal): Promise<ApiMeResponse> {
  const me = await apiRequest<ApiMeResponse>('/api/v1/me', { signal });
  if (me.version !== undefined || !me.id) return me;

  // Older /me responses omit version. Read the editable fields and version together
  // under the current user's RLS policy so a later save checks the displayed snapshot.
  const query = getSupabaseClient()
    .from('profiles')
    .select('id,full_name,phone,email,version')
    .eq('id', me.id);
  const timeout = AbortSignal.timeout(10000);
  const { data, error } = await query.abortSignal(signal ? AbortSignal.any([signal, timeout]) : timeout).maybeSingle();
  if (error || data?.id !== me.id || !Number.isSafeInteger(data.version) || data.version < 1) return me;
  return { ...me, ...data };
}
