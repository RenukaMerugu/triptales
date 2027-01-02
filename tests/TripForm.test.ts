// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import TripForm from '../src/TripForm'
import type { Trip } from '../src/database.types'

describe('trip privacy choice', () => {
  it('defaults to private and asks for confirmation before publishing', async () => {
    Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true })
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const save = vi.fn(async () => {})
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await act(async () => root.render(createElement(TripForm, { trip: null, busy: false, onSave: save, onCancel: () => {} })))
    container.querySelector<HTMLInputElement>('input[name="title"]')!.value = 'Kerala'
    container.querySelector<HTMLInputElement>('input[name="destination"]')!.value = 'India'
    expect(container.querySelector<HTMLInputElement>('input[value="private"]')!.checked).toBe(true)
    await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ is_public: false }))
    save.mockClear()
    await act(async () => container.querySelector<HTMLInputElement>('input[value="public"]')!.click())
    await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('metadata'))
    expect(save).not.toHaveBeenCalled()
    confirm.mockReturnValue(true)
    await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ is_public: true }))
    await act(async () => root.unmount())
    container.remove()
    vi.restoreAllMocks()
  })

  it('allows an existing public trip to be made private', async () => {
    const trip: Trip = { id: 'trip', user_id: 'owner', title: 'Kerala', destination: 'India', description: '', start_date: null, end_date: null, created_at: '2027-01-01', is_public: true }
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const save = vi.fn(async () => {})
    await act(async () => root.render(createElement(TripForm, { trip, busy: false, onSave: save, onCancel: () => {} })))
    await act(async () => container.querySelector<HTMLInputElement>('input[value="private"]')!.click())
    expect(container.textContent).toContain('previously saved copies cannot be recalled')
    await act(async () => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ is_public: false }))
    await act(async () => root.unmount())
    container.remove()
  })
})
