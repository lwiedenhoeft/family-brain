export interface ApprovalInput {
  external: boolean
  autoApproveLocal: boolean
  /** Uploads anywhere in the conversation or calendar events read this turn: external text can steer a later tool call. */
  hasExternalContent: boolean
}

export function decideApproval({
  external,
  autoApproveLocal,
  hasExternalContent
}: ApprovalInput): 'auto' | 'ask' {
  return !external && autoApproveLocal && !hasExternalContent ? 'auto' : 'ask'
}
