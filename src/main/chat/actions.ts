import { randomUUID } from 'node:crypto'
import type { ActionKind, ActionPayload, ActionView } from '../../shared/chat'
import type { Vault } from '../vault'

export class ActionError extends Error {}

/** The note changed after the proposal was made; confirming would overwrite that change. */
export class StaleActionError extends ActionError {}

export function createActionRegistry(vault: Vault) {
  // Volatile on purpose: like the chat, pending proposals die with the app.
  const actions = new Map<string, ActionView>()
  // Note content at proposal time, to detect edits made in between.
  const baselines = new Map<string, string>()

  function apply(action: ActionView, payload: ActionPayload): void {
    if (action.kind === 'vault.create') {
      const id = vault.create(payload.target, 'llm')
      vault.write(id, payload.content, 'llm')
    } else {
      vault.write(payload.target, payload.content, 'llm')
    }
  }

  function take(id: string): ActionView {
    const action = actions.get(id)
    if (!action) throw new ActionError(`Unknown action ${id}`)
    if (action.status !== 'pending') throw new ActionError(`Action ${id} is already ${action.status}`)
    return action
  }

  return {
    propose(kind: ActionKind, summary: string, payload: ActionPayload, opts: { external: boolean; auto: boolean }): ActionView {
      const action: ActionView = { id: randomUUID(), kind, summary, payload, external: opts.external, status: 'pending' }
      actions.set(action.id, action)
      if (kind === 'vault.write') baselines.set(action.id, vault.read(payload.target))
      if (opts.auto) {
        apply(action, payload)
        action.status = 'auto-applied'
      }
      return { ...action }
    },

    confirm(id: string, edited?: ActionPayload): ActionView {
      const action = take(id)
      const baseline = baselines.get(id)
      if (baseline !== undefined && vault.read(action.payload.target) !== baseline) {
        throw new StaleActionError(`Note ${action.payload.target} changed since action ${id} was proposed`)
      }
      // An edit may change the content, never the target.
      const payload = edited ? { target: action.payload.target, content: edited.content } : action.payload
      apply(action, payload)
      action.payload = payload
      action.status = 'applied'
      return { ...action }
    },

    get: (id: string): ActionView | undefined => {
      const action = actions.get(id)
      return action && { ...action }
    },

    discard(id: string): ActionView {
      const action = take(id)
      action.status = 'discarded'
      return { ...action }
    }
  }
}

export type ActionRegistry = ReturnType<typeof createActionRegistry>
