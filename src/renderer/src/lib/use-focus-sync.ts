import { useEffect } from 'react'

/** Re-reads after the window regains focus and phone changes from Notion are in. */
export function useFocusSync(refresh: () => Promise<void> | void): void {
  useEffect(() => {
    const onFocus = (): void => void window.api.mobile.syncIfStale().then(refresh, () => undefined)
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [refresh])
}
