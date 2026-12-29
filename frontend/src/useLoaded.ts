import { useEffect, useState } from 'react'
import { api } from './api'

/** Loads `path`, and again when `version` grows. The last data stays until newer data arrives; `dataPath` says which path it is from. */
export function useLoaded<T>(path: string, version: number, load: (path: string) => Promise<T> = api): { data?: T; dataPath?: string; error: string; retry(): void } {
  const [loaded, setLoaded] = useState<{ data?: T; dataPath?: string; error: string }>({ error: '' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    // Set by the clean-up, so that an answer for an older path never replaces a newer one.
    let stale = false
    setLoaded(now => ({ ...now, error: '' }))
    load(path).then(
      data => { if (!stale) setLoaded({ data, dataPath: path, error: '' }) },
      (failure: Error) => { if (!stale) setLoaded(now => ({ ...now, error: failure.message })) })
    return () => { stale = true }
  }, [path, version, attempt])

  return { ...loaded, retry: () => setAttempt(now => now + 1) }
}
