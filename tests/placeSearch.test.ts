import { describe, expect, it } from 'vitest'
import { parsePlaceResults } from '../src/placeSearch'

describe('parsePlaceResults', () => {
  it('converts Photon longitude and latitude into a named map selection', () => {
    expect(parsePlaceResults({ features: [{
      geometry: { coordinates: [76.2673, 9.9312] },
      properties: { name: 'Kochi', city: 'Kochi', state: 'Kerala', country: 'India' },
    }] })).toEqual([{ name: 'Kochi', label: 'Kochi, Kerala, India', coordinate: [9.9312, 76.2673] }])
  })

  it('handles no matches and rejects malformed or unsafe coordinates', () => {
    expect(parsePlaceResults({ features: [] })).toEqual([])
    expect(() => parsePlaceResults({})).toThrow(/invalid response/)
    expect(() => parsePlaceResults({ features: [{ geometry: { coordinates: [200, 10] }, properties: { name: 'Test' } }] })).toThrow(/coordinates/)
    expect(() => parsePlaceResults({ features: [{ geometry: { coordinates: [76, 10] }, properties: {} }] })).toThrow(/unnamed/)
  })
})
