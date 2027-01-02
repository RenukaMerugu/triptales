// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

const fixtures = vi.hoisted(() => ({
  trip: { id: 'trip', user_id: 'owner', title: 'Kerala', destination: 'India', description: '', start_date: null, end_date: null, created_at: '2027-01-01', is_public: true },
  filters: [] as Array<[string, unknown]>,
}))

vi.mock('../src/AuthContext', () => ({
  useAuth: () => ({ session: { user: { id: 'owner', email: 'owner@example.invalid' } }, loading: false }),
}))
vi.mock('../src/supabase', () => ({
  configError: '',
  supabase: {
    rpc: async () => ({ data: [], error: null }),
    from(table: string) {
      const filters: Array<[string, unknown]> = []
      let update: Record<string, unknown> | null = null
      const query = {
        select() { return query },
        eq(column: string, value: unknown) { filters.push([column, value]); return query },
        update(values: Record<string, unknown>) { update = values; return query },
        async order() { return { data: [{ ...fixtures.trip }], error: null } },
        async maybeSingle() {
          if (table === 'traveler_profiles') return { data: { user_id: 'owner', public_id: 'traveler', display_name: 'Traveler', avatar_path: null, profile_complete: true }, error: null }
          if (update) {
            fixtures.filters = filters
            const matches = filters.every(([key, value]) => fixtures.trip[key as keyof typeof fixtures.trip] === value)
            if (matches) Object.assign(fixtures.trip, update)
            return { data: matches ? { ...fixtures.trip } : null, error: null }
          }
          return { data: null, error: null }
        },
      }
      return query
    },
  },
}))

describe('dashboard trip privacy', () => {
  it('does not republish a trip made private in another session', async () => {
    Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true })
    fixtures.trip.is_public = true
    fixtures.filters = []
    const { default: Dashboard } = await import('../src/Dashboard')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    await act(async () => root.render(createElement(MemoryRouter, null, createElement(Dashboard))))
    expect(container.textContent).not.toContain('Public trips')
    expect(container.querySelector('[aria-label="Edit your name"]')).not.toBeNull()
    const edit = [...container.querySelectorAll('button')].find(button => button.textContent?.startsWith('Edit Kerala'))
    await act(async () => edit!.click())
    fixtures.trip.is_public = false
    await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(fixtures.filters).toContainEqual(['is_public', true])
    expect(fixtures.trip.is_public).toBe(false)
    expect(container.textContent).toContain('visibility changed in another session')
    await act(async () => root.unmount())
    container.remove()
  })

  it('opens the profile editor when linked from public stories', async () => {
    const { default: Dashboard } = await import('../src/Dashboard')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    await act(async () => root.render(createElement(MemoryRouter, { initialEntries: ['/dashboard?editProfile=1'] }, createElement(Dashboard))))
    expect(container.querySelector<HTMLInputElement>('input[name="display_name"]')?.value).toBe('Traveler')
    expect(container.querySelector('input[name="avatar"]')).not.toBeNull()
    await act(async () => root.unmount())
    container.remove()
  })
})
