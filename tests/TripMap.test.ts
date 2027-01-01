// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import type { Coordinate } from '../src/mapData'

vi.mock('../src/supabase', () => {
  const row = { version: 1, data: { segments: [], stops: [{ id: 'a', name: 'Kochi', lat: 10, lng: 76, source: 'manual' }, { id: 'b', name: 'Munnar', lat: 10.1, lng: 77, source: 'manual' }] } }
  return { supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: row, error: null }) }) }) }) } }
})
vi.mock('../src/TravelMap', () => ({
  default: ({ onChoose, route }: { onChoose: (coordinate: Coordinate) => void; route: Coordinate[] | null }) =>
    createElement('button', { type: 'button', 'data-route': JSON.stringify(route), onClick: () => onChoose([10, 76]) }, 'Map'),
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
    const gpx = () => container.querySelector('input[name="gpx"]')
    const latitude = () => container.querySelector<HTMLInputElement>('input[max="90"]')

    expect(stopName()).toBeNull()
    expect(gpx()).toBeNull()

    await click('Import GPX track')
    expect(gpx()).not.toBeNull()

    await click('Map')
    expect(gpx()).toBeNull()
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
})
