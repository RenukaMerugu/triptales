import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { recoverySessionKey, supabase } from './supabase'

type AuthState = {
  session: Session | null
  loading: boolean
  recovery: boolean
  finishRecovery: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<AuthState, 'finishRecovery'>>({ session: null, loading: Boolean(supabase), recovery: false })

  useEffect(() => {
    if (!supabase) return

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' && session) sessionStorage.setItem(recoverySessionKey, session.user.id)
      if (event === 'SIGNED_OUT') sessionStorage.removeItem(recoverySessionKey)
      setState({
        session,
        loading: false,
        recovery: Boolean(session && sessionStorage.getItem(recoverySessionKey) === session.user.id),
      })
    })

    return () => subscription.unsubscribe()
  }, [])

  function finishRecovery() {
    sessionStorage.removeItem(recoverySessionKey)
    setState(previous => ({ ...previous, recovery: false }))
  }

  return <AuthContext.Provider value={{ ...state, finishRecovery }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
