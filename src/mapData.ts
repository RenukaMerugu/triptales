export type Coordinate = [number, number]
export type MapStop = {
  id: string
  name: string
  lat: number
  lng: number
  source: 'gpx' | 'manual'
}
export type MapData = {
  segments: Coordinate[][]
  stops: MapStop[]
}

export const MAX_GPX_BYTES = 5 * 1024 * 1024
export const MAX_POINTS = 20000
export const MAX_STOPS = 200
const MAX_SEGMENTS = 1000
const MAX_SAVED_BYTES = 1000000
const namespaces = new Set(['', 'http://www.topografix.com/GPX/1/0', 'http://www.topografix.com/GPX/1/1'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function validCoordinates(lat: unknown, lng: unknown): lat is number {
  return typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90 &&
    typeof lng === 'number' && Number.isFinite(lng) && lng >= -180 && lng <= 180
}

function children(parent: Element, name: string, namespace: string) {
  const result: Element[] = []
  for (let element = parent.firstElementChild; element; element = element.nextElementSibling) {
    if (element.localName === name && (element.namespaceURI ?? '') === namespace) result.push(element)
  }
  return result
}

function readPoint(element: Element): Coordinate {
  const rawLat = element.getAttribute('lat')
  const rawLng = element.getAttribute('lon')
  if (!rawLat?.trim() || !rawLng?.trim()) throw new Error('A GPX point is missing its latitude or longitude.')
  const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/
  if (!decimal.test(rawLat.trim()) || !decimal.test(rawLng.trim())) throw new Error('A GPX point has invalid coordinates.')
  const lat = Number(rawLat)
  const lng = Number(rawLng)
  if (!validCoordinates(lat, lng)) throw new Error('A GPX point has invalid coordinates.')
  return [lat, lng]
}

export function parseGpx(text: string): MapData {
  if (new TextEncoder().encode(text).length > MAX_GPX_BYTES) throw new Error('The GPX file must be 5 MB or smaller.')
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error('GPX files containing document type declarations are not supported.')
  const document = new DOMParser().parseFromString(text, 'application/xml')
  const root = document.documentElement
  if (!root || root.localName !== 'gpx' || !namespaces.has(root.namespaceURI ?? '')) {
    throw new Error('Choose a valid GPX 1.0 or 1.1 file.')
  }
  const namespace = root.namespaceURI ?? ''
  const segments: Coordinate[][] = []
  let pointCount = 0
  for (const track of children(root, 'trk', namespace)) {
    for (const segment of children(track, 'trkseg', namespace)) {
      const points = children(segment, 'trkpt', namespace).map(readPoint)
      pointCount += points.length
      if (pointCount > MAX_POINTS) throw new Error(`The GPX track can contain at most ${MAX_POINTS} points.`)
      if (points.length) {
        segments.push(points)
        if (segments.length > MAX_SEGMENTS) throw new Error(`The GPX track can contain at most ${MAX_SEGMENTS} segments.`)
      }
    }
  }
  if (!segments.some(segment => segment.length >= 2)) {
    throw new Error('The GPX file needs a recorded track with at least two connected points. Planned routes are not supported.')
  }
  const waypoints = children(root, 'wpt', namespace)
  if (waypoints.length > MAX_STOPS) throw new Error(`The GPX file can contain at most ${MAX_STOPS} waypoints.`)
  const stops: MapStop[] = waypoints.map((waypoint, index) => {
    const [lat, lng] = readPoint(waypoint)
    const name = children(waypoint, 'name', namespace)[0]?.textContent?.trim() || `Waypoint ${index + 1}`
    if (name.length > 120) throw new Error('Waypoint names must be 120 characters or fewer.')
    return { id: `gpx-${index}`, name, lat, lng, source: 'gpx' }
  })
  return validateMapData({ segments, stops })
}

export function validateMapData(value: unknown): MapData {
  if (!isRecord(value) || !Array.isArray(value.segments) || !Array.isArray(value.stops)) {
    throw new Error('Saved map data is invalid. It has not been changed.')
  }
  if (value.segments.length > MAX_SEGMENTS) throw new Error('Saved map contains too many track segments.')
  let count = 0
  const segments: Coordinate[][] = value.segments.map((segment: unknown) => {
    if (!Array.isArray(segment)) throw new Error('Saved map track is invalid. It has not been changed.')
    count += segment.length
    if (count > MAX_POINTS) throw new Error('Saved map contains too many track points.')
    return segment.map((point: unknown) => {
      if (!Array.isArray(point) || point.length !== 2 || !validCoordinates(point[0], point[1])) {
        throw new Error('Saved map track contains invalid coordinates.')
      }
      return [point[0], point[1]]
    })
  })
  if (value.stops.length > MAX_STOPS) throw new Error('Saved map contains too many stops.')
  const ids = new Set<string>()
  const stops: MapStop[] = value.stops.map((stop: unknown) => {
    if (!isRecord(stop) || typeof stop.id !== 'string' || !stop.id || stop.id.length > 100 ||
      typeof stop.name !== 'string' || !stop.name.trim() || stop.name.length > 120 ||
      (stop.source !== 'gpx' && stop.source !== 'manual') ||
      !validCoordinates(stop.lat, stop.lng) || typeof stop.lng !== 'number' || ids.has(stop.id)) {
      throw new Error('Saved map contains an invalid stop.')
    }
    ids.add(stop.id)
    return { id: stop.id, name: stop.name, lat: stop.lat, lng: stop.lng, source: stop.source }
  })
  const result = { segments, stops }
  if (new TextEncoder().encode(JSON.stringify(result)).length > MAX_SAVED_BYTES) {
    throw new Error('The track and stops are too large to save. Try a smaller GPX file.')
  }
  return result
}

export function splitAtDateLine(segment: Coordinate[]): Coordinate[][] {
  if (!segment.length) return []
  const result: Coordinate[][] = [[segment[0]]]
  for (let index = 1; index < segment.length; index += 1) {
    const previous = segment[index - 1]
    const current = segment[index]
    if (Math.abs(current[1] - previous[1]) > 180) {
      const edge = previous[1] > 0 ? 180 : -180
      const adjusted = current[1] + (previous[1] > 0 ? 360 : -360)
      const delta = adjusted - previous[1]
      const fraction = delta === 0 ? 0 : (edge - previous[1]) / delta
      const latitude = previous[0] + fraction * (current[0] - previous[0])
      result[result.length - 1].push([latitude, edge])
      result.push([[latitude, -edge]])
    }
    result[result.length - 1].push(current)
  }
  return result
}
