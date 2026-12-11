import { encode } from 'uqr'
import { expect, test } from 'vitest'
import { qrPath } from './qr'

const URL = 'https://www.notion.so/family-brain-aufgaben-e2e'

test('the same text always gives the same picture', () => {
  expect(qrPath(URL)).toEqual(qrPath(URL))
  expect(qrPath(URL).path).not.toEqual(qrPath('https://claude.ai/settings/connectors').path)
})

test('every dark module and only those becomes a 1×1 square inside a 4-module quiet zone', () => {
  const { size, path } = qrPath(URL)
  const matrix = encode(URL, { ecc: 'M', border: 0 }).data
  expect(size).toBe(matrix.length + 8)
  const squares = path.match(/M\d+ \d+h1v1h-1z/g) ?? []
  expect(squares).toHaveLength(matrix.flat().filter(Boolean).length)
  // The first finder pattern starts at the quiet-zone corner.
  expect(path.startsWith('M4 4h1v1h-1z')).toBe(true)
  expect(path).toMatch(/^(M\d+ \d+h1v1h-1z)+$/)
})
