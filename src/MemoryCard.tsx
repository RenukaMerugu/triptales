import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Memory, MemoryInput } from './database.types'
import MemoryPhoto from './MemoryPhoto'

type Props = {
  memory: Memory
  busy: boolean
  onSave: (memory: Memory, input: MemoryInput) => Promise<boolean>
  onDelete: (memory: Memory) => Promise<void>
}

export default function MemoryCard({ memory, busy, onSave, onDelete }: Props) {
  const [editing, setEditing] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const saved = await onSave(memory, {
      caption: String(form.get('caption') ?? '').trim(),
      location: String(form.get('location') ?? '').trim(),
      taken_on: String(form.get('taken_on') ?? '') || null,
    })
    if (saved) setEditing(false)
  }

  return (
    <article className="memory-card">
      <MemoryPhoto path={memory.image_path} caption={memory.caption} />
      <div className="memory-content">
        {editing ? (
          <form className="auth-form memory-edit" onSubmit={submit}>
            <label>Caption <input name="caption" defaultValue={memory.caption} maxLength={1000} /></label>
            <label>Location <input name="location" defaultValue={memory.location} maxLength={160} /></label>
            <label>Date <input name="taken_on" type="date" defaultValue={memory.taken_on ?? ''} /></label>
            <div className="trip-card-actions">
              <button className="trip-action" type="submit" disabled={busy}>Save</button>
              <button className="trip-action" type="button" onClick={() => setEditing(false)} disabled={busy}>Cancel</button>
            </div>
          </form>
        ) : (
          <>
            <p className="memory-caption">{memory.caption || 'An untold moment.'}</p>
            {(memory.location || memory.taken_on) && <p className="trip-dates">{[memory.location, memory.taken_on].filter(Boolean).join(' · ')}</p>}
            <div className="trip-card-actions">
              <button className="trip-action" type="button" onClick={() => setEditing(true)} disabled={busy}>Edit <span className="sr-only">memory</span></button>
              <button className="trip-action trip-delete" type="button" onClick={() => void onDelete(memory)} disabled={busy}>Delete <span className="sr-only">memory</span></button>
            </div>
          </>
        )}
      </div>
    </article>
  )
}
