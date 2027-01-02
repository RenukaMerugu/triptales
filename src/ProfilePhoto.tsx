import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export default function ProfilePhoto({ path, name, large = false }: { path: string | null; name: string; large?: boolean }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState(false)

  useEffect(() => {
    let active = true
    let objectUrl = ''
    setUrl('')
    setError(false)
    if (path) {
      async function load() {
        if (!supabase || !path) {
          if (active) setError(true)
          return
        }
        try {
          const { data, error: downloadError } = await supabase.storage.from('traveler-avatars').download(path)
          if (downloadError) throw new Error(downloadError.message)
          if (active) {
            objectUrl = URL.createObjectURL(data)
            setUrl(objectUrl)
          }
        } catch {
          if (active) setError(true)
        }
      }
      void load()
    }
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [path])

  return url
    ? <img className={`profile-photo${large ? ' profile-photo-large' : ''}`} src={url} alt={`${name}'s profile`} onError={() => { setUrl(''); setError(true) }} />
    : <span className={`profile-photo profile-placeholder${large ? ' profile-photo-large' : ''}`} role="img" aria-label={error ? `${name}'s profile photo unavailable` : `${name}'s profile placeholder`}>{name.charAt(0).toUpperCase()}</span>
}
