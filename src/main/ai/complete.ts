import { streamText, type ToolSet } from 'ai'

/**
 * Runs a (multi-step) model call and resolves with the final text. Always streams: the ChatGPT
 * plan route accepts only streaming requests, and key providers return the same result.
 * Rejects with the provider's own error so error classification keeps working.
 */
export async function completeText<T extends ToolSet>(
  options: Parameters<typeof streamText<T>>[0]
): Promise<string> {
  let failure: unknown
  // streamText reports provider errors only here; awaiting the result yields a generic "no output" error instead.
  const result = streamText<T>({ ...options, onError: ({ error }) => void (failure ??= error) })
  let text: string
  try {
    text = await result.text
  } catch (error) {
    throw failure ?? error
  }
  // A failure after partial output must not pass as a complete answer.
  if (failure) throw failure
  return text
}
