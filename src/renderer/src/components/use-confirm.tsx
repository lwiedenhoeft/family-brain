import { useCallback, useEffect, useRef, useState } from 'react'
import { ConfirmDialog, type ConfirmOptions } from './confirm-dialog'

/** Promise-based replacement for `window.confirm`: render `dialog`, then `await ask({...})`. */
export function useConfirm(): {
  dialog: React.JSX.Element
  ask: (options: ConfirmOptions) => Promise<boolean>
} {
  // Options outlive `open`: the close animation must keep showing the same title and button colour.
  const [options, setOptions] = useState<ConfirmOptions>({ title: '' })
  const [open, setOpen] = useState(false)
  const resolver = useRef<((v: boolean) => void) | undefined>(undefined)

  const settle = (confirmed: boolean): void => {
    resolver.current?.(confirmed)
    resolver.current = undefined
  }

  // A host that unmounts mid-question (e.g. page switch) must not leave the caller waiting forever.
  useEffect(() => () => settle(false), [])

  const ask = useCallback((o: ConfirmOptions): Promise<boolean> => {
    settle(false)
    setOptions(o)
    setOpen(true)
    return new Promise((resolve) => (resolver.current = resolve))
  }, [])

  const answer = (confirmed: boolean): void => {
    settle(confirmed)
    setOpen(false)
  }

  return { dialog: <ConfirmDialog open={open} options={options} onAnswer={answer} />, ask }
}
