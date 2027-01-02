import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { MAX_GPX_BYTES, MAX_STOPS, parseGpx, validateMapData, validCoordinates } from './mapData'
import type { Coordinate, MapData } from './mapData'
import TravelMap from './TravelMap'
import { parsePlaceResults, searchMapTiler } from './placeSearch'
import type { PlaceResult } from './placeSearch'
import { supabase } from './supabase'
import { fetchRoute } from './routing'

const emptyMap: MapData = { segments: [], stops: [] }
const searchEndpoint = import.meta.env.VITE_PLACE_SEARCH_URL || (import.meta.env.DEV ? 'https://photon.komoot.io/api/' : '')
const mapTilerKey = (import.meta.env.VITE_MAPTILER_API_KEY || '').trim()
const routingEndpoint = import.meta.env.VITE_ROUTING_URL || (import.meta.env.DEV ? 'https://router.project-osrm.org/route/v1/driving/' : '')

function message(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

export default function TripMap({ tripId }: { tripId: string }) {
  const [data, setData] = useState<MapData>(emptyMap)
  const [version, setVersion] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const [stopName, setStopName] = useState('')
  const [selected, setSelected] = useState<Coordinate | null>(null)
  const [focus, setFocus] = useState<Coordinate | null>(null)
  const [query, setQuery] = useState('')
  const [places, setPlaces] = useState<PlaceResult[]>([])
  const [searched, setSearched] = useState(false)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [panel, setPanel] = useState<'stop' | 'gpx' | null>(null)
  const [showPlaces, setShowPlaces] = useState(false)
  const [route, setRoute] = useState<Coordinate[] | null>(null)
  const [routeError, setRouteError] = useState('')
  const manualStops = data.stops.filter(stop => stop.source === 'manual')
  const routeStops = JSON.stringify(manualStops.map(stop => [stop.lat, stop.lng]))

  useEffect(() => {
    setRoute(null)
    setRouteError('')
    const stops = JSON.parse(routeStops) as Coordinate[]
    if (!routingEndpoint || stops.length < 2) return
    const controller = new AbortController()
    fetchRoute(routingEndpoint, stops, controller.signal)
      .then(points => { if (!controller.signal.aborted) setRoute(points) })
      .catch(caught => { if (!controller.signal.aborted) setRouteError(message(caught)) })
    return () => controller.abort()
  }, [routeStops])

  useEffect(() => {
    let active = true
    async function load() {
      if (!supabase) {
        if (active) {
          setLoadError('Supabase is unavailable.')
          setLoading(false)
        }
        return
      }
      setLoading(true)
      setLoadError('')
      setError('')
      setNotice('')
      try {
        const { data: row, error: queryError } = await supabase.from('trip_maps').select('*').eq('trip_id', tripId).maybeSingle()
        if (queryError) throw new Error(queryError.message)
        const loaded = row ? validateMapData(row.data) : emptyMap
        if (active) {
          setData(loaded)
          setVersion(row?.version ?? null)
        }
      } catch (caught) {
        if (active) setLoadError(message(caught))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [tripId, reload])

  async function save(next: MapData, success: string) {
    if (!supabase) {
      setError('Supabase is unavailable.')
      return false
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const valid = validateMapData(next)
      if (version === null) {
        const { data: row, error: insertError } = await supabase.from('trip_maps')
          .insert({ trip_id: tripId, data: valid }).select().single()
        if (insertError?.code === '23505') throw new Error('This map changed in another session. Reload the map before trying again.')
        if (insertError) throw new Error(insertError.message)
        setData(validateMapData(row.data))
        setVersion(row.version)
      } else {
        const { data: row, error: updateError } = await supabase.from('trip_maps')
          .update({ data: valid, version: version + 1 }).eq('trip_id', tripId).eq('version', version).select().maybeSingle()
        if (updateError) throw new Error(updateError.message)
        if (!row) throw new Error('This map changed in another session or is no longer available. Reload the map before trying again.')
        setData(validateMapData(row.data))
        setVersion(row.version)
      }
      setNotice(success)
      return true
    } catch (caught) {
      setError(message(caught))
      return false
    } finally {
      setBusy(false)
    }
  }

  async function importTrack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const entry = new FormData(form).get('gpx')
    setError('')
    setNotice('')
    if (!(entry instanceof File) || !entry.name || entry.size === 0 || entry.size > MAX_GPX_BYTES || !entry.name.toLowerCase().endsWith('.gpx')) {
      setError('Choose a GPX file up to 5 MB.')
      return
    }
    if ((data.segments.length || data.stops.some(stop => stop.source === 'gpx')) &&
      !window.confirm('Replace the saved GPX track and imported waypoints? Your manually added stops will stay.')) return
    setBusy(true)
    try {
      const imported = parseGpx(await entry.text())
      const next = { segments: imported.segments, stops: [...data.stops.filter(stop => stop.source === 'manual'), ...imported.stops] }
      if (await save(next, 'Your GPX track was saved.')) setPanel(null)
    } catch (caught) {
      setError(message(caught))
    } finally {
      setBusy(false)
    }
  }

  async function addStop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = String(new FormData(event.currentTarget).get('name') ?? '').trim()
    const lat = Number(latitude)
    const lng = Number(longitude)
    if (!name || !latitude.trim() || !longitude.trim() || !validCoordinates(lat, lng)) {
      setError('Enter a stop name and valid latitude and longitude.')
      return
    }
    if (data.stops.length >= MAX_STOPS) {
      setError(`A trip can have at most ${MAX_STOPS} stops.`)
      return
    }
    const stop = { id: crypto.randomUUID(), name, lat, lng, source: 'manual' as const }
    if (await save({ ...data, stops: [...data.stops, stop] }, 'Your stop was added.')) showPanel(null)
  }

  function showPanel(next: 'stop' | 'gpx' | null) {
    if (next !== 'stop') {
      setLatitude('')
      setLongitude('')
      setStopName('')
      setSelected(null)
    }
    setPanel(next)
  }

  async function removeStop(id: string) {
    if (!window.confirm('Remove this stop from the map?')) return
    await save({ ...data, stops: data.stops.filter(stop => stop.id !== id) }, 'Your stop was removed.')
  }

  async function removeTrack() {
    if (!window.confirm('Remove the GPX track and its imported waypoints? Your manually added stops will stay.')) return
    await save({ segments: [], stops: data.stops.filter(stop => stop.source === 'manual') }, 'Your GPX track was removed.')
  }

  function choosePoint([lat, lng]: Coordinate) {
    if (busy) return
    if (!validCoordinates(lat, lng)) {
      setError('Choose a location within the world map.')
      return
    }
    setError('')
    setLatitude(lat.toFixed(6))
    setLongitude(lng.toFixed(6))
    setSelected([lat, lng])
    setPanel('stop')
  }

  async function searchPlaces(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = query.trim()
    setSearchError('')
    setPlaces([])
    setSearched(false)
    if (!text) {
      setSearchError('Enter a place to search.')
      return
    }
    if (!mapTilerKey && !searchEndpoint) {
      setSearchError('Place search is not configured. You can still select a location on the map.')
      return
    }
    setSearching(true)
    try {
      if (mapTilerKey) {
        setPlaces(await searchMapTiler(text, mapTilerKey))
      } else {
        const url = new URL(searchEndpoint)
        url.searchParams.set('q', text)
        url.searchParams.set('limit', '5')
        const response = await fetch(url)
        if (!response.ok) throw new Error(`Place search is unavailable (HTTP ${response.status}). Please try again later.`)
        setPlaces(parsePlaceResults(await response.json()))
      }
      setSearched(true)
    } catch (caught) {
      setSearchError(caught instanceof TypeError ? 'Could not reach place search. Check your connection or try again later.' : message(caught))
    } finally {
      setSearching(false)
    }
  }

  function choosePlace(place: PlaceResult) {
    choosePoint(place.coordinate)
    setFocus(place.coordinate)
    setStopName(place.name)
    setPlaces([])
    setSearched(false)
  }

  return (
    <section className="journeys map-section" aria-labelledby="map-title">
      <div className="journeys-heading">
        <div><p className="eyebrow">Follow the journey</p><h2 className="serif" id="map-title">Your travel map<span className="logo-dot">.</span></h2></div>
      </div>
      <p className="auth-description">Search for a place or click the map to add a stop. Map tiles are provided by OpenStreetMap; place searches are sent to the configured search provider. To draw the road route, your stop coordinates (not their names) are sent to the routing provider. These providers receive your IP address and the area viewed, search text or coordinates.</p>
      {loading ? <p className="auth-description" role="status">Loading your map…</p> : loadError ? (
        <div>
          <p className="form-message form-error" role="alert">Could not load map: {loadError}</p>
          <button className="trip-action" type="button" onClick={() => setReload(value => value + 1)}>Reload map</button>
        </div>
      ) : (
        <>
          {error && <p className="form-message form-error" role="alert">{error} <button className="trip-action" type="button" onClick={() => setReload(value => value + 1)} disabled={busy}>Reload map</button></p>}
          {notice && <p className="form-message form-success" role="status">{notice}</p>}
          <form className="map-search auth-form" onSubmit={searchPlaces}>
            <label>Find a place <input value={query} onChange={event => { setQuery(event.target.value); setPlaces([]); setSearched(false); setSearchError('') }} placeholder="e.g. Kochi, Kerala" maxLength={200} disabled={searching} required /></label>
            <button className="button dashboard-create" type="submit" disabled={searching || busy}>{searching ? 'Searching…' : 'Search'}</button>
          </form>
          {mapTilerKey && <p className="field-hint">Place search: © <a href="https://www.maptiler.com/copyright/">MapTiler</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a></p>}
          {searchError && <p className="form-message form-error" role="alert">{searchError}</p>}
          {searched && places.length === 0 && <p className="field-hint" role="status">No places found. Try a different search.</p>}
          {places.length > 0 && <ul className="place-results" aria-label="Place search results">{places.map((place, index) => <li key={`${place.label}-${index}`}><button type="button" onClick={() => choosePlace(place)} disabled={busy}>{place.label}</button></li>)}</ul>}
          <TravelMap data={data} onChoose={choosePoint} selected={selected} focus={focus} route={route} />
          <p className="field-hint">{route ? 'The blue line is a suggested driving route (by OSRM) through your manually added stops. It may differ from the way you travelled.' : 'Dashed lines connect manually added stops in the order added. They do not show your actual route.'} Imported GPX tracks are shown separately.</p>
          {routingEndpoint && !route && !routeError && manualStops.length >= 2 && <p className="field-hint" role="status">Finding the road route…</p>}
          {routeError && <p className="form-message form-error" role="alert">{routeError}</p>}
          <div className="map-actions">
            <button className="button dashboard-create" type="button" aria-expanded={panel === 'stop'} onClick={() => showPanel(panel === 'stop' ? null : 'stop')} disabled={busy}>{panel === 'stop' ? 'Close stop form' : 'Add a stop'}</button>
            <button className="button dashboard-create" type="button" aria-expanded={panel === 'gpx'} onClick={() => showPanel(panel === 'gpx' ? null : 'gpx')} disabled={busy}>{panel === 'gpx' ? 'Close GPX form' : 'Import GPX track'}</button>
                        {data.stops.length > 0 && <button className="button dashboard-create" type="button" aria-expanded={showPlaces} onClick={() => setShowPlaces(value => !value)}>{showPlaces ? 'Hide visited places' : `Show visited places (${data.stops.length})`}</button>}
          </div>
          {panel === 'gpx' && (
            <form className="map-form auth-form" onSubmit={importTrack}>
              <button className="box-close" type="button" aria-label="Close GPX box" onClick={() => showPanel(null)} disabled={busy}>×</button>
              <h3 className="serif">Import a journey</h3>
              <p className="field-hint">GPX 1.0 or 1.1 recorded tracks, up to 5 MB and 20,000 points. Import replaces the previous track and imported waypoints.</p>
              <label>GPX file <input name="gpx" type="file" accept=".gpx,application/gpx+xml" required disabled={busy} /></label>
              <button className="button dashboard-create" type="submit" disabled={busy}>{busy ? 'Please wait…' : 'Save GPX track'}</button>
              {data.segments.length > 0 && <button className="trip-action trip-delete" type="button" onClick={() => void removeTrack()} disabled={busy}>Remove GPX track</button>}
            </form>
          )}
          {panel === 'stop' && (
            <form className="map-form auth-form" onSubmit={addStop}>
              <button className="box-close" type="button" aria-label="Close stop box" onClick={() => showPanel(null)} disabled={busy}>×</button>
              <h3 className="serif">Add a stop</h3>
              <p className="field-hint">Search for a place or click the map to fill the coordinates, or enter them yourself.</p>
              <label>Stop name <input autoFocus name="name" value={stopName} onChange={event => setStopName(event.target.value)} maxLength={120} required disabled={busy} /></label>
              <div className="trip-date-fields">
                <label>Latitude <input type="number" step="any" min="-90" max="90" value={latitude} onChange={event => { setLatitude(event.target.value); setSelected(null) }} required disabled={busy} /></label>
                <label>Longitude <input type="number" step="any" min="-180" max="180" value={longitude} onChange={event => { setLongitude(event.target.value); setSelected(null) }} required disabled={busy} /></label>
              </div>
              <button className="button dashboard-create" type="submit" disabled={busy}>{busy ? 'Please wait…' : 'Add stop'}</button>
            </form>
                        )}
          {showPlaces && data.stops.length > 0 && (
            <div className="map-stops">
              <button className="box-close" type="button" aria-label="Close visited places box" onClick={() => setShowPlaces(false)}>×</button>
              <h3 className="serif">Visited places</h3>
              <ul>
                {data.stops.map(stop => <li key={stop.id}><span>{stop.name} <small>({stop.lat.toFixed(4)}, {stop.lng.toFixed(4)}) · {stop.source === 'gpx' ? 'GPX waypoint' : 'Manual'}</small></span><button className="trip-action trip-delete" type="button" onClick={() => void removeStop(stop.id)} disabled={busy}>Remove <span className="sr-only">{stop.name}</span></button></li>)}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  )
}
