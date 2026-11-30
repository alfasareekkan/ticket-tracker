import { useEffect, useEffectEvent, useState } from 'react'
import { errorMessage } from '../api/ticketsApi'

interface Result<T> {
  key: string
  data: T | null
  error: string | null
}

// Re-runs `load` whenever `key` changes and aborts the previous request, so a slow
// older response can never overwrite a newer one. Previous data stays visible while
// the next request is in flight.
export function useFetch<T>(key: string, load: (signal: AbortSignal) => Promise<T>) {
  const [result, setResult] = useState<Result<T>>()
  const run = useEffectEvent(load)

  useEffect(() => {
    const controller = new AbortController()

    run(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key, data, error: null })
      })
      .catch((e: unknown) => {
        if (!controller.signal.aborted) {
          setResult((previous) => ({ key, data: previous?.data ?? null, error: errorMessage(e) }))
        }
      })

    return () => controller.abort()
  }, [key])

  // Lets callers update the shown data immediately (optimistic updates) before a refetch.
  const mutate = (update: (data: T) => T) =>
    setResult((previous) => (previous?.data ? { ...previous, data: update(previous.data) } : previous))

  const isCurrent = result?.key === key
  return {
    data: result?.data ?? null,
    error: isCurrent ? result.error : null,
    loading: !isCurrent,
    mutate,
  }
}
