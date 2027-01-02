import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { PublicTravelerTrip } from './database.types'
import ProfilePhoto from './ProfilePhoto'
import { configError, supabase } from './supabase'

function usePublicTrips(traveler?: string, refreshKey = 0) {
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
  }, [traveler, refreshKey])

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

export function PublicTravelers({ refreshKey = 0 }: { refreshKey?: number }) {
  const { trips, loading, error } = usePublicTrips(undefined, refreshKey)
  const travelers = new Map<string, PublicTravelerTrip[]>()
  for (const trip of trips) {
    const group = travelers.get(trip.traveler_id) ?? []
    group.push(trip)
    travelers.set(trip.traveler_id, group)
  }

  if (loading) return <p role="status">Loading public trips…</p>
  if (error) return <p className="form-message form-error" role="alert">Could not load public trips: {error}</p>
  if (trips.length === 0) return <p className="auth-description">No public trips yet.</p>
  return <div className="traveler-groups">{[...travelers.entries()].map(([id, group]) => <section key={id} className="traveler-group">
    <div className="traveler-heading">
      <ProfilePhoto path={group[0].avatar_path} name={group[0].display_name} />
      <h3 className="serif"><Link to={`/travelers/${id}`}>{group[0].display_name}'s trips</Link></h3>
    </div>
    <TripCards trips={group} />
  </section>)}</div>
}

export function TravelerTrips({ travelerId }: { travelerId: string }) {
  const { trips, loading, error } = usePublicTrips(travelerId)
  if (loading) return <p role="status">Loading trips…</p>
  if (error) return <p className="form-message form-error" role="alert">Could not load trips: {error}</p>
  if (!trips.length) return <p className="form-message form-error" role="alert">This traveler has no public trips or is no longer available.</p>
  return <>
    <div className="traveler-heading">
      <ProfilePhoto path={trips[0].avatar_path} name={trips[0].display_name} />
      <h1 className="serif">{trips[0].display_name}'s trips<span className="logo-dot">.</span></h1>
    </div>
    <p className="auth-description">Public trips shared by {trips[0].display_name}.</p>
    <TripCards trips={trips} />
  </>
}
