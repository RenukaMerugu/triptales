import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { configError, supabase } from './supabase'

type Mode = 'login' | 'register' | 'forgot' | 'reset'

const content: Record<Mode, { eyebrow: string; title: string; description: string; button: string }> = {
  login: {
    eyebrow: 'Welcome back',
    title: 'Your stories await.',
    description: 'Sign in to your little corner of the world.',
    button: 'Sign in',
  },
  register: {
    eyebrow: 'A new beginning',
    title: 'Let the stories begin.',
    description: 'Create an account to start your TripTales journey.',
    button: 'Create account',
  },
  forgot: {
    eyebrow: 'A little help',
    title: 'Forgot your password?',
    description: "We'll send you a link to choose a new one.",
    button: 'Send reset link',
  },
  reset: {
    eyebrow: 'A fresh start',
    title: 'Choose a new password.',
    description: 'Enter a new password for your account.',
    button: 'Update password',
  },
}

export default function AuthPage({ mode }: { mode: Mode }) {
  const { session, loading, recovery, finishRecovery } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const copy = content[mode]

  if (loading) return <main className="auth-loading" role="status">Loading your session…</main>
  if (session && (mode === 'login' || mode === 'register')) return <Navigate to="/dashboard" replace />

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) {
      setError(configError ?? 'Supabase is unavailable.')
      return
    }

    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')
    const confirmation = String(form.get('confirmation') ?? '')
    if ((mode === 'register' || mode === 'reset') && password !== confirmation) {
      setError('Passwords do not match.')
      return
    }

    setError('')
    setMessage('')
    setBusy(true)
    try {
      if (mode === 'register') {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/login` },
        })
        if (authError) throw authError
        if (!data.session) {
          setMessage('If this email can be registered, check your inbox for a confirmation link. Then sign in.')
        }
      } else if (mode === 'login') {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
        if (authError) throw authError
      } else if (mode === 'forgot') {
        finishRecovery()
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        })
        if (authError) throw authError
        setMessage('If an account exists for this email, a password reset link has been sent.')
      } else {
        const { error: authError } = await supabase.auth.updateUser({ password })
        if (authError) throw authError
        finishRecovery()
        setMessage('Your password has been updated. You can continue to your dashboard.')
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-shell">
      <header className="auth-header wrap">
        <Link className="logo" to="/" aria-label="TripTales home"><span className="logo-mark" aria-hidden="true">t</span> TripTales<span className="logo-dot">.</span></Link>
        <Link className="text-link" to="/">Back to home <span aria-hidden="true">↗</span></Link>
      </header>
      <main className="auth-main">
        <div className="auth-card">
          <p className="eyebrow">{copy.eyebrow}</p>
          <h1 className="serif">{copy.title}</h1>
          <p className="auth-description">{copy.description}</p>
          {configError && <p className="form-message form-error" role="alert">{configError}</p>}
          {mode === 'reset' && message ? (
            <p className="form-message form-success" role="status">{message}</p>
          ) : mode === 'reset' && !recovery && !configError ? (
            <p className="form-message form-error" role="alert">This reset link is invalid or has expired. <Link to="/forgot-password">Request a new link.</Link></p>
          ) : mode !== 'reset' || recovery ? (
            <form className="auth-form" onSubmit={handleSubmit}>
              {mode === 'reset' && <p className="auth-description">Updating password for {session?.user.email}.</p>}
              {mode !== 'reset' && (
                <label>Email address
                  <input name="email" type="email" autoComplete="email" required />
                </label>
              )}
              {mode !== 'forgot' && (
                <label>{mode === 'reset' ? 'New password' : 'Password'}
                  <input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'login' ? undefined : 8} required />
                  {mode !== 'login' && <span className="field-hint">At least 8 characters.</span>}
                </label>
              )}
              {(mode === 'register' || mode === 'reset') && (
                <label>Confirm password
                  <input name="confirmation" type="password" autoComplete="new-password" minLength={8} required />
                </label>
              )}
              {mode === 'login' && <Link className="auth-inline-link" to="/forgot-password">Forgot password?</Link>}
              {error && <p className="form-message form-error" role="alert">{error}</p>}
              {message && <p className="form-message form-success" role="status">{message}</p>}
              <button className="button auth-submit" type="submit" disabled={busy || Boolean(configError)}>{busy ? 'Please wait…' : copy.button} <span aria-hidden="true">→</span></button>
            </form>
          ) : null}
          {mode === 'login' && <p className="auth-switch">New to TripTales? <Link to="/register">Create an account</Link></p>}
          {mode === 'register' && <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>}
          {mode === 'forgot' && <p className="auth-switch"><Link to="/login">Return to sign in</Link></p>}
          {mode === 'reset' && session && <p className="auth-switch"><Link to="/dashboard">Go to dashboard</Link></p>}
        </div>
        <p className="auth-caption">A little space for your big adventures. ✳</p>
      </main>
    </div>
  )
}
