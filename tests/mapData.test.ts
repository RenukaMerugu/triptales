// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { MAX_POINTS, parseGpx, splitAtDateLine, validateMapData } from '../src/mapData'

describe('parseGpx', () => {
  it('preserves track segments and extracts only waypoint names and coordinates', () => {
    const data = parseGpx(`
      <gpx xmlns="http://www.topografix.com/GPX/1/1" version="1.1">
        <wpt lat="10" lon="76"><name>Munnar</name><time>2026-01-01T00:00:00Z</time></wpt>
        <trk><trkseg><trkpt lat="10" lon="76"/><trkpt lat="11" lon="77"><ele>100</ele></trkpt></trkseg>
        <trkseg><trkpt lat="12" lon="78"/><trkpt lat="13" lon="79"/></trkseg></trk>
      </gpx>
    `)
    expect(data).toEqual({
      segments: [[[10, 76], [11, 77]], [[12, 78], [13, 79]]],
      stops: [{ id: 'gpx-0', name: 'Munnar', lat: 10, lng: 76, source: 'gpx' }],
    })
  })

  it('accepts GPX 1.0 and names unnamed waypoints', () => {
    const data = parseGpx('<gpx xmlns="http://www.topografix.com/GPX/1/0"><wpt lat="0" lon="0"/><trk><trkseg><trkpt lat="0" lon="0"/><trkpt lat="1" lon="1"/></trkseg></trk></gpx>')
    expect(data.stops[0].name).toBe('Waypoint 1')
  })

  it.each([
    '<gpx><trk>',
    '<!DOCTYPE gpx [<!ENTITY x "x">]><gpx/>',
    '<gpx><rte><rtept lat="0" lon="0"/><rtept lat="1" lon="1"/></rte></gpx>',
    '<gpx><trk><trkseg><trkpt lat="" lon="0"/><trkpt lat="1" lon="1"/></trkseg></trk></gpx>',
    '<gpx><trk><trkseg><trkpt lat="0x10" lon="0"/><trkpt lat="1" lon="1"/></trkseg></trk></gpx>',
    '<gpx><trk><trkseg><trkpt lat="91" lon="0"/><trkpt lat="1" lon="1"/></trkseg></trk></gpx>',
  ])('rejects invalid or unsupported GPX without producing partial data', input => {
    expect(() => parseGpx(input)).toThrow()
  })

  it('rejects tracks above the point limit', () => {
    const points = '<trkpt lat="0" lon="0"/>'.repeat(MAX_POINTS + 1)
    expect(() => parseGpx(`<gpx><trk><trkseg>${points}</trkseg></trk></gpx>`)).toThrow(/at most/)
  })

  it('accepts a track at the point limit', () => {
    const points = '<trkpt lat="0" lon="0"/>'.repeat(MAX_POINTS)
    expect(parseGpx(`<gpx><trk><trkseg>${points}</trkseg></trk></gpx>`).segments[0]).toHaveLength(MAX_POINTS)
  })
})

describe('saved map validation', () => {
  it('rejects malformed or duplicate stops rather than dropping them', () => {
    const stop = { id: 'same', name: 'Test', lat: 0, lng: 0, source: 'manual' }
    expect(() => validateMapData({ segments: [], stops: [stop, stop] })).toThrow(/invalid stop/)
    expect(() => validateMapData({ segments: [[[1, 200]]], stops: [] })).toThrow(/coordinates/)
  })
})

describe('splitAtDateLine', () => {
  it('splits a crossing at the international date line without drawing across the world', () => {
    expect(splitAtDateLine([[10, 179], [12, -179]])).toEqual([
      [[10, 179], [11, 180]],
      [[11, -180], [12, -179]],
    ])
    expect(splitAtDateLine([[10, -179], [12, 179]])).toEqual([
      [[10, -179], [11, -180]],
      [[11, 180], [12, 179]],
    ])
  })
})
