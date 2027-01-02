// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TravelerProfile } from '../src/database.types'

const fixtures = vi.hoisted(() => ({
  insert: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  upload: vi.fn(),
  filters: [] as Array<[string, unknown]>,
  profile: null as Record<string, unknown> | null,
}))

vi.mock('../src/supabase', () => ({
  supabase: {
    from: () => ({
      insert: (value: unknown) => {
        fixtures.insert(value)
        return { select: () => ({ single: async () => ({ data: fixtures.profile, error: null }) }) }
      },
      update: (value: unknown) => {
        fixtures.update(value)
        const query = {
          eq: (column: string, value: unknown) => { fixtures.filters.push([column, value]); return query },
          is: (column: string, value: unknown) => { fixtures.filters.push([column, value]); return query },
          select: () => ({ maybeSingle: async () => ({ data: fixtures.profile, error: null }) }),
        }
        return query
      },
    }),
    storage: { from: () => ({ remove: fixtures.remove, upload: fixtures.upload }) },
  },
}))

describe('traveler profile setup', () => {
  afterEach(() => {
    vi.clearAllMocks()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    fixtures.filters = []
    document.body.replaceChildren()
  })

  it('saves a name without requiring a profile picture', async () => {
    Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true })
    fixtures.profile = { user_id: 'owner', public_id: 'traveler', display_name: 'Renuka', avatar_path: null, profile_complete: true }
    const { default: ProfileForm } = await import('../src/ProfileForm')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const saved = vi.fn()
    await act(async () => root.render(createElement(ProfileForm, { userId: 'owner', profile: null, onSaved: saved })))
    container.querySelector<HTMLInputElement>('input[name="display_name"]')!.value = ' Renuka '
    await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(fixtures.insert).toHaveBeenCalledWith({ user_id: 'owner', display_name: 'Renuka', avatar_path: null, profile_complete: true })
    expect(saved).toHaveBeenCalledWith(fixtures.profile, '')
    await act(async () => root.unmount())
  })

  it('removes an existing picture after updating the profile', async () => {
    const profile: TravelerProfile = { user_id: 'owner', public_id: 'traveler', display_name: 'Renuka', avatar_path: 'owner/old', profile_complete: true }
    fixtures.profile = { ...profile, avatar_path: null }
    fixtures.remove.mockResolvedValue({ error: null })
    const { default: ProfileForm } = await import('../src/ProfileForm')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const saved = vi.fn()
    await act(async () => root.render(createElement(ProfileForm, { userId: 'owner', profile, onSaved: saved })))
    await act(async () => container.querySelector<HTMLInputElement>('input[name="remove_avatar"]')!.click())
    await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(fixtures.update).toHaveBeenCalledWith({ display_name: 'Renuka', avatar_path: null, profile_complete: true })
    expect(fixtures.remove).toHaveBeenCalledWith(['owner/old'])
    expect(saved).toHaveBeenCalledWith(fixtures.profile, '')
    await act(async () => root.unmount())
  })

  it('updates the public display name without changing the existing picture', async () => {
    const profile: TravelerProfile = { user_id: 'owner', public_id: 'traveler', display_name: 'Traveler', avatar_path: 'owner/photo', profile_complete: true }
    fixtures.profile = { ...profile, display_name: 'Renuka' }
    const { default: ProfileForm } = await import('../src/ProfileForm')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const saved = vi.fn()
    await act(async () => root.render(createElement(ProfileForm, { userId: 'owner', profile, onSaved: saved })))
    container.querySelector<HTMLInputElement>('input[name="display_name"]')!.value = 'Renuka'
    await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(fixtures.update).toHaveBeenCalledWith({ display_name: 'Renuka', avatar_path: 'owner/photo', profile_complete: true })
    expect(fixtures.remove).not.toHaveBeenCalled()
    expect(saved).toHaveBeenCalledWith(fixtures.profile, '')
    await act(async () => root.unmount())
  })

  it('updates only the name from the name editor', async () => {
    const profile: TravelerProfile = { user_id: 'owner', public_id: 'traveler', display_name: 'Traveler', avatar_path: 'owner/photo', profile_complete: false }
    fixtures.profile = { ...profile, display_name: 'Renuka', profile_complete: true }
    const { default: ProfileForm } = await import('../src/ProfileForm')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    await act(async () => root.render(createElement(ProfileForm, { userId: 'owner', profile, mode: 'name', onSaved: vi.fn() })))
    container.querySelector<HTMLInputElement>('input[name="display_name"]')!.value = 'Renuka'
    await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(fixtures.update).toHaveBeenCalledWith({ display_name: 'Renuka', profile_complete: true })
    expect(fixtures.remove).not.toHaveBeenCalled()
    await act(async () => root.unmount())
  })

  it('removes only the picture and checks it has not changed elsewhere', async () => {
    const profile: TravelerProfile = { user_id: 'owner', public_id: 'traveler', display_name: 'Renuka', avatar_path: 'owner/old', profile_complete: true }
    fixtures.profile = { ...profile, avatar_path: null }
    fixtures.remove.mockResolvedValue({ error: null })
    const { default: ProfileForm } = await import('../src/ProfileForm')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    await act(async () => root.render(createElement(ProfileForm, { userId: 'owner', profile, mode: 'photo', onSaved: vi.fn() })))
    await act(async () => container.querySelector<HTMLInputElement>('input[name="remove_avatar"]')!.click())
    await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(fixtures.update).toHaveBeenCalledWith({ avatar_path: null })
    expect(fixtures.filters).toContainEqual(['avatar_path', 'owner/old'])
    expect(fixtures.remove).toHaveBeenCalledWith(['owner/old'])
    await act(async () => root.unmount())
  })

  it('does not delete a picture when another session changed it', async () => {
    const profile: TravelerProfile = { user_id: 'owner', public_id: 'traveler', display_name: 'Renuka', avatar_path: 'owner/old', profile_complete: true }
    fixtures.profile = null
    const { default: ProfileForm } = await import('../src/ProfileForm')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    await act(async () => root.render(createElement(ProfileForm, { userId: 'owner', profile, mode: 'photo', onSaved: vi.fn() })))
    await act(async () => container.querySelector<HTMLInputElement>('input[name="remove_avatar"]')!.click())
    await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(container.textContent).toContain('picture changed in another session')
    expect(fixtures.remove).not.toHaveBeenCalled()
    await act(async () => root.unmount())
  })

  it('uploads a chosen picture before saving its path', async () => {
    const file = new File(['image'], 'photo.png', { type: 'image/png' })
    vi.stubGlobal('FormData', class {
      get(key: string) {
        return key === 'display_name' ? 'Renuka' : key === 'avatar' ? file : null
      }
    })
    vi.spyOn(crypto, 'randomUUID').mockReturnValue('11111111-1111-4111-8111-111111111111')
    fixtures.profile = { user_id: 'owner', public_id: 'traveler', display_name: 'Renuka', avatar_path: 'owner/11111111-1111-4111-8111-111111111111', profile_complete: true }
    fixtures.upload.mockResolvedValue({ error: null })
    const { default: ProfileForm } = await import('../src/ProfileForm')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const saved = vi.fn()
    await act(async () => root.render(createElement(ProfileForm, { userId: 'owner', profile: null, onSaved: saved })))
    await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(fixtures.upload).toHaveBeenCalledWith('owner/11111111-1111-4111-8111-111111111111', file, { contentType: 'image/png' })
    expect(fixtures.insert).toHaveBeenCalledWith(expect.objectContaining({ avatar_path: 'owner/11111111-1111-4111-8111-111111111111' }))
    expect(saved).toHaveBeenCalledWith(fixtures.profile, '')
    await act(async () => root.unmount())
  })
})
