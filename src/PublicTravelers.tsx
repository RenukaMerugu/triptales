import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from './AuthContext'
import type { PublicTravelerTrip, TravelerProfile } from './database.types'
import { configError, supabase } from './supabase'
import TravelerIdentity from './TravelerIdentity'

function useOwnProfile() {
  const { session, loading } = useAuth()
  const userId = session?.user.id
  const [profile, setProfile] = useState<TravelerProfile | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setProfile(null)
    setError('')
    if (loading || !userId) return () => { active = false }
    const currentUserId = userId
    async function load() {
      if (!supabase) {
        if (active) setError(configError || 'Supabase is unavailable.')
        return
      }
      try {
        const { data, error: queryError } = await supabase.from('traveler_profiles').select('*').eq('user_id', currentUserId).maybeSingle()
        if (queryError) throw new Error(queryError.message)
        if (active) setProfile(data)
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.')
      }
    }
    void load()
    return () => { active = false }
  }, [loading, userId])

  return { profile: profile?.user_id === userId ? profile : null, setProfile, error }
}

function usePublicTrips(traveler?: string) {
  const [trips, setTrips] = useState<PublicTravelerTrip[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      setTrips([])
      if (!supabase) {
        if (active) { setError(configError || 'Supabase is unavailable.'); setLoading(false) }
        return
      }
      try {
        const { data, error: queryError } = await supabase.rpc('public_traveler_trips', traveler ? { traveler } : {})
        if (queryError) throw new Error(queryError.message)
        if (active) setTrips(data)
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [traveler])

  return { trips, loading, error }
}

function TripCards({ trips }: { trips: PublicTravelerTrip[] }) {
  return <div className="trip-grid">{trips.map(trip => <article className="trip-card" key={trip.id}>
    <p className="eyebrow">{trip.destination}</p>
    <h3 className="serif">{trip.title}</h3>
    {(trip.start_date || trip.end_date) && <p className="trip-dates">{trip.start_date && trip.end_date ? `${trip.start_date} – ${trip.end_date}` : trip.start_date ? `From ${trip.start_date}` : `Until ${trip.end_date}`}</p>}
    {trip.description && <p className="trip-description">{trip.description}</p>}
    <div className="trip-card-actions"><Link className="trip-action" to={`/stories/${trip.id}`}>Read story <span className="sr-only">{trip.title}</span></Link></div>
  </article>)}</div>
}

export function PublicTravelers() {
  const { trips, loading, error } = usePublicTrips()
  const own = useOwnProfile()
  const travelers = new Map<string, PublicTravelerTrip[]>()
  for (const trip of trips) {
    const group = travelers.get(trip.traveler_id) ?? []
    group.push(trip)
    travelers.set(trip.traveler_id, group)
  }

  if (loading) return <p role="status">Loading public trips…</p>
  if (error) return <p className="form-message form-error" role="alert">Could not load public trips: {error}</p>
  if (trips.length === 0) return <p className="auth-description">No public trips yet.</p>
  return <>{own.error && <p className="form-message form-error" role="alert">Could not load your profile editing controls: {own.error}</p>}<div className="traveler-groups">{[...travelers.entries()].map(([id, group]) => <section key={id} className="traveler-group">
    <TravelerIdentity name={group[0].display_name} avatarPath={group[0].avatar_path} travelerId={id} variant="list" ownProfile={own.profile} onProfileSaved={own.setProfile} />
    <TripCards trips={group} />
  </section>)}</div></>
}

export function TravelerTrips({ travelerId }: { travelerId: string }) {
  const { trips, loading, error } = usePublicTrips(travelerId)
  const own = useOwnProfile()
  if (loading) return <p role="status">Loading trips…</p>
  if (error) return <p className="form-message form-error" role="alert">Could not load trips: {error}</p>
  if (!trips.length) return <p className="form-message form-error" role="alert">This traveler has no public trips or is no longer available.</p>
  const name = own.profile?.public_id === travelerId ? own.profile.display_name : trips[0].display_name
  return <>
    {own.error && <p className="form-message form-error" role="alert">Could not load your profile editing controls: {own.error}</p>}
    <TravelerIdentity name={trips[0].display_name} avatarPath={trips[0].avatar_path} travelerId={travelerId} variant="page" ownProfile={own.profile} onProfileSaved={own.setProfile} />
    <p className="auth-description">Public trips shared by {name}.</p>
    <TripCards trips={trips} />
  </>
}
