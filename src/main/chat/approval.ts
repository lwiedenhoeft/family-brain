export interface ApprovalInput {
  external: boolean
  autoApproveLocal: boolean
  /** Any upload anywhere in the conversation, not just the last message: an old attachment can steer a later turn. */
  conversationHasUpload: boolean
}

export function decideApproval({ external, autoApproveLocal, conversationHasUpload }: ApprovalInput): 'auto' | 'ask' {
  return !external && autoApproveLocal && !conversationHasUpload ? 'auto' : 'ask'
}
