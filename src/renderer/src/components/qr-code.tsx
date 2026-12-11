import { useMemo } from 'react'
import { qrPath } from '@renderer/lib/qr'

/**
 * Rendered locally: the address never goes to a QR web service. Always dark on white, also in dark mode,
 * because phone cameras read inverted codes poorly.
 */
export function QrCode({ value, label }: { value: string; label: string }): React.JSX.Element {
  const { size, path } = useMemo(() => qrPath(value), [value])
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className="size-40 rounded-xl bg-white"
    >
      <path d={path} fill="#1f2421" />
    </svg>
  )
}
