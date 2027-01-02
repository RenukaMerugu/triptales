import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from './AuthContext'
import type { TravelerProfile, Trip, TripInput } from './database.types'
import ProfileForm from './ProfileForm'
import ProfilePhoto from './ProfilePhoto'
import { PublicTravelers } from './PublicTravelers'
import { configError, supabase } from './supabase'
import TripForm from './TripForm'

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))
}

function tripDates(trip: Trip) {
  if (trip.start_date && trip.end_date) return `${formatDate(trip.start_date)} – ${formatDate(trip.end_date)}`
  if (trip.start_date) return `From ${formatDate(trip.start_date)}`
  if (trip.end_date) return `Until ${formatDate(trip.end_date)}`
  return 'Dates to be decided'
}

function TripDashboard({ userId, email }: { userId: string; email: string | undefined }) {
  const [trips, setTrips] = useState<Trip[]>([])
  const [loadingTrips, setLoadingTrips] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Trip | null>(null)
  const [reload, setReload] = useState(0)
  const [profile, setProfile] = useState<TravelerProfile | null>(null)
  const [loadingProfile, setLoadingProfile] = useState(true)
  const [profileError, setProfileError] = useState('')
  const [profileReload, setProfileReload] = useState(0)
  const [showProfile, setShowProfile] = useState(false)
  const [publicReload, setPublicReload] = useState(0)

  useEffect(() => {
    let active = true
    async function loadProfile() {
      if (!supabase) {
        if (active) { setProfileError('Supabase is unavailable.'); setLoadingProfile(false) }
        return
      }
      setLoadingProfile(true)
      setProfileError('')
      try {
        const { data, error: queryError } = await supabase.from('traveler_profiles').select('*').eq('user_id', userId).maybeSingle()
        if (queryError) throw new Error(queryError.message)
        if (active) {
          setProfile(data)
          setShowProfile(!data?.profile_complete)
        }
      } catch (caught) {
        if (active) setProfileError(errorMessage(caught))
      } finally {
        if (active) setLoadingProfile(false)
      }
    }
    void loadProfile()
    return () => { active = false }
  }, [userId, profileReload])

  useEffect(() => {
    let active = true
    async function loadTrips() {
      if (!supabase) {
        if (active) {
          setLoadError('Supabase is unavailable.')
          setLoadingTrips(false)
        }
        return
      }
      setLoadingTrips(true)
      setLoadError('')
      try {
        const { data, error: queryError } = await supabase.from('trips').select('id,user_id,title,destination,description,start_date,end_date,created_at,is_public').eq('user_id', userId).order('created_at', { ascending: false })
        if (queryError) throw new Error(queryError.message)
        if (active) setTrips(data)
      } catch (caught) {
        if (active) setLoadError(errorMessage(caught))
      } finally {
        if (active) setLoadingTrips(false)
      }
    }
    void loadTrips()
    return () => { active = false }
  }, [userId, reload])

  async function signOut() {
    if (!supabase) {
      setError('Supabase is unavailable.')
      return
    }
    setError('')
    setBusy(true)
    try {
      const { error: authError } = await supabase.auth.signOut({ scope: 'local' })
      if (authError) throw authError
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  function openForm(trip: Trip | null) {
    setEditing(trip)
    setShowForm(true)
    setError('')
    setNotice('')
  }

  async function saveTrip(input: TripInput) {
    if (!supabase) {
      setError('Supabase is unavailable.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (editing) {
        const { data, error: updateError } = await supabase.from('trips').update(input).eq('id', editing.id).eq('user_id', userId).eq('is_public', editing.is_public).select().maybeSingle()
        if (updateError) throw new Error(updateError.message)
        if (!data) throw new Error('This trip was not found or its visibility changed in another session.')
        setTrips(current => current.map(trip => trip.id === data.id ? data : trip))
        setNotice('Your trip was updated.')
      } else {
        const { data, error: insertError } = await supabase.from('trips').insert(input).select().single()
        if (insertError) throw new Error(insertError.message)
        setTrips(current => [data, ...current])
        setNotice('Your trip was created.')
      }
      setShowForm(false)
      setEditing(null)
      setPublicReload(value => value + 1)
    } catch (caught) {
      setError(`Could not confirm the trip was saved: ${errorMessage(caught)}. Check the current trip, then close and reopen the form before trying again.`)
      setReload(value => value + 1)
      setPublicReload(value => value + 1)
    } finally {
      setBusy(false)
    }
  }

  async function deleteTrip(trip: Trip) {
    if (!window.confirm(`Delete "${trip.title}"? This cannot be undone.`)) return
    if (!supabase) {
      setError('Supabase is unavailable.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { data, error: deleteError } = await supabase.from('trips').delete().eq('id', trip.id).eq('user_id', userId).select('id').maybeSingle()
      if (deleteError) {
        if (deleteError.code === '23503') throw new Error('Remove this trip’s photo memories before deleting the trip.')
        throw new Error(deleteError.message)
      }
      if (!data) throw new Error('This trip could not be found or is no longer available.')
      setTrips(current => current.filter(item => item.id !== trip.id))
      if (editing?.id === trip.id) {
        setShowForm(false)
        setEditing(null)
      }
      setNotice('Your trip was deleted.')
      setPublicReload(value => value + 1)
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-shell">
      <header className="auth-header wrap">
        <Link className="logo" to="/" aria-label="TripTales home"><span className="logo-mark" aria-hidden="true">t</span> TripTales<span className="logo-dot">.</span></Link>
        <div className="nav-actions">
          <Link className="text-link" to="/explore">Explore stories</Link>
          <button className="text-link sign-out" type="button" onClick={signOut} disabled={busy}>Sign out <span aria-hidden="true">↗</span></button>
        </div>
      </header>
      <main className="dashboard wrap">
        <div className="dashboard-heading">
          <div>
            <p className="eyebrow">Your space to remember</p>
            <h1 className="serif">Welcome to <em>TripTales.</em></h1>
            {email && <p className="auth-description">Signed in as {email}.</p>}
          </div>
          {!showForm && <button className="button dashboard-create" type="button" onClick={() => openForm(null)} disabled={busy || loadingTrips || Boolean(loadError) || loadingProfile || Boolean(profileError) || !profile?.profile_complete}>Add your trip <span aria-hidden="true">＋</span></button>}
        </div>

        {error && <p className="form-message form-error" role="alert">{error}</p>}
        {notice && <p className="form-message form-success" role="status">{notice}</p>}
        {loadingProfile ? <p className="auth-description" role="status">Loading your profile…</p> : profileError ? <div>
          <p className="form-message form-error" role="alert">Could not load your profile: {profileError}</p>
          <button className="trip-action" type="button" onClick={() => setProfileReload(value => value + 1)}>Try again</button>
        </div> : profile?.profile_complete && !showProfile ? <div className="traveler-heading">
          <ProfilePhoto path={profile.avatar_path} name={profile.display_name} />
          <span>{profile.display_name}</span>
          <button className="trip-action" type="button" onClick={() => setShowProfile(true)}>Edit profile</button>
        </div> : null}
        {showProfile && !loadingProfile && !profileError && <ProfileForm
          userId={userId}
          profile={profile}
          onSaved={(saved, warning) => {
            setProfile(saved)
            setShowProfile(false)
            setPublicReload(value => value + 1)
            if (warning) setError(warning)
            else setNotice('Your profile was saved.')
          }}
          onCancel={profile?.profile_complete ? () => setShowProfile(false) : undefined}
        />}
        {showForm && (
          <TripForm
            key={editing?.id ?? 'new'}
            trip={editing}
            busy={busy}
            onSave={saveTrip}
            onCancel={() => { setShowForm(false); setEditing(null); setError('') }}
          />
        )}

        <section className="journeys" aria-labelledby="public-trips-title">
          <div className="journeys-heading"><div><p className="eyebrow">Shared journeys</p><h2 className="serif" id="public-trips-title">Public trips<span className="logo-dot">.</span></h2></div></div>
          <PublicTravelers refreshKey={publicReload} />
        </section>

        <section className="journeys" aria-labelledby="journeys-title">
          <div className="journeys-heading">
            <div><p className="eyebrow">Your collection</p><h2 className="serif" id="journeys-title">My journeys<span className="logo-dot">.</span></h2></div>
            <p className="journeys-private">✳ &nbsp; You control who can see each trip</p>
          </div>
          {loadingTrips ? <p className="auth-description" role="status">Loading your journeys…</p> : loadError ? (
            <div>
              <p className="form-message form-error" role="alert">Could not load trips: {loadError}</p>
              <button className="trip-action" type="button" onClick={() => setReload(value => value + 1)}>Try again</button>
            </div>
          ) : trips.length === 0 ? (
            <div className="dashboard-empty">
              <span className="dashboard-symbol" aria-hidden="true">✳</span>
              <h2 className="serif">Every story starts somewhere.</h2>
              <p>Your journeys will live here. Start with a place you love.</p>
              {!showForm && <button className="text-link trip-action" type="button" onClick={() => openForm(null)} disabled={busy || loadingProfile || Boolean(profileError) || !profile?.profile_complete}>Create your first trip <span aria-hidden="true">→</span></button>}
            </div>
          ) : (
            <div className="trip-grid">
              {trips.map(trip => (
                <article className="trip-card" key={trip.id}>
                  <p className="eyebrow">{trip.destination}</p>
                  <h3 className="serif">{trip.title}</h3>
                  <p className="trip-dates">{tripDates(trip)}</p>
                  <p className="trip-dates">{trip.is_public ? 'Public' : 'Private'}</p>
                  {trip.description && <p className="trip-description">{trip.description}</p>}
                  <div className="trip-card-actions">
                    <Link className="trip-action" to={`/trips/${trip.id}`}>Open <span className="sr-only">{trip.title}</span></Link>
                    <button className="trip-action" type="button" onClick={() => openForm(trip)} disabled={busy || loadingProfile || Boolean(profileError) || !profile?.profile_complete}>Edit <span className="sr-only">{trip.title}</span></button>
                    <button className="trip-action trip-delete" type="button" onClick={() => void deleteTrip(trip)} disabled={busy}>Delete <span className="sr-only">{trip.title}</span></button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

export default function Dashboard() {
  const { session, loading } = useAuth()
  if (loading) return <main className="auth-loading" role="status">Loading your session…</main>
  if (configError) return <main className="auth-loading" role="alert">{configError}</main>
  if (!session) return <Navigate to="/login" replace />
  return <TripDashboard key={session.user.id} userId={session.user.id} email={session.user.email} />
}
