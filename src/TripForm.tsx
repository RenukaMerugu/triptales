import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Trip, TripInput } from './database.types'

type Props = {
  trip: Trip | null
  busy: boolean
  onCancel: () => void
  onSave: (input: TripInput) => Promise<void>
}

export default function TripForm({ trip, busy, onCancel, onSave }: Props) {
  const [validationError, setValidationError] = useState('')
  const [isPublic, setIsPublic] = useState(trip?.is_public ?? false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const title = String(form.get('title') ?? '').trim()
    const destination = String(form.get('destination') ?? '').trim()
    const description = String(form.get('description') ?? '').trim()
    const startDate = String(form.get('start_date') ?? '')
    const endDate = String(form.get('end_date') ?? '')

    if (!title || !destination) {
      setValidationError('Please enter a trip title and destination.')
      return
    }
    if (startDate && endDate && endDate < startDate) {
      setValidationError('The end date must be on or after the start date.')
      return
    }
    if (isPublic && !trip?.is_public && !window.confirm('Make this trip public? Anyone can find it and see all trip details, photos (including original file metadata), and exact map locations. Photo paths include your account ID. Public map viewers may send stop coordinates to a routing provider. Future changes will also be public. Copies saved by others cannot be recalled.')) return
    setValidationError('')
    await onSave({
      title,
      destination,
      description,
      start_date: startDate || null,
      end_date: endDate || null,
      is_public: isPublic,
    })
  }

  return (
    <section className="trip-form-panel" aria-labelledby="trip-form-title">
      <p className="eyebrow">{trip ? 'Update your journey' : 'A new adventure'}</p>
      <h2 className="serif" id="trip-form-title">{trip ? 'Edit your trip.' : 'Start a new story.'}</h2>
      <p className="auth-description">{isPublic ? 'This trip will be public and visible to everyone.' : 'This trip will be private and visible only to you.'}</p>
      <form className="auth-form trip-form" onSubmit={submit}>
        <label>Trip title
          <input name="title" defaultValue={trip?.title} maxLength={120} required autoFocus />
        </label>
        <label>Destination
          <input name="destination" defaultValue={trip?.destination} maxLength={160} required />
        </label>
        <div className="trip-date-fields">
          <label>Start date <span className="field-hint">Optional</span>
            <input name="start_date" type="date" defaultValue={trip?.start_date ?? ''} />
          </label>
          <label>End date <span className="field-hint">Optional</span>
            <input name="end_date" type="date" defaultValue={trip?.end_date ?? ''} />
          </label>
        </div>
        <label>Description <span className="field-hint">Optional</span>
          <textarea name="description" rows={4} maxLength={5000} defaultValue={trip?.description ?? ''} />
        </label>
        <fieldset className="visibility-options">
          <legend>Who can see this trip?</legend>
          <label><input type="radio" name="visibility" value="private" checked={!isPublic} onChange={() => setIsPublic(false)} /> Private — only you</label>
          <label><input type="radio" name="visibility" value="public" checked={isPublic} onChange={() => setIsPublic(true)} /> Public — anyone</label>
          <p className="field-hint">{isPublic ? 'Your name, trip details, photos and map locations will be public, including future changes.' : 'If this trip was public before, previously saved copies cannot be recalled.'}</p>
        </fieldset>
        {validationError && <p className="form-message form-error" role="alert">{validationError}</p>}
        <div className="trip-form-actions">
          <button className="button" type="submit" disabled={busy}>{busy ? 'Saving…' : trip ? 'Save changes' : 'Create trip'} <span aria-hidden="true">→</span></button>
          <button className="trip-action" type="button" onClick={onCancel} disabled={busy}>Cancel</button>
        </div>
      </form>
    </section>
  )
}
