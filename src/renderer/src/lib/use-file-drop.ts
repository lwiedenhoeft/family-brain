import { useEffect, useRef, useState } from 'react'

const hasFiles = (e: DragEvent): boolean => e.dataTransfer?.types.includes('Files') ?? false

/**
 * Files dragged onto the window go to `onFiles` while `enabled`; returns whether a file hovers.
 * Drops are always swallowed: Chromium would otherwise open the file in place of the app.
 */
export function useFileDrop(enabled: boolean, onFiles: (files: File[]) => void): boolean {
  const [hovering, setHovering] = useState(false)
  // The callback changes on every render of the caller; the listeners must not follow it.
  const handler = useRef(onFiles)
  useEffect(() => {
    handler.current = onFiles
  }, [onFiles])
  useEffect(() => {
    // enter/leave fire for every child element crossed; only the outermost pair counts.
    let depth = 0
    const enter = (e: DragEvent): void => {
      if (!hasFiles(e)) return
      e.preventDefault()
      depth++
      if (enabled) setHovering(true)
    }
    const over = (e: DragEvent): void => {
      if (!hasFiles(e)) return
      e.preventDefault()
      if (e.dataTransfer) e.dataTransfer.dropEffect = enabled ? 'copy' : 'none'
    }
    const leave = (e: DragEvent): void => {
      if (!hasFiles(e)) return
      depth = Math.max(0, depth - 1)
      if (depth === 0) setHovering(false)
    }
    const drop = (e: DragEvent): void => {
      e.preventDefault()
      depth = 0
      setHovering(false)
      const files = Array.from(e.dataTransfer?.files ?? [])
      if (enabled && files.length) handler.current(files)
    }
    window.addEventListener('dragenter', enter)
    window.addEventListener('dragover', over)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragenter', enter)
      window.removeEventListener('dragover', over)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', drop)
      setHovering(false)
    }
  }, [enabled])
  return hovering
}
