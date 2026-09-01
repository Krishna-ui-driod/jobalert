// ─── Supabase Service Role Client ────────────────────────────────────────────
// Used ONLY in server-side API routes that need to bypass RLS.
// NEVER import this in client components or Server Components that render HTML.
// The service role key grants full DB access — treat it like a root password.
import { createClient as createSupabaseClient } from '@supabase/supabase-js'

let _serviceClient: ReturnType<typeof createSupabaseClient> | null = null

export function getServiceClient() {
  if (_serviceClient) return _serviceClient

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !key) {
    throw new Error(
      '[serviceClient] Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY env vars.'
    )
  }

  _serviceClient = createSupabaseClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  return _serviceClient
}
