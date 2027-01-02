// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

const fixtures = vi.hoisted(() => ({ download: vi.fn() }))
vi.mock('../src/supabase', () => ({
  supabase: { storage: { from: () => ({ download: fixtures.download }) } },
}))

describe('shared memory photos', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  it('downloads the photo and revokes its object URL when removed', async () => {
    Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true })
    fixtures.download.mockResolvedValue({ data: new Blob(['image']), error: null })
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:photo')
    const revokeUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const { default: MemoryPhoto } = await import('../src/MemoryPhoto')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)

    await act(async () => root.render(createElement(MemoryPhoto, { path: 'owner/trip/photo', caption: 'Sunrise' })))
    expect(fixtures.download).toHaveBeenCalledWith('owner/trip/photo')
    expect(createUrl).toHaveBeenCalledOnce()
    expect(container.querySelector('img')?.getAttribute('alt')).toBe('Sunrise')
    await act(async () => root.unmount())
    expect(revokeUrl).toHaveBeenCalledWith('blob:photo')
  })

  it('reports an unavailable photo', async () => {
    fixtures.download.mockResolvedValue({ data: null, error: { message: 'Access denied' } })
    const { default: MemoryPhoto } = await import('../src/MemoryPhoto')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    await act(async () => root.render(createElement(MemoryPhoto, { path: 'missing', caption: '' })))
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('Photo unavailable')
    await act(async () => root.unmount())
  })
})
