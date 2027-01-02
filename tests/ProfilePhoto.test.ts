// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

const fixtures = vi.hoisted(() => ({ from: vi.fn(), download: vi.fn() }))
vi.mock('../src/supabase', () => ({
  supabase: { storage: { from: fixtures.from } },
}))

describe('shared profile pictures', () => {
  afterEach(() => {
    vi.clearAllMocks()
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  it('displays a downloaded public traveler picture', async () => {
    Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true })
    fixtures.from.mockReturnValue({ download: fixtures.download })
    fixtures.download.mockResolvedValue({ data: new Blob(['image']), error: null })
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:avatar')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const { default: ProfilePhoto } = await import('../src/ProfilePhoto')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)

    await act(async () => root.render(createElement(ProfilePhoto, { path: 'other/photo', name: 'Guest' })))
    expect(fixtures.from).toHaveBeenCalledWith('traveler-avatars')
    expect(fixtures.download).toHaveBeenCalledWith('other/photo')
    expect(container.querySelector('img')?.getAttribute('src')).toBe('blob:avatar')
    await act(async () => root.unmount())
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:avatar')
  })

  it('distinguishes a missing picture from a failed download', async () => {
    Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true })
    fixtures.from.mockReturnValue({ download: fixtures.download })
    fixtures.download.mockResolvedValue({ data: null, error: { message: 'Access denied' } })
    const { default: ProfilePhoto } = await import('../src/ProfilePhoto')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)

    await act(async () => root.render(createElement(ProfilePhoto, { path: null, name: 'Guest', large: true })))
    expect(container.textContent).toContain('No profile picture has been added.')
    expect(fixtures.download).not.toHaveBeenCalled()
    await act(async () => root.render(createElement(ProfilePhoto, { path: 'other/photo', name: 'Guest', large: true })))
    expect(fixtures.from).toHaveBeenCalledWith('traveler-avatars')
    expect(fixtures.download).toHaveBeenCalledWith('other/photo')
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('could not be loaded')
    await act(async () => root.unmount())
  })
})
