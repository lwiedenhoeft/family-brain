import { encode } from 'uqr'

const QUIET = 4

/** One SVG path of 1×1 squares for the dark modules, with the 4-module quiet zone scanners expect. */
export function qrPath(text: string): { size: number; path: string } {
  const matrix = encode(text, { ecc: 'M', border: 0 }).data
  let path = ''
  matrix.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) path += `M${x + QUIET} ${y + QUIET}h1v1h-1z`
    })
  )
  return { size: matrix.length + QUIET * 2, path }
}
