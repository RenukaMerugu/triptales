import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { TravelerProfile } from './database.types'
import ProfileForm from './ProfileForm'
import ProfilePhoto from './ProfilePhoto'

type Props = {
  name: string
  avatarPath: string | null
  travelerId: string
  variant: 'list' | 'page' | 'dashboard'
  ownProfile: TravelerProfile | null
  onProfileSaved: (profile: TravelerProfile) => void
}

export default function TravelerIdentity({ name, avatarPath, travelerId, variant, ownProfile, onProfileSaved }: Props) {
  const [panel, setPanel] = useState<'photo' | 'edit-photo' | 'edit-name' | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [warning, setWarning] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const editable = ownProfile?.public_id === travelerId
  const displayName = editable ? ownProfile.display_name : name
  const displayPhoto = editable ? ownProfile.avatar_path : avatarPath

  useEffect(() => {
    const dialog = dialogRef.current
    if (!panel || !dialog) return
    if (!dialog.open) dialog.showModal()
    const focusTarget = panel === 'edit-name' ? 'input[name="display_name"]'
      : panel === 'edit-photo' ? 'input[name="avatar"]' : '.box-close'
    dialog.querySelector<HTMLElement>(focusTarget)?.focus()
  }, [panel])

  useEffect(() => {
    if (!editable && (panel === 'edit-name' || panel === 'edit-photo')) {
      dialogRef.current?.close()
      setPanel(null)
    }
  }, [editable, panel])

  function close() {
    dialogRef.current?.close()
    setPanel(null)
  }

  return <>
    <div className="traveler-heading">
      <button className="profile-photo-button" type="button" aria-label={`View ${displayName}'s profile picture`} onClick={() => setPanel('photo')}>
        <ProfilePhoto path={displayPhoto} name={displayName} />
      </button>
      {variant === 'list' ? <h3 className="serif"><Link to={`/travelers/${travelerId}`}>{displayName}'s trips</Link></h3>
        : variant === 'page' ? <h1 className="serif">{displayName}'s trips<span className="logo-dot">.</span></h1>
          : <span>{displayName}</span>}
      {editable && <button className="profile-edit-icon" type="button" aria-label="Edit your name" title="Edit your name" onClick={() => setPanel('edit-name')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-.8L19 8.2 15.8 5 4.8 16zM14.8 6l3.2 3.2M4 20l.8-4" /></svg>
      </button>}
    </div>
    {notice && <p className="form-message form-success" role="status">{notice}</p>}
    {warning && <p className="form-message form-error" role="alert">{warning}</p>}
    {panel && <dialog ref={dialogRef} className="profile-dialog" aria-labelledby={titleId} onClose={() => setPanel(null)} onCancel={event => { if (busy) event.preventDefault() }} onKeyDown={event => {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (!busy) close()
      }
    }}>
      <button className="box-close" type="button" aria-label="Close profile dialog" onClick={close} disabled={busy}>×</button>
      <h2 className="serif" id={titleId}>{panel === 'edit-name' ? 'Your name' : `${displayName}'s profile picture`}</h2>
      {panel !== 'edit-name' && <ProfilePhoto path={displayPhoto} name={displayName} large />}
      {panel === 'photo' && editable && <div className="map-actions"><button className="trip-action" type="button" onClick={() => setPanel('edit-photo')}>Edit picture</button></div>}
      {editable && (panel === 'edit-name' || panel === 'edit-photo') && <ProfileForm
        userId={ownProfile.user_id}
        profile={ownProfile}
        mode={panel === 'edit-name' ? 'name' : 'photo'}
        onBusyChange={setBusy}
        onSaved={(saved, message) => {
          onProfileSaved(saved)
          setWarning(message)
          setNotice(message ? '' : 'Your profile was updated.')
          close()
        }}
        onCancel={() => panel === 'edit-photo' ? setPanel('photo') : close()}
      />}
    </dialog>}
  </>
}
