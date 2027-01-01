import { validCoordinates } from './mapData'
import type { Coordinate } from './mapData'

const noRoute = 'No road route was found between these stops. Straight lines are shown instead.'

export async function fetchRoute(endpoint: string, stops: Coordinate[], signal?: AbortSignal): Promise<Coordinate[]> {
  const path = stops.map(([lat, lng]) => `${lng},${lat}`).join(';')
  const response = await fetch(`${endpoint.replace(/\/$/, '')}/${path}?overview=full&geometries=geojson`, { signal })
  const body = await response.json().catch(() => null)
  if (body?.code === 'NoRoute' || body?.code === 'NoSegment') throw new Error(noRoute)
  if (!response.ok) throw new Error(`The road route service is unavailable (HTTP ${response.status}). Straight lines are shown instead.`)
  const points: unknown = body?.routes?.[0]?.geometry?.coordinates
  if (!Array.isArray(points) || points.length < 2) throw new Error(noRoute)
  return points.map(point => {
    const [lng, lat] = Array.isArray(point) ? point : []
    if (typeof lat !== 'number' || typeof lng !== 'number' || !validCoordinates(lat, lng)) throw new Error(noRoute)
    return [lat, lng]
  })
}
