// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const fixtures = vi.hoisted(() => ({
  trips: [] as Array<Record<string, unknown>>,
  memories: [] as Array<Record<string, unknown>>,
  maps: [] as Array<Record<string, unknown>>,
  calls: [] as string[],
  updates: [] as Array<Record<string, unknown>>,
  updateError: false,
}))

vi.mock('../src/AuthContext', () => ({
  useAuth: () => ({ session: { user: { id: 'owner' } }, loading: false }),
}))
vi.mock('../src/TripMap', () => ({ default: () => createElement('div', null, 'Owner map') }))
vi.mock('../src/TravelMap', () => ({
  default: (props: { onChoose?: unknown }) => createElement('div', { 'data-map-readonly': String(!props.onChoose) }, 'Public map'),
}))
vi.mock('../src/MemoryPhoto', () => ({
  default: ({ path }: { path: string }) => createElement('div', { 'data-photo': path }, 'Public photo'),
}))
vi.mock('../src/supabase', () => ({
  configError: '',
  supabase: {
    from(table: string) {
      fixtures.calls.push(table)
      const filters: Array<[string, unknown]> = []
      let update: Record<string, unknown> | null = null
      const query = {
        select() { return query },
        eq(column: string, value: unknown) { filters.push([column, value]); return query },
        update(values: Record<string, unknown>) { update = values; fixtures.updates.push(values); return query },
        async order() { return { data: rows(), error: null } },
        async maybeSingle() {
          let row = rows()[0] ?? null
          if (update && fixtures.updateError) return { data: null, error: { message: 'Update failed' } }
          if (row && update) {
            Object.assign(row, update)
            row = { ...row }
          }
          return { data: row, error: null }
        },
      }
      function rows() {
        const source = table === 'trips' ? fixtures.trips : table === 'memories' ? fixtures.memories : fixtures.maps
        return source.filter(row => filters.every(([column, value]) => row[column] === value))
      }
      return query
    },
  },
}))

let root: Root
let container: HTMLDivElement

beforeEach(() => {
  Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true })
  fixtures.trips = [
    { id: 'public', user_id: 'owner', title: 'Kerala', destination: 'India', description: 'A journey', start_date: null, end_date: null, created_at: '2027-01-01', is_public: true },
    { id: 'private', user_id: 'owner', title: 'Secret trip', destination: 'Somewhere', description: '', start_date: null, end_date: null, created_at: '2027-01-01', is_public: false },
  ]
  fixtures.memories = [{ id: 'memory', trip_id: 'public', image_path: 'owner/public/photo', caption: 'Sunrise', location: 'Kochi', taken_on: null, created_at: '2027-01-01' }]
  fixtures.maps = [{ trip_id: 'public', data: { segments: [], stops: [{ id: 'stop', name: 'Kochi', lat: 10, lng: 76, source: 'manual' }] } }]
  fixtures.calls = []
  fixtures.updates = []
  fixtures.updateError = false
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.restoreAllMocks()
})

async function renderRoute(path: string) {
  const { Explore, PublicStory } = await import('../src/PublicStories')
  const { default: TripDetails } = await import('../src/TripDetails')
  await act(async () => root.render(createElement(MemoryRouter, { initialEntries: [path] },
    createElement(Routes, null,
      createElement(Route, { path: '/explore', element: createElement(Explore) }),
      createElement(Route, { path: '/stories/:tripId', element: createElement(PublicStory) }),
      createElement(Route, { path: '/trips/:tripId', element: createElement(TripDetails) }),
    ),
  )))
}

describe('public trip sharing', () => {
  it('lists only public trips and shows a public story without editing controls', async () => {
    await renderRoute('/explore')
    expect(container.textContent).toContain('Kerala')
    expect(container.textContent).not.toContain('Secret trip')
    await act(async () => container.querySelector<HTMLAnchorElement>('a[href="/stories/public"]')!.click())
    expect(container.textContent).toContain('Sunrise')
    expect(container.textContent).toContain('Kochi')
    expect(container.querySelector('[data-photo="owner/public/photo"]')).not.toBeNull()
    expect(container.querySelector('[data-map-readonly="true"]')).not.toBeNull()
    expect(container.querySelectorAll('button')).toHaveLength(0)
  })

  it('does not load a private story even when the owner opens its public URL', async () => {
    await renderRoute('/stories/private')
    expect(container.textContent).toContain('no longer public')
    expect(container.textContent).not.toContain('Secret trip')
    expect(fixtures.calls).toEqual(['trips'])
  })

  it('requires confirmation to publish and lets the owner make the trip private again', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await renderRoute('/trips/private')
    const click = async (label: string) => {
      const button = [...container.querySelectorAll('button')].find(item => item.textContent === label)
      expect(button).toBeDefined()
      await act(async () => button!.click())
    }
    await click('Make public')
    expect(fixtures.updates).toHaveLength(0)
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('metadata'))
    confirm.mockReturnValue(true)
    await click('Make public')
    expect(fixtures.updates).toEqual([{ is_public: true }])
    expect(container.querySelector<HTMLInputElement>('input[readonly]')?.value).toContain('/stories/private')
    await click('Make private')
    expect(fixtures.updates).toEqual([{ is_public: true }, { is_public: false }])
    expect(container.querySelector('input[readonly]')).toBeNull()
    expect(container.textContent).toContain('Previously saved copies cannot be recalled')
  })

  it('reports a failed visibility change and reloads the actual status', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    fixtures.updateError = true
    await renderRoute('/trips/private')
    const button = [...container.querySelectorAll('button')].find(item => item.textContent === 'Make public')
    await act(async () => button!.click())
    expect(container.textContent).toContain('Could not confirm the visibility change')
    expect(container.textContent).toContain('This trip is private')
    expect(container.querySelector('input[readonly]')).toBeNull()
  })
})
