import { expect, test } from 'vitest'
import { decideApproval } from './approval'

test.each([
  [false, true, false, 'auto'],
  [false, false, false, 'ask'],
  [false, true, true, 'ask'],
  [true, true, false, 'ask'],
  [true, false, true, 'ask'],
  [true, true, true, 'ask']
] as const)(
  'external=%s autoApprove=%s externalContent=%s → %s',
  (external, autoApproveLocal, hasExternalContent, expected) => {
    expect(decideApproval({ external, autoApproveLocal, hasExternalContent })).toBe(expected)
  }
)
