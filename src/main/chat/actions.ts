import { randomUUID } from 'node:crypto'
import type { ActionPayload, ActionProposal, ActionView, NotePayload } from '../../shared/chat'
import type { TaskDraft } from '../../shared/tasks'
import type { TaskStore } from '../tasks'
import type { Vault } from '../vault'

export class ActionError extends Error {}

/** The note changed after the proposal was made; confirming would overwrite that change. */
export class StaleActionError extends ActionError {}

export function createActionRegistry(vault: Vault, tasks?: TaskStore) {
  // Volatile on purpose: like the chat, pending proposals die with the app.
  const actions = new Map<string, ActionView>()
  // Note content at proposal time, to detect edits made in between.
  const baselines = new Map<string, string>()

  function apply(action: ActionView): void {
    switch (action.kind) {
      case 'vault.create': {
        const id = vault.create(action.payload.target, 'llm')
        vault.write(id, action.payload.content, 'llm')
        break
      }
      case 'vault.write':
        vault.write(action.payload.target, action.payload.content, 'llm')
        break
      case 'task.create':
        if (!tasks) throw new ActionError('Tasks are not available')
        tasks.create(action.payload)
        break
    }
  }

  // An edit may change the content, never which note is written.
  function merge(action: ActionView, edited: ActionPayload): ActionView {
    if (action.kind === 'task.create') return { ...action, payload: { ...action.payload, ...(edited as TaskDraft) } }
    return { ...action, payload: { target: action.payload.target, content: (edited as NotePayload).content } }
  }

  function take(id: string): ActionView {
    const action = actions.get(id)
    if (!action) throw new ActionError(`Unknown action ${id}`)
    if (action.status !== 'pending') throw new ActionError(`Action ${id} is already ${action.status}`)
    return action
  }

  return {
    propose(proposal: ActionProposal, summary: string, opts: { external: boolean; auto: boolean }): ActionView {
      const action = { ...proposal, id: randomUUID(), summary, external: opts.external, status: 'pending' } as ActionView
      actions.set(action.id, action)
      if (proposal.kind === 'vault.write') baselines.set(action.id, vault.read(proposal.payload.target))
      if (opts.auto) {
        apply(action)
        action.status = 'auto-applied'
      }
      return { ...action }
    },

    confirm(id: string, edited?: ActionPayload): ActionView {
      const action = take(id)
      const baseline = baselines.get(id)
      if (action.kind === 'vault.write' && baseline !== undefined && vault.read(action.payload.target) !== baseline) {
        throw new StaleActionError(`Note ${action.payload.target} changed since action ${id} was proposed`)
      }
      const final = edited ? merge(action, edited) : action
      apply(final)
      const done = { ...final, status: 'applied' } as ActionView
      actions.set(id, done)
      return { ...done }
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
