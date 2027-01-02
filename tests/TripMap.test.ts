// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import type { Coordinate, MapData } from '../src/mapData'

const fixtures = vi.hoisted(() => ({
  row: {
    version: 1,
    data: {
      segments: [] as number[][][],
      stops: [{ id: 'a', name: 'Kochi', lat: 10, lng: 76, source: 'manual' }, { id: 'b', name: 'Munnar', lat: 10.1, lng: 77, source: 'manual' }],
    },
  },
  update: vi.fn(),
}))

vi.mock('../src/supabase', () => {
  return { supabase: { from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: fixtures.row, error: null }) }) }),
    update: (next: { data: MapData; version: number }) => {
      fixtures.update(next)
      return { eq: () => ({ eq: () => ({ select: () => ({ maybeSingle: async () => ({ data: next, error: null }) }) }) }) }
    },
  }) } }
})
vi.mock('../src/TravelMap', () => ({
  default: ({ onChoose, route, data }: { onChoose: (coordinate: Coordinate) => void; route: Coordinate[] | null; data: MapData }) =>
    createElement('button', { type: 'button', 'data-route': JSON.stringify(route), 'data-map': JSON.stringify(data), onClick: () => onChoose([10, 76]) }, 'Map'),
}))

describe('trip map forms', () => {
  it('stay hidden until requested, and a map click opens the stop form', async () => {
    Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true })
    const { default: TripMap } = await import('../src/TripMap')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify({ code: 'Ok', routes: [{ geometry: { coordinates: [[76, 10], [77, 10.1]] } }] })))
    vi.stubGlobal('fetch', fetchMock)
    await act(async () => root.render(createElement(TripMap, { tripId: 'trip' })))
    expect(fetchMock.mock.calls[0][0]).toContain('/76,10;77,10.1?')
    expect(container.querySelector('[data-route]')!.getAttribute('data-route')).toBe('[[10,76],[10.1,77]]')

    const click = (label: string) => act(async () => {
      [...container.querySelectorAll('button')].find(button => button.textContent === label)!.click()
    })
    const stopName = () => container.querySelector('input[name="name"]')
    const latitude = () => container.querySelector<HTMLInputElement>('input[max="90"]')

    expect(stopName()).toBeNull()
    expect(container.textContent).not.toContain('Import GPX track')
    expect(container.textContent).not.toContain('Remove previously imported GPX track')

    await click('Map')
    expect(latitude()!.value).toBe('10.000000')

    await click('Close stop form')
    expect(stopName()).toBeNull()

    await click('Add a stop')
    expect(latitude()!.value).toBe('')
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Close stop box"]')!.click())
    expect(stopName()).toBeNull()

    expect(container.querySelector('.map-stops')).toBeNull()
    await click('Show visited places (2)')
    expect(container.querySelector('.map-stops')!.textContent).toContain('Kochi')
    await click('Hide visited places')
    expect(container.querySelector('.map-stops')).toBeNull()
    vi.unstubAllGlobals()
    await act(async () => root.unmount())
    container.remove()
  })

  it('retains existing imported tracks and removes them without deleting manual stops', async () => {
    Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true })
    fixtures.row.data.segments = [[[10, 76], [10.1, 77]]]
    fixtures.row.data.stops.push({ id: 'c', name: 'Waypoint', lat: 10, lng: 76, source: 'gpx' })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ code: 'Ok', routes: [{ geometry: { coordinates: [[76, 10], [77, 10.1]] } }] }))))
    const { default: TripMap } = await import('../src/TripMap')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    await act(async () => root.render(createElement(TripMap, { tripId: 'trip' })))

    expect(container.querySelector('[data-map]')!.getAttribute('data-map')).toContain('Waypoint')
    const remove = [...container.querySelectorAll('button')].find(button => button.textContent === 'Remove previously imported GPX track')
    expect(remove).toBeDefined()
    await act(async () => remove!.click())
    expect(fixtures.update).toHaveBeenCalledWith({
      version: 2,
      data: { segments: [], stops: fixtures.row.data.stops.filter(stop => stop.source === 'manual') },
    })
    expect(container.textContent).not.toContain('Remove previously imported GPX track')

    await act(async () => root.unmount())
    container.remove()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })
})
