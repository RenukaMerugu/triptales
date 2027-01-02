import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { feature } from 'topojson-client'
import world from 'world-atlas/countries-110m.json'
import type { Coordinate, MapData } from './mapData'
import { splitAtDateLine } from './mapData'
import 'leaflet/dist/leaflet.css'

type Props = {
  data: MapData
  onChoose?: (coordinate: Coordinate) => void
  selected: Coordinate | null
  focus: Coordinate | null
  route?: Coordinate[] | null
}

export default function TravelMap({ data, onChoose, selected, focus, route = null }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerRef = useRef<L.LayerGroup | null>(null)
  const selectionRef = useRef<L.CircleMarker | null>(null)
  const chooseRef = useRef(onChoose)
  const boundsRef = useRef<L.LatLngBounds | null>(null)
  const [hasPlaces, setHasPlaces] = useState(false)
  const [tileError, setTileError] = useState(false)
  chooseRef.current = onChoose

  function zoomToPlaces() {
    if (boundsRef.current) mapRef.current?.fitBounds(boundsRef.current, { padding: [40, 40], maxZoom: 14 })
  }

  useEffect(() => {
    if (!container.current) return
    const map = L.map(container.current, {
      minZoom: 1,
      maxZoom: 19,
      maxBounds: [[-85.05112878, -180], [85.05112878, 180]],
      maxBoundsViscosity: 1,
    }).setView([15, 0], 1)
    map.attributionControl.setPrefix('Leaflet')
    map.attributionControl.addAttribution('Map data: Natural Earth · <a href="/map-licenses.txt">Map licenses</a>')
    map.createPane('mapFallback').style.zIndex = '190'
    L.geoJSON(feature(world, world.objects.countries), {
      pane: 'mapFallback',
      interactive: false,
      style: { color: '#b5c5b2', weight: 1, fillColor: '#e5ece0', fillOpacity: 1 },
    }).addTo(map)
    const tiles = L.tileLayer(import.meta.env.VITE_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      noWrap: true,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    })
    let failedTiles = 0
    tiles.on('loading', () => { failedTiles = 0 })
    tiles.on('tileerror', () => { failedTiles += 1 })
    tiles.on('load', () => setTileError(failedTiles > 0))
    tiles.addTo(map)
    const layer = L.layerGroup().addTo(map)
    map.on('click', event => {
      chooseRef.current?.([event.latlng.lat, event.latlng.lng])
    })
    mapRef.current = map
    layerRef.current = layer
    return () => {
      tiles.off()
      map.remove()
      mapRef.current = null
      layerRef.current = null
      selectionRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const layer = layerRef.current
    if (!map || !layer) return
    layer.clearLayers()
    const bounds = L.latLngBounds([])
    const manualStops: Coordinate[] = data.stops
      .filter(stop => stop.source === 'manual')
      .map(stop => [stop.lat, stop.lng])
    if (route) {
      for (const part of splitAtDateLine(route)) {
        L.polyline(part, { color: '#1f4fd8', weight: 4, className: 'road-route-line' }).addTo(layer)
        for (const point of part) bounds.extend(point)
      }
    } else if (manualStops.length >= 2) {
      for (const part of splitAtDateLine(manualStops)) {
        L.polyline(part, { color: '#2f5748', weight: 3, dashArray: '8 7', className: 'manual-stop-line' }).addTo(layer)
      }
    }
    for (const segment of data.segments) {
      for (const part of splitAtDateLine(segment)) {
        if (part.length === 1) {
          L.circleMarker(part[0], { radius: 3, color: '#c9784c', weight: 2 }).addTo(layer)
        } else {
          L.polyline(part, { color: '#c9784c', weight: 3 }).addTo(layer)
        }
        for (const point of part) bounds.extend(point)
      }
    }
    for (const stop of data.stops) {
      const label = document.createElement('span')
      label.textContent = stop.name
      L.circleMarker([stop.lat, stop.lng], { radius: 6, color: '#fffefa', weight: 2, fillColor: '#2f5748', fillOpacity: 1 })
        .bindTooltip(label)
        .addTo(layer)
      bounds.extend([stop.lat, stop.lng])
    }
    boundsRef.current = bounds.isValid() ? bounds : null
    setHasPlaces(bounds.isValid())
    if (bounds.isValid()) zoomToPlaces()
    else map.setView([15, 0], 1)
  }, [data, route])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    selectionRef.current?.remove()
    selectionRef.current = selected
      ? L.circleMarker(selected, { radius: 8, color: '#b04e29', weight: 3, fillColor: '#fffefa', fillOpacity: 0.9 }).addTo(map)
      : null
  }, [selected])

  useEffect(() => {
    if (focus && mapRef.current) mapRef.current.setView(focus, 13)
  }, [focus])

  return <>
    {tileError && <p className="form-message form-error" role="alert">Some map tiles could not load. Check your internet connection; the basic outline is still available.</p>}
    <div ref={container} className="offline-map" role="application" aria-label={onChoose ? 'Travel map. Click to choose a stop, or use the coordinate fields below.' : 'Travel map showing visited places.'} />
    {hasPlaces && <button className="trip-action" type="button" onClick={zoomToPlaces}>{onChoose ? 'Zoom to my places' : 'Zoom to visited places'}</button>}
  </>
}
