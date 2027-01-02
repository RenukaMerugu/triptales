import { useState } from 'react'
import type { FormEvent } from 'react'
import type { TravelerProfile } from './database.types'
import { supabase } from './supabase'

type Props = {
  userId: string
  profile: TravelerProfile | null
  onSaved: (profile: TravelerProfile, warning: string) => void
  onCancel?: () => void
  onBusyChange?: (busy: boolean) => void
  mode?: 'both' | 'name' | 'photo'
}

function message(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

export default function ProfileForm({ userId, profile, onSaved, onCancel, onBusyChange, mode = 'both' }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) {
      setError('Supabase is unavailable.')
      return
    }
    const form = new FormData(event.currentTarget)
    const displayName = mode === 'photo' ? profile?.display_name ?? '' : String(form.get('display_name') ?? '').trim()
    const photo = form.get('avatar')
    const file = photo instanceof File && photo.name ? photo : null
    const removePhoto = form.get('remove_avatar') === 'on'
    if (!displayName || displayName.length > 80) {
      setError('Enter a name of up to 80 characters.')
      return
    }
    if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size === 0 || file.size > 5 * 1024 * 1024)) {
      setError('Choose a JPEG, PNG, or WebP profile picture up to 5 MB.')
      return
    }
    if (file && removePhoto) {
      setError('Choose a new picture or remove the current picture, not both.')
      return
    }
    if (mode === 'photo' && !file && !removePhoto) {
      setError('Choose a picture or remove the current picture.')
      return
    }
    setBusy(true)
    onBusyChange?.(true)
    setError('')
    try {
      let avatarPath = removePhoto ? null : profile?.avatar_path ?? null
      if (file) {
        avatarPath = `${userId}/${crypto.randomUUID()}`
        const { error: uploadError } = await supabase.storage.from('traveler-avatars').upload(avatarPath, file, { contentType: file.type })
        if (uploadError) throw new Error(`Could not upload profile picture: ${uploadError.message}`)
      }
      const values = mode === 'name'
        ? { display_name: displayName, profile_complete: true }
        : mode === 'photo' ? { avatar_path: avatarPath } : { display_name: displayName, avatar_path: avatarPath, profile_complete: true }
      let result
      if (profile) {
        let query = supabase.from('traveler_profiles').update(values).eq('user_id', userId)
        if (mode === 'photo') query = profile.avatar_path ? query.eq('avatar_path', profile.avatar_path) : query.is('avatar_path', null)
        result = await query.select().maybeSingle()
      } else {
        result = await supabase.from('traveler_profiles').insert({ user_id: userId, ...values }).select().single()
      }
      if (result.error) throw new Error(result.error.message)
      if (!result.data) throw new Error('Your profile was not found or your picture changed in another session.')
      let warning = ''
      if (profile?.avatar_path && profile.avatar_path !== avatarPath) {
        try {
          const { error: removeError } = await supabase.storage.from('traveler-avatars').remove([profile.avatar_path])
          if (removeError) throw new Error(removeError.message)
        } catch (caught) {
          warning = `Profile saved, but the previous picture could not be removed from storage: ${message(caught)}`
        }
      }
      onSaved(result.data, warning)
    } catch (caught) {
      setError(`Could not confirm your profile was saved: ${message(caught)}. Refresh to check before trying again.`)
    } finally {
      setBusy(false)
      onBusyChange?.(false)
    }
  }

  return <section className="trip-form-panel" aria-labelledby="profile-title">
    <p className="eyebrow">Your traveler profile</p>
    <h2 className="serif" id="profile-title">{mode === 'name' ? 'Edit your name.' : mode === 'photo' ? 'Edit your picture.' : profile?.profile_complete ? 'Edit your profile.' : 'Tell us your name.'}</h2>
    <p className="auth-description">Your name and optional picture are visible to everyone when you have a public trip. Original picture metadata may also be visible.</p>
    <form className="auth-form" onSubmit={save}>
      {mode !== 'photo' && <label>Your name <input name="display_name" maxLength={80} defaultValue={profile && (profile.profile_complete || mode === 'name') ? profile.display_name : ''} autoFocus={mode === 'name'} required disabled={busy} /></label>}
      {mode !== 'name' && <label>Profile picture <span className="field-hint">Optional · JPEG, PNG, or WebP up to 5 MB</span><input name="avatar" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} /></label>}
      {mode !== 'name' && profile?.avatar_path && <label className="checkbox-label"><input name="remove_avatar" type="checkbox" disabled={busy} /> Remove current picture</label>}
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      <div className="trip-form-actions">
        <button className="button" type="submit" disabled={busy}>{busy ? 'Saving…' : mode === 'name' ? 'Save name' : mode === 'photo' ? 'Save picture' : 'Save profile'}</button>
        {onCancel && <button className="trip-action" type="button" onClick={onCancel} disabled={busy}>Cancel</button>}
      </div>
    </form>
  </section>
}
