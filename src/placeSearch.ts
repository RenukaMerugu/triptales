import { validCoordinates } from './mapData'
import type { Coordinate } from './mapData'

export type PlaceResult = { name: string; label: string; coordinate: Coordinate }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parsePlaceResults(value: unknown): PlaceResult[] {
  if (!isRecord(value) || !Array.isArray(value.features)) throw new Error('The place search returned an invalid response.')
  return value.features.map((feature: unknown) => {
    if (!isRecord(feature) || !isRecord(feature.geometry) || !isRecord(feature.properties) ||
      !Array.isArray(feature.geometry.coordinates)) throw new Error('The place search returned an invalid result.')
    const [lng, lat] = feature.geometry.coordinates
    if (typeof lat !== 'number' || typeof lng !== 'number' || !validCoordinates(lat, lng)) {
      throw new Error('The place search returned invalid coordinates.')
    }
    const parts = [feature.properties.name, feature.properties.city, feature.properties.state, feature.properties.country]
      .filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
      .map(part => part.trim())
    const unique = [...new Set(parts)]
    if (!unique.length) throw new Error('The place search returned an unnamed result.')
    return { name: unique[0].slice(0, 120), label: unique.join(', '), coordinate: [lat, lng] }
  })
}
