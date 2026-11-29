import { createSupabaseRestFetch } from '../../shared/supabaseRest'

export const supabaseFetch = createSupabaseRestFetch(
  import.meta.env.VITE_SUPABASE_URL || '',
  import.meta.env.VITE_SUPABASE_ANON_KEY || '',
)
