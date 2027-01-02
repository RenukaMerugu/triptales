import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { Memory, Trip } from './database.types'
import type { MapData } from './mapData'
import { validateMapData } from './mapData'
import MemoryPhoto from './MemoryPhoto'
import { configError, supabase } from './supabase'
import TravelMap from './TravelMap'

type PublicTrip = Pick<Trip, 'id' | 'title' | 'destination' | 'description' | 'start_date' | 'end_date' | 'created_at' | 'is_public'>
const tripFields = 'id,title,destination,description,start_date,end_date,created_at,is_public'

function message(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

function PublicLayout({ children }: { children: ReactNode }) {
  return <div className="auth-shell">
    <header className="auth-header wrap">
      <Link className="logo" to="/" aria-label="TripTales home"><span className="logo-mark" aria-hidden="true">t</span> TripTales<span className="logo-dot">.</span></Link>
      <Link className="text-link" to="/explore">Explore stories</Link>
    </header>
    <main className="dashboard wrap">{children}</main>
  </div>
}

function TripDates({ trip }: { trip: PublicTrip }) {
  if (!trip.start_date && !trip.end_date) return null
  return <p className="trip-dates">{trip.start_date && trip.end_date ? `${trip.start_date} – ${trip.end_date}` : trip.start_date ? `From ${trip.start_date}` : `Until ${trip.end_date}`}</p>
}

export function Explore() {
  const [trips, setTrips] = useState<PublicTrip[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      if (!supabase) {
        if (active) { setError(configError || 'Supabase is unavailable.'); setLoading(false) }
        return
      }
      try {
        const { data, error: queryError } = await supabase.from('trips').select(tripFields).eq('is_public', true).order('created_at', { ascending: false })
        if (queryError) throw new Error(queryError.message)
        if (active) setTrips(data)
      } catch (caught) {
        if (active) setError(message(caught))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [])

  return <PublicLayout>
    <p className="eyebrow">Shared journeys</p>
    <h1 className="serif">Explore stories<span className="logo-dot">.</span></h1>
    <p className="auth-description">Discover trips their owners chose to share publicly.</p>
    {loading ? <p role="status">Loading stories…</p> : error ? <p className="form-message form-error" role="alert">Could not load stories: {error}</p> : trips.length === 0 ? (
      <p className="auth-description">No public stories yet.</p>
    ) : <div className="trip-grid">{trips.map(trip => <article className="trip-card" key={trip.id}>
      <p className="eyebrow">{trip.destination}</p>
      <h2 className="serif">{trip.title}</h2>
      <TripDates trip={trip} />
      {trip.description && <p className="trip-description">{trip.description}</p>}
      <Link className="trip-action" to={`/stories/${trip.id}`}>Read story <span className="sr-only">{trip.title}</span></Link>
    </article>)}</div>}
  </PublicLayout>
}

export function PublicStory() {
  const { tripId } = useParams()
  const [trip, setTrip] = useState<PublicTrip | null>(null)
  const [memories, setMemories] = useState<Memory[]>([])
  const [map, setMap] = useState<MapData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [memoriesError, setMemoriesError] = useState('')
  const [mapError, setMapError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      setTrip(null)
      setMemories([])
      setMap(null)
      setError('')
      setMemoriesError('')
      setMapError('')
      setLoading(true)
      if (!supabase || !tripId) {
        if (active) { setError(configError || 'This story is unavailable.'); setLoading(false) }
        return
      }
      try {
        const tripResult = await supabase.from('trips').select(tripFields).eq('id', tripId).eq('is_public', true).maybeSingle()
        if (tripResult.error) throw new Error(tripResult.error.message)
        if (!tripResult.data) throw new Error('This story was not found or is no longer public.')
        const [memoriesResult, mapResult] = await Promise.all([
          supabase.from('memories').select('*').eq('trip_id', tripId).order('created_at', { ascending: false }),
          supabase.from('trip_maps').select('data').eq('trip_id', tripId).maybeSingle(),
        ])
        if (!active) return
        setTrip(tripResult.data)
        if (memoriesResult.error) setMemoriesError(memoriesResult.error.message)
        else setMemories(memoriesResult.data)
        if (mapResult.error) setMapError(mapResult.error.message)
        else if (mapResult.data) {
          try { setMap(validateMapData(mapResult.data.data)) }
          catch (caught) { setMapError(message(caught)) }
        }
      } catch (caught) {
        if (active) setError(message(caught))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [tripId])

  return <PublicLayout>
    {loading ? <p role="status">Loading story…</p> : error ? <p className="form-message form-error" role="alert">{error}</p> : trip && <>
      <p className="eyebrow">{trip.destination} · Public story</p>
      <h1 className="serif">{trip.title}<span className="logo-dot">.</span></h1>
      <TripDates trip={trip} />
      {trip.description && <p className="auth-description trip-intro">{trip.description}</p>}
      <section className="journeys" aria-labelledby="public-map-title">
        <h2 className="serif" id="public-map-title">Places visited<span className="logo-dot">.</span></h2>
        {mapError ? <p className="form-message form-error" role="alert">Could not load map: {mapError}</p> : map && (map.stops.length > 0 || map.segments.length > 0) ? <>
          <p className="auth-description">Lines between manually added stops are straight connections, not road routes.</p>
          <TravelMap data={map} selected={null} focus={null} />
          {map.stops.length > 0 && <ul className="map-stops">{map.stops.map(stop => <li key={stop.id}>{stop.name}</li>)}</ul>}
        </> : <p className="auth-description">No places have been added.</p>}
      </section>
      <section className="journeys" aria-labelledby="public-memories-title">
        <h2 className="serif" id="public-memories-title">Memories<span className="logo-dot">.</span></h2>
        {memoriesError ? <p className="form-message form-error" role="alert">Could not load memories: {memoriesError}</p> : memories.length ? <div className="memory-grid">
          {memories.map(memory => <article className="memory-card" key={memory.id}>
            <MemoryPhoto path={memory.image_path} caption={memory.caption} />
            <div className="memory-content">
              <p className="memory-caption">{memory.caption || 'An untold moment.'}</p>
              {(memory.location || memory.taken_on) && <p className="trip-dates">{[memory.location, memory.taken_on].filter(Boolean).join(' · ')}</p>}
            </div>
          </article>)}
        </div> : <p className="auth-description">No memories have been added.</p>}
      </section>
    </>}
  </PublicLayout>
}
