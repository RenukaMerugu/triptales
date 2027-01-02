import { afterEach, describe, expect, it, vi } from 'vitest'
import { parsePlaceResults, searchMapTiler } from '../src/placeSearch'

afterEach(() => vi.unstubAllGlobals())

describe('parsePlaceResults', () => {
  it('converts Photon longitude and latitude into a named map selection', () => {
    expect(parsePlaceResults({ features: [{
      geometry: { coordinates: [76.2673, 9.9312] },
      properties: { name: 'Kochi', city: 'Kochi', state: 'Kerala', country: 'India' },
    }] })).toEqual([{ name: 'Kochi', label: 'Kochi, Kerala, India', coordinate: [9.9312, 76.2673] }])
  })

  describe('MapTiler place search', () => {
    it('encodes the query and returns named coordinates', async () => {
      const fetchMock = vi.fn(async (_url: URL) => new Response(JSON.stringify({ features: [{
        text: 'Kochi', place_name: 'Kochi, Kerala, India',
        geometry: { type: 'Point', coordinates: [76.2673, 9.9312] },
      }] })))
      vi.stubGlobal('fetch', fetchMock)
      await expect(searchMapTiler('Kochi, Kerala', 'test-key')).resolves.toEqual([
        { name: 'Kochi', label: 'Kochi, Kerala, India', coordinate: [9.9312, 76.2673] },
      ])
      const url = new URL(String(fetchMock.mock.calls[0][0]))
      expect(url.pathname).toBe('/geocoding/Kochi%2C%20Kerala.json')
      expect(url.searchParams.get('key')).toBe('test-key')
      expect(url.searchParams.get('limit')).toBe('5')
    })

    it('reports provider errors and rejects invalid coordinates', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 403 })))
      await expect(searchMapTiler('Kochi', 'test-key')).rejects.toThrow('HTTP 403')
      vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ features: [
        { text: 'Kochi', geometry: { coordinates: [200, 10] } },
      ] }))))
      await expect(searchMapTiler('Kochi', 'test-key')).rejects.toThrow(/coordinates/)
    })
  })

  it('handles no matches and rejects malformed or unsafe coordinates', () => {
    expect(parsePlaceResults({ features: [] })).toEqual([])
    expect(() => parsePlaceResults({})).toThrow(/invalid response/)
    expect(() => parsePlaceResults({ features: [{ geometry: { coordinates: [200, 10] }, properties: { name: 'Test' } }] })).toThrow(/coordinates/)
    expect(() => parsePlaceResults({ features: [{ geometry: { coordinates: [76, 10] }, properties: {} }] })).toThrow(/unnamed/)
  })
})
