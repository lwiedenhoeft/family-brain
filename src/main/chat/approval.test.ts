import { expect, test } from 'vitest'
import { decideApproval } from './approval'

test.each([
  [false, true, false, 'auto'],
  [false, false, false, 'ask'],
  [false, true, true, 'ask'],
  [true, true, false, 'ask'],
  [true, false, true, 'ask'],
  [true, true, true, 'ask']
] as const)('external=%s autoApprove=%s upload=%s → %s', (external, autoApproveLocal, conversationHasUpload, expected) => {
  expect(decideApproval({ external, autoApproveLocal, conversationHasUpload })).toBe(expected)
})
