import { useEffect, useState } from 'react'
import type { Coordinate, MapData } from './mapData'
import { fetchRoute } from './routing'

export const routingEndpoint = (import.meta.env.VITE_ROUTING_URL || (import.meta.env.DEV ? 'https://router.project-osrm.org/route/v1/driving/' : '')).trim()

export function useSuggestedRoute(data: MapData | null) {
  const [route, setRoute] = useState<Coordinate[] | null>(null)
  const [routeError, setRouteError] = useState('')
  const routeStops = data?.stops.filter(stop => stop.source === 'manual').map(stop => `${stop.lat},${stop.lng}`).join(';') ?? ''

  useEffect(() => {
    setRoute(null)
    setRouteError('')
    const stops: Coordinate[] = routeStops ? routeStops.split(';').map(point => {
      const [lat, lng] = point.split(',').map(Number)
      return [lat, lng]
    }) : []
    if (stops.length < 2) return
    if (!routingEndpoint) {
      setRouteError('Road routing is not configured. Straight lines are shown instead.')
      return
    }
    const controller = new AbortController()
    fetchRoute(routingEndpoint, stops, controller.signal)
      .then(points => { if (!controller.signal.aborted) setRoute(points) })
      .catch(caught => {
        if (!controller.signal.aborted) {
          const detail = caught instanceof Error ? caught.message : 'Unexpected error.'
          setRouteError(detail.includes('Straight lines are shown instead.') ? detail : `Could not load the road route: ${detail} Straight lines are shown instead.`)
        }
      })
    return () => controller.abort()
  }, [routeStops])

  return { route, routeError }
}
