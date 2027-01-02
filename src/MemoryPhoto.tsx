import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export default function MemoryPhoto({ path, caption }: { path: string; caption: string }) {
  const [imageUrl, setImageUrl] = useState('')
  const [imageError, setImageError] = useState('')

  useEffect(() => {
    let active = true
    let objectUrl = ''
    setImageUrl('')
    setImageError('')
    async function loadPhoto() {
      if (!supabase) {
        setImageError('Photo storage is unavailable.')
        return
      }
      try {
        const { data, error } = await supabase.storage.from('trip-photos').download(path)
        if (error) throw new Error(error.message)
        if (active) {
          objectUrl = URL.createObjectURL(data)
          setImageUrl(objectUrl)
        }
      } catch {
        if (active) setImageError('Photo unavailable. It may have been removed or could not be loaded.')
      }
    }
    void loadPhoto()
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [path])

  return imageUrl ? <img className="memory-photo" src={imageUrl} alt={caption || 'Travel memory'} onError={() => { setImageError('This photo could not be displayed.'); setImageUrl('') }} /> : (
    <div className="memory-photo-placeholder" role={imageError ? 'alert' : 'status'}>{imageError || 'Loading photo…'}</div>
  )
}
