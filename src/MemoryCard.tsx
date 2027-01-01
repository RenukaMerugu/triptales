import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { Memory, MemoryInput } from './database.types'
import { supabase } from './supabase'

type Props = {
  memory: Memory
  busy: boolean
  onSave: (memory: Memory, input: MemoryInput) => Promise<boolean>
  onDelete: (memory: Memory) => Promise<void>
}

export default function MemoryCard({ memory, busy, onSave, onDelete }: Props) {
  const [imageUrl, setImageUrl] = useState('')
  const [imageError, setImageError] = useState('')
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    let active = true
    let objectUrl = ''
    async function loadPhoto() {
      if (!supabase) {
        setImageError('Photo storage is unavailable.')
        return
      }
      try {
        const { data, error } = await supabase.storage.from('trip-photos').download(memory.image_path)
        if (error) throw new Error(error.message)
        if (active) {
          objectUrl = URL.createObjectURL(data)
          setImageUrl(objectUrl)
        }
      } catch {
        if (active) setImageError('Photo unavailable. If the upload failed, remove this memory and try again.')
      }
    }
    void loadPhoto()
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [memory.image_path])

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
      {imageUrl ? <img className="memory-photo" src={imageUrl} alt={memory.caption || 'Travel memory'} onError={() => { setImageError('This photo could not be displayed.'); setImageUrl('') }} /> : (
        <div className="memory-photo-placeholder" role={imageError ? 'alert' : 'status'}>{imageError || 'Loading photo…'}</div>
      )}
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
