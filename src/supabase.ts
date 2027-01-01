import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const recoverySessionKey = 'triptales-password-recovery'

const hash = new URLSearchParams(window.location.hash.slice(1))
const query = new URLSearchParams(window.location.search)
if (window.location.pathname === '/reset-password' &&
  (hash.has('access_token') || hash.has('error') || hash.has('error_code') || query.has('code') || query.has('error'))) {
  sessionStorage.removeItem(recoverySessionKey)
}

function isValidUrl(value: string) {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' ||
      (parsed.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname))
  } catch {
    return false
  }
}

export const configError = !url || !key
  ? 'Supabase is not configured. Set the project URL and publishable key as described in the README.'
  : !isValidUrl(url)
    ? 'The Supabase project URL must use HTTPS (or HTTP for localhost). Check your configuration.'
    : null

export const supabase = !configError && url && key ? createClient<Database>(url, key) : null
