import { useCallback, useRef, useState } from 'react'
import { ConfirmDialog, type ConfirmOptions } from './confirm-dialog'

/** Promise-based replacement for `window.confirm`: render `dialog`, then `await ask({...})`. */
export function useConfirm(): {
  dialog: React.JSX.Element
  ask: (options: ConfirmOptions) => Promise<boolean>
} {
  const [options, setOptions] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<((v: boolean) => void) | undefined>(undefined)

  const ask = useCallback((o: ConfirmOptions): Promise<boolean> => {
    resolver.current?.(false)
    setOptions(o)
    return new Promise((resolve) => (resolver.current = resolve))
  }, [])

  const answer = (confirmed: boolean): void => {
    resolver.current?.(confirmed)
    resolver.current = undefined
    setOptions(null)
  }

  const dialog = (
    <ConfirmDialog open={options !== null} options={options ?? { title: '' }} onAnswer={answer} />
  )
  return { dialog, ask }
}
