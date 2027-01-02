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
  profile: null as Record<string, unknown> | null,
  signedIn: true,
}))

vi.mock('../src/AuthContext', () => ({
  useAuth: () => ({ session: fixtures.signedIn ? { user: { id: 'owner' } } : null, loading: false }),
}))
vi.mock('../src/TripMap', () => ({ default: () => createElement('div', null, 'Owner map') }))
vi.mock('../src/TravelMap', () => ({
  default: (props: { onChoose?: unknown; route?: unknown }) => createElement('div', { 'data-map-readonly': String(!props.onChoose), 'data-route': JSON.stringify(props.route ?? null) }, 'Public map'),
}))
vi.mock('../src/MemoryPhoto', () => ({
  default: ({ path }: { path: string }) => createElement('div', { 'data-photo': path }, 'Public photo'),
}))
vi.mock('../src/supabase', () => ({
  configError: '',
  supabase: {
    async rpc(_name: string, args: { traveler?: string }) {
      fixtures.calls.push('public_traveler_trips')
      return { data: fixtures.trips.filter(trip => trip.is_public && (!args.traveler || trip.traveler_id === args.traveler)), error: null }
    },
    from(table: string) {
      fixtures.calls.push(table)
      const filters: Array<[string, unknown]> = []
      let update: Record<string, unknown> | null = null
      const query = {
        select() { return query },
        eq(column: string, value: unknown) { filters.push([column, value]); return query },
        update(values: Record<string, unknown>) { update = values; return query },
        async order() { return { data: rows(), error: null } },
        async maybeSingle() {
          const row = rows()[0] ?? null
          if (row && update) Object.assign(row, update)
          return { data: row ? { ...row } : null, error: null }
        },
      }
      function rows() {
        const source = table === 'trips' ? fixtures.trips : table === 'memories' ? fixtures.memories : table === 'traveler_profiles' ? (fixtures.profile ? [fixtures.profile] : []) : fixtures.maps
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
    { id: 'public', user_id: 'owner', title: 'Kerala', destination: 'India', description: 'A journey', start_date: null, end_date: null, created_at: '2027-01-01', is_public: true, traveler_id: 'traveler-1', display_name: 'Renuka', avatar_path: null },
    { id: 'public-2', user_id: 'owner', title: 'Goa', destination: 'India', description: '', start_date: null, end_date: null, created_at: '2027-01-01', is_public: true, traveler_id: 'traveler-1', display_name: 'Renuka', avatar_path: null },
    { id: 'public-3', user_id: 'other', title: 'Paris', destination: 'France', description: '', start_date: null, end_date: null, created_at: '2027-01-01', is_public: true, traveler_id: 'traveler-2', display_name: 'Priya', avatar_path: null },
    { id: 'private', user_id: 'owner', title: 'Secret trip', destination: 'Somewhere', description: '', start_date: null, end_date: null, created_at: '2027-01-01', is_public: false },
  ]
  fixtures.memories = [{ id: 'memory', trip_id: 'public', image_path: 'owner/public/photo', caption: 'Sunrise', location: 'Kochi', taken_on: null, created_at: '2027-01-01' }]
  fixtures.maps = [{ trip_id: 'public', data: { segments: [], stops: [{ id: 'stop', name: 'Kochi', lat: 10, lng: 76, source: 'manual' }] } }]
  fixtures.calls = []
  fixtures.profile = { user_id: 'owner', public_id: 'traveler-1', display_name: 'Renuka', avatar_path: null, profile_complete: true }
  fixtures.signedIn = true
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value() { this.setAttribute('open', '') } })
  Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value() { this.removeAttribute('open'); this.dispatchEvent(new Event('close')) } })
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function renderRoute(path: string) {
  const { Explore, PublicStory, TravelerPage } = await import('../src/PublicStories')
  const { default: TripDetails } = await import('../src/TripDetails')
  await act(async () => root.render(createElement(MemoryRouter, { initialEntries: [path] },
    createElement(Routes, null,
      createElement(Route, { path: '/explore', element: createElement(Explore) }),
      createElement(Route, { path: '/stories/:tripId', element: createElement(PublicStory) }),
      createElement(Route, { path: '/travelers/:travelerId', element: createElement(TravelerPage) }),
      createElement(Route, { path: '/trips/:tripId', element: createElement(TripDetails) }),
    ),
  )))
}

describe('public trip sharing', () => {
  it('lists only public trips and shows a public story without editing controls', async () => {
    await renderRoute('/explore')
    expect(container.textContent).toContain('Kerala')
    expect(container.textContent).toContain("Renuka's trips")
    expect(container.textContent).toContain("Priya's trips")
    expect(container.textContent).not.toContain('Secret trip')
    await act(async () => container.querySelector<HTMLAnchorElement>('a[href="/travelers/traveler-1"]')!.click())
    expect(container.textContent).toContain('Goa')
    expect(container.textContent).not.toContain('Paris')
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

  it('shows another traveler’s public memories to a signed-out visitor', async () => {
    fixtures.signedIn = false
    fixtures.memories.push({ id: 'other-memory', trip_id: 'public-3', image_path: 'other/public-3/photo', caption: 'A public memory', location: '', taken_on: null })
    await renderRoute('/stories/public-3')
    expect(container.textContent).toContain('A public memory')
    expect(container.querySelector('[data-photo="other/public-3/photo"]')).not.toBeNull()
  })

  it('lets a traveler edit only their own name from the public listing', async () => {
    await renderRoute('/explore')
    const groups = [...container.querySelectorAll('.traveler-group')]
    expect(groups[0].querySelector('[aria-label="Edit your name"]')).not.toBeNull()
    expect(groups[1].querySelector('[aria-label="Edit your name"]')).toBeNull()
    await act(async () => groups[0].querySelector<HTMLButtonElement>('[aria-label="Edit your name"]')!.click())
    const dialog = container.querySelector<HTMLDialogElement>('dialog[open]')!
    expect(dialog.querySelector('input[name="avatar"]')).toBeNull()
    dialog.querySelector<HTMLInputElement>('input[name="display_name"]')!.value = 'New name'
    await act(async () => dialog.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(container.textContent).toContain("New name's trips")
    expect(container.textContent).toContain("Priya's trips")
    expect(fixtures.profile?.display_name).toBe('New name')
  })

  it('opens profile pictures for everyone but only lets the owner edit', async () => {
    await renderRoute('/explore')
    await act(async () => container.querySelector<HTMLButtonElement>(`[aria-label="View Priya's profile picture"]`)!.click())
    let dialog = container.querySelector<HTMLDialogElement>('dialog[open]')!
    expect(dialog.textContent).toContain("Priya's profile picture")
    expect(dialog.textContent).not.toContain('Edit picture')
    await act(async () => dialog.querySelector<HTMLButtonElement>('[aria-label="Close profile dialog"]')!.click())
    await act(async () => container.querySelector<HTMLButtonElement>(`[aria-label="View Renuka's profile picture"]`)!.click())
    dialog = container.querySelector<HTMLDialogElement>('dialog[open]')!
    const edit = [...dialog.querySelectorAll('button')].find(button => button.textContent === 'Edit picture')
    expect(edit).toBeDefined()
    await act(async () => edit!.click())
    expect(dialog.querySelector('input[name="avatar"]')).not.toBeNull()
    expect(dialog.querySelector('input[name="display_name"]')).toBeNull()
    expect(document.activeElement).toBe(dialog.querySelector('input[name="avatar"]'))
    await act(async () => [...dialog.querySelectorAll('button')].find(button => button.textContent === 'Cancel')!.click())
    expect(document.activeElement).toBe(dialog.querySelector('[aria-label="Close profile dialog"]'))
  })

  it('closes the profile dialog with Escape', async () => {
    await renderRoute('/explore')
    await act(async () => container.querySelector<HTMLButtonElement>(`[aria-label="View Priya's profile picture"]`)!.click())
    const dialog = container.querySelector<HTMLDialogElement>('dialog[open]')!
    await act(async () => dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
    expect(container.querySelector('dialog')).toBeNull()
  })

  it('shows no edit icons to signed-out visitors', async () => {
    fixtures.signedIn = false
    await renderRoute('/explore')
    expect(container.querySelector('[aria-label="Edit your name"]')).toBeNull()
    expect(fixtures.calls).not.toContain('traveler_profiles')
  })

  it('uses the suggested road route on public stories', async () => {
    fixtures.maps[0].data = {
      segments: [],
      stops: [{ id: 'a', name: 'Kochi', lat: 10, lng: 76, source: 'manual' }, { id: 'b', name: 'Munnar', lat: 10.1, lng: 77, source: 'manual' }],
    }
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ code: 'Ok', routes: [{ geometry: { coordinates: [[76, 10], [77, 10.1]] } }] })))
    vi.stubGlobal('fetch', fetchMock)
    await renderRoute('/stories/public')
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(container.querySelector('[data-route]')?.getAttribute('data-route')).toBe('[[10,76],[10.1,77]]')
    expect(container.textContent).toContain('suggested driving route')
    expect(container.querySelector('a[href="/dashboard?editProfile=1"]')).toBeNull()
  })

  it('explains when a public road route cannot be loaded', async () => {
    fixtures.maps[0].data = {
      segments: [],
      stops: [{ id: 'a', name: 'Kochi', lat: 10, lng: 76, source: 'manual' }, { id: 'b', name: 'Munnar', lat: 10.1, lng: 77, source: 'manual' }],
    }
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network unavailable')))
    await renderRoute('/stories/public')
    expect(container.querySelector('[data-route]')?.getAttribute('data-route')).toBe('null')
    expect(container.textContent).toContain('Network unavailable')
    expect(container.textContent).toContain('Straight lines are shown instead')
  })
})
