// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MapStop } from '../src/mapData'

describe('travel map layers', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  it('draws the fallback underneath tiles and reports failed tile loads', async () => {
    Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true })
    Object.defineProperty(SVGSVGElement.prototype, 'createSVGRect', { configurable: true, value: () => ({}) })
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
    const { default: TravelMap } = await import('../src/TravelMap')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)

    await act(async () => {
      root.render(createElement(TravelMap, { data: { segments: [], stops: [] }, onChoose: () => {}, selected: null, focus: null }))
    })

    const fallback = container.querySelector<HTMLElement>('.leaflet-mapFallback-pane')
    expect(fallback).not.toBeNull()
    expect(container.querySelector('.leaflet-tile-pane')).not.toBeNull()
    expect(Number(fallback!.style.zIndex)).toBeLessThan(200)

    const tiles = [...container.querySelectorAll<HTMLImageElement>('.leaflet-tile')]
    expect(tiles.length).toBeGreaterThan(0)
    await act(async () => {
      tiles.forEach((tile, index) => tile.dispatchEvent(new Event(index === 0 ? 'error' : 'load')))
    })
    expect(container.textContent).toContain('Some map tiles could not load')
    await act(async () => root.unmount())
  })

  it('zooms closely to nearby stops and can return to them', async () => {
    Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true })
    Object.defineProperty(SVGSVGElement.prototype, 'createSVGRect', { configurable: true, value: () => ({}) })
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
    const { default: L } = await import('leaflet')
    const fitBounds = vi.spyOn(L.Map.prototype, 'fitBounds')
    const { default: TravelMap } = await import('../src/TravelMap')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const stops: MapStop[] = [
      { id: 'a', name: 'First', lat: 9.9, lng: 76.2, source: 'manual' },
      { id: 'b', name: 'Second', lat: 9.91, lng: 76.21, source: 'manual' },
    ]
    await act(async () => root.render(createElement(TravelMap, { data: { segments: [], stops }, onChoose: () => {}, selected: null, focus: null })))
    const map = fitBounds.mock.contexts[0] as InstanceType<typeof L.Map>
    expect(map.getZoom()).toBeGreaterThan(8)

    fitBounds.mockClear()
    await act(async () => [...container.querySelectorAll('button')].find(button => button.textContent === 'Zoom to my places')!.click())
    expect(fitBounds).toHaveBeenCalledOnce()
    await act(async () => root.unmount())
  })

  it('connects manual stops in order, splitting at the date line and excluding GPX waypoints', async () => {
    Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true })
    Object.defineProperty(SVGSVGElement.prototype, 'createSVGRect', { configurable: true, value: () => ({}) })
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
    const { default: L } = await import('leaflet')
    const polyline = vi.spyOn(L, 'polyline')
    const { default: TravelMap } = await import('../src/TravelMap')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const first = { id: 'a', name: 'First', lat: 10, lng: 179, source: 'manual' as const }
    const imported = { id: 'b', name: 'Waypoint', lat: 0, lng: 0, source: 'gpx' as const }
    const second = { id: 'c', name: 'Second', lat: 12, lng: -179, source: 'manual' as const }
    const render = (stops: MapStop[]) => root.render(createElement(TravelMap, {
      data: { segments: [], stops }, onChoose: () => {}, selected: null, focus: null,
    }))

    await act(async () => render([first]))
    expect(container.querySelectorAll('.manual-stop-line')).toHaveLength(0)
    await act(async () => render([first, imported, second]))
    expect(container.querySelectorAll('.manual-stop-line')).toHaveLength(2)
    expect(polyline.mock.calls.map(call => call[0])).toEqual([
      [[10, 179], [11, 180]],
      [[11, -180], [12, -179]],
    ])
    await act(async () => render([second]))
    expect(container.querySelectorAll('.manual-stop-line')).toHaveLength(0)
    await act(async () => root.unmount())
  })

  it('renders a read-only map without a stop-selection action', async () => {
    Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true })
    Object.defineProperty(SVGSVGElement.prototype, 'createSVGRect', { configurable: true, value: () => ({}) })
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
    const { default: L } = await import('leaflet')
    const fitBounds = vi.spyOn(L.Map.prototype, 'fitBounds')
    const { default: TravelMap } = await import('../src/TravelMap')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const stops: MapStop[] = [{ id: 'a', name: 'Kochi', lat: 10, lng: 76, source: 'manual' }]
    await act(async () => root.render(createElement(TravelMap, { data: { segments: [], stops }, selected: null, focus: null })))
    expect(container.querySelector('[aria-label="Travel map showing visited places."]')).not.toBeNull()
    const map = fitBounds.mock.contexts[0] as InstanceType<typeof L.Map>
    expect(() => map.fire('click', { latlng: L.latLng(10, 76) })).not.toThrow()
    expect(container.textContent).toContain('Zoom to visited places')
    await act(async () => root.unmount())
  })

  it('draws the road route instead of dashed stop connections', async () => {
    Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true })
    Object.defineProperty(SVGSVGElement.prototype, 'createSVGRect', { configurable: true, value: () => ({}) })
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
    const { default: TravelMap } = await import('../src/TravelMap')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const stops: MapStop[] = [
      { id: 'a', name: 'First', lat: 10, lng: 76, source: 'manual' },
      { id: 'b', name: 'Second', lat: 10.1, lng: 77, source: 'manual' },
    ]
    await act(async () => root.render(createElement(TravelMap, {
      data: { segments: [], stops }, selected: null, focus: null, route: [[10, 76], [10.05, 76.5], [10.1, 77]],
    })))
    expect(container.querySelector('.road-route-line')).not.toBeNull()
    expect(container.querySelector('.manual-stop-line')).toBeNull()
    await act(async () => root.unmount())
  })
})
