import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useAuth } from './AuthContext'
import type { Memory, MemoryInput, Trip } from './database.types'
import MemoryCard from './MemoryCard'
import { configError, supabase } from './supabase'
import TripMap from './TripMap'

const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']
const maxBytes = 5 * 1024 * 1024

function message(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

function MemoriesPage({ tripId, userId }: { tripId: string; userId: string }) {
  const [trip, setTrip] = useState<Trip | null>(null)
  const [memories, setMemories] = useState<Memory[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  const [showUpload, setShowUpload] = useState(false)

  useEffect(() => {
    let active = true
    async function load() {
      if (!supabase) {
        if (active) {
          setLoadError('Supabase is unavailable.')
          setLoading(false)
        }
        return
      }
      setLoading(true)
      setLoadError('')
      try {
        const [tripResult, memoryResult] = await Promise.all([
          supabase.from('trips').select('id,user_id,title,destination,description,start_date,end_date,created_at,is_public').eq('id', tripId).eq('user_id', userId).maybeSingle(),
          supabase.from('memories').select('*').eq('trip_id', tripId).order('created_at', { ascending: false }),
        ])
        if (tripResult.error) throw new Error(tripResult.error.message)
        if (memoryResult.error) throw new Error(memoryResult.error.message)
        if (!tripResult.data) throw new Error('This trip was not found or is no longer available.')
        if (active) {
          setTrip(tripResult.data)
          setMemories(memoryResult.data)
        }
      } catch (caught) {
        if (active) setLoadError(message(caught))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [tripId, userId, reload])

  async function changeVisibility(makePublic: boolean) {
    if (makePublic && !window.confirm('Make this trip public? Anyone can find it and see all trip details, photos (including original file metadata), and exact map locations. Photo paths include your account ID. Future changes will also be public. Copies saved by others cannot be recalled.')) return
    if (!supabase) {
      setError('Supabase is unavailable.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { data, error: updateError } = await supabase.from('trips')
        .update({ is_public: makePublic }).eq('id', tripId).eq('user_id', userId).select().maybeSingle()
      if (updateError) throw new Error(updateError.message)
      if (!data) throw new Error('This trip could not be found or is no longer available.')
      setTrip(data)
      setNotice(makePublic ? 'Your trip is public.' : 'Your trip is private. Previously saved copies cannot be recalled.')
    } catch (caught) {
      setError(`Could not confirm the visibility change: ${message(caught)}. Check the current status before sharing.`)
      setReload(value => value + 1)
    } finally {
      setBusy(false)
    }
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) {
      setError('Supabase is unavailable.')
      return
    }
    const client = supabase
    const form = event.currentTarget
    const formData = new FormData(form)
    const files = formData.getAll('photos').filter((entry): entry is File => entry instanceof File && entry.name !== '')
    const invalid = files.find(file => !allowedTypes.includes(file.type) || file.size === 0 || file.size > maxBytes)
    setError('')
    setNotice('')
    if (files.length === 0 || invalid) {
      setError(invalid ? `${invalid.name}: choose a JPEG, PNG, or WebP image up to 5 MB.` : 'Choose at least one photo.')
      return
    }

    const caption = String(formData.get('caption') ?? '').trim()
    const location = String(formData.get('location') ?? '').trim()
    const takenOn = String(formData.get('taken_on') ?? '') || null
    const failures: string[] = []
    let uploaded = 0
    setBusy(true)
    try {
      for (const file of files) {
        try {
          const id = crypto.randomUUID()
          const imagePath = `${userId}/${tripId}/${id}`
          const { data: memory, error: insertError } = await client.from('memories')
            .insert({ id, trip_id: tripId, image_path: imagePath, caption, location, taken_on: takenOn })
            .select().single()
          if (insertError) throw new Error(insertError.message)
          const { error: uploadError } = await client.storage.from('trip-photos').upload(imagePath, file, { contentType: file.type })
          setMemories(current => [memory, ...current])
          if (uploadError) {
            failures.push(`${file.name}: ${uploadError.message}. A memory was saved; remove it before trying again.`)
          } else {
            uploaded += 1
          }
        } catch (caught) {
          failures.push(`${file.name}: ${message(caught)}. Refresh to check whether a memory was created.`)
        }
      }
      form.reset()
      if (uploaded) setNotice(`${uploaded} ${uploaded === 1 ? 'photo was' : 'photos were'} added.`)
      if (failures.length) setError(failures.join(' '))
      else setShowUpload(false)
    } finally {
      setBusy(false)
    }
  }

  async function saveMemory(memory: Memory, input: MemoryInput) {
    if (!supabase) {
      setError('Supabase is unavailable.')
      return false
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { data, error: updateError } = await supabase.from('memories').update(input).eq('id', memory.id).eq('trip_id', tripId).select().maybeSingle()
      if (updateError) throw new Error(updateError.message)
      if (!data) throw new Error('This memory could not be found or is no longer available.')
      setMemories(current => current.map(item => item.id === data.id ? data : item))
      setNotice('Your memory was updated.')
      return true
    } catch (caught) {
      setError(message(caught))
      return false
    } finally {
      setBusy(false)
    }
  }

  async function deleteMemory(memory: Memory) {
    if (!window.confirm('Delete this photo and its memory? This cannot be undone.')) return
    if (!supabase) {
      setError('Supabase is unavailable.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { error: storageError } = await supabase.storage.from('trip-photos').remove([memory.image_path])
      if (storageError) throw new Error(`Could not remove the photo: ${storageError.message}`)
      const { data, error: deleteError } = await supabase.from('memories').delete().eq('id', memory.id).eq('trip_id', tripId).select('id').maybeSingle()
      if (deleteError) throw new Error(`The photo may already be removed, but the memory could not be deleted: ${deleteError.message}. Try again.`)
      if (!data) throw new Error('The photo may already be removed, but the memory was not found. Refresh and try again.')
      setMemories(current => current.filter(item => item.id !== memory.id))
      setNotice('Your photo and memory were deleted.')
    } catch (caught) {
      setError(message(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-shell">
      <header className="auth-header wrap">
        <Link className="logo" to="/" aria-label="TripTales home"><span className="logo-mark" aria-hidden="true">t</span> TripTales<span className="logo-dot">.</span></Link>
        {busy ? <span className="auth-description">Please wait…</span> : <Link className="text-link" to="/dashboard">My journeys <span aria-hidden="true">↗</span></Link>}
      </header>
      <main className="dashboard wrap">
        {loading ? <p className="auth-description" role="status">Loading your trip…</p> : loadError ? (
          <div>
            <p className="form-message form-error" role="alert">Could not load trip: {loadError}</p>
            <button className="trip-action" type="button" onClick={() => setReload(value => value + 1)}>Try again</button>
          </div>
        ) : trip && (
          <>
            <p className="eyebrow">{trip.destination}</p>
            <h1 className="serif">{trip.title}<span className="logo-dot">.</span></h1>
            {trip.description && <p className="auth-description trip-intro">{trip.description}</p>}
            <section className="trip-form-panel" aria-labelledby="sharing-title">
              <h2 className="serif" id="sharing-title">Sharing</h2>
              <p className="auth-description">This trip is <strong>{trip.is_public ? 'public' : 'private'}</strong>. {trip.is_public ? 'Anyone can find it and view its details, photos, and map. New changes are public too.' : 'Only you can see it.'}</p>
              {trip.is_public && <>
                <p className="auth-description">People may have saved copies that cannot be recalled after you make the trip private.</p>
                <label className="auth-form">Public link <input readOnly value={`${window.location.origin}/stories/${trip.id}`} onFocus={event => event.currentTarget.select()} /></label>
                <Link className="trip-action" to={`/stories/${trip.id}`}>View public story</Link>
              </>}
              <div className="map-actions">
                <button className="trip-action" type="button" onClick={() => void changeVisibility(!trip.is_public)} disabled={busy}>{trip.is_public ? 'Make private' : 'Make public'}</button>
              </div>
            </section>
            <TripMap tripId={tripId} />
            {error && <p className="form-message form-error" role="alert">{error}</p>}
            {notice && <p className="form-message form-success" role="status">{notice}</p>}
            <div className="map-actions">
              <button className="button dashboard-create" type="button" aria-expanded={showUpload} onClick={() => setShowUpload(open => !open)} disabled={busy}>{showUpload ? 'Close photo form' : 'Add photos'}</button>
            </div>
            {showUpload && <section className="trip-form-panel" aria-labelledby="add-photos-title">
              <button className="box-close" type="button" aria-label="Close photo box" onClick={() => setShowUpload(false)} disabled={busy}>×</button>
              <p className="eyebrow">Keep the little moments</p>
              <h2 className="serif" id="add-photos-title">Add your photos.</h2>
              <p className="auth-description">Choose JPEG, PNG, or WebP photos up to 5 MB each. The details below apply to every photo selected.</p>
              <form className="auth-form trip-form" onSubmit={upload}>
                <label>Photos <input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple required disabled={busy} /></label>
                <label>Caption <span className="field-hint">Optional</span><input name="caption" maxLength={1000} disabled={busy} /></label>
                <label>Location <span className="field-hint">Optional</span><input name="location" maxLength={160} disabled={busy} /></label>
                <label>Date <span className="field-hint">Optional</span><input name="taken_on" type="date" disabled={busy} /></label>
                <button className="button dashboard-create" type="submit" disabled={busy}>                {busy ? 'Please wait…' : 'Upload photos'} <span aria-hidden="true">→</span></button>
              </form>
                            </section>}
            <section className="journeys" aria-labelledby="memories-title">
              <div className="journeys-heading"><div><p className="eyebrow">Your collection</p><h2 className="serif" id="memories-title">Your memories<span className="logo-dot">.</span></h2></div></div>
              {memories.length ? <div className="memory-grid">{memories.map(memory => <MemoryCard key={memory.id} memory={memory} busy={busy} onSave={saveMemory} onDelete={deleteMemory} />)}</div> : (
                <div className="dashboard-empty"><span className="dashboard-symbol" aria-hidden="true">✳</span><h2 className="serif">No memories yet.</h2><p>Add a photo to start telling this story.</p></div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  )
}

export default function TripDetails() {
  const { session, loading } = useAuth()
  const { tripId } = useParams()
  if (loading) return <main className="auth-loading" role="status">Loading your session…</main>
  if (configError) return <main className="auth-loading" role="alert">{configError}</main>
  if (!session) return <Navigate to="/login" replace />
  if (!tripId) return <Navigate to="/dashboard" replace />
  return <MemoriesPage key={`${session.user.id}:${tripId}`} tripId={tripId} userId={session.user.id} />
}
