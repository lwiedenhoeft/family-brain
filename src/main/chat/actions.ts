import { randomUUID } from 'node:crypto'
import type {
  ActionPayload,
  ActionProposal,
  ActionView,
  BulkConfirmResult,
  NotePayload
} from '../../shared/chat'
import type { TaskDraft } from '../../shared/tasks'
import type { TaskStore } from '../tasks'
import type { EventDraft } from '../../shared/calendar'
import type { Vault } from '../vault'

export class ActionError extends Error {}

/** The note changed after the proposal was made; confirming would overwrite that change. */
export class StaleActionError extends ActionError {}

export interface ActionTargets {
  tasks?: TaskStore
  /** Writes an event to the family's chosen calendar. */
  createEvent?: (draft: EventDraft) => Promise<unknown>
  /** Called after an action carrying a tag was applied (e.g. `rampup:2` marks a ramp-up module done). */
  onApplied?: (tag: string) => void
}

export function createActionRegistry(vault: Vault, targets: ActionTargets = {}) {
  const { tasks } = targets
  // Volatile on purpose: like the chat, pending proposals die with the app.
  const actions = new Map<string, ActionView>()
  // Note content at proposal time, to detect edits made in between.
  const baselines = new Map<string, string>()
  const tags = new Map<string, string>()
  // A calendar write awaits the network; a second click or a discard meanwhile must not act on it again.
  const inFlight = new Set<string>()

  async function apply(action: ActionView): Promise<void> {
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
      case 'calendar.create':
        if (!targets.createEvent) throw new ActionError('Calendar is not connected')
        await targets.createEvent(action.payload)
        break
    }
  }

  // An edit may change the content, never which note is written.
  function merge(action: ActionView, edited: ActionPayload): ActionView {
    if (action.kind === 'task.create')
      return { ...action, payload: { ...action.payload, ...(edited as TaskDraft) } }
    if (action.kind === 'calendar.create')
      return { ...action, payload: { ...action.payload, title: (edited as EventDraft).title } }
    return {
      ...action,
      payload: { target: action.payload.target, content: (edited as NotePayload).content }
    }
  }

  function take(id: string): ActionView {
    const action = actions.get(id)
    if (!action) throw new ActionError(`Unknown action ${id}`)
    if (action.status !== 'pending')
      throw new ActionError(`Action ${id} is already ${action.status}`)
    if (inFlight.has(id)) throw new ActionError(`Action ${id} is being applied`)
    return action
  }

  return {
    async propose(
      proposal: ActionProposal,
      summary: string,
      opts: { external: boolean; auto: boolean; tag?: string }
    ): Promise<ActionView> {
      if (opts.auto && (opts.external || proposal.kind === 'calendar.create'))
        throw new ActionError('Outbound actions always need confirmation')
      const action = {
        ...proposal,
        id: randomUUID(),
        summary,
        external: opts.external,
        status: 'pending'
      } as ActionView
      actions.set(action.id, action)
      if (opts.tag) tags.set(action.id, opts.tag)
      if (proposal.kind === 'vault.write')
        baselines.set(action.id, vault.read(proposal.payload.target))
      if (opts.auto) {
        await apply(action)
        action.status = 'auto-applied'
      }
      return { ...action }
    },

    async confirm(id: string, edited?: ActionPayload): Promise<ActionView> {
      const action = take(id)
      const baseline = baselines.get(id)
      if (
        action.kind === 'vault.write' &&
        baseline !== undefined &&
        vault.read(action.payload.target) !== baseline
      ) {
        throw new StaleActionError(
          `Note ${action.payload.target} changed since action ${id} was proposed`
        )
      }
      const final = edited ? merge(action, edited) : action
      inFlight.add(id)
      try {
        await apply(final)
      } finally {
        inFlight.delete(id)
      }
      const done = { ...final, status: 'applied' } as ActionView
      actions.set(id, done)
      const tag = tags.get(id)
      if (tag) targets.onApplied?.(tag)
      return { ...done }
    },

    /**
     * The bundle button: one confirm after the other, so a failure (stale note, Google down) stays on
     * its own card and the rest still go through. Never part of auto-approve; the family clicked it.
     */
    async confirmAll(ids: string[]): Promise<BulkConfirmResult[]> {
      const results: BulkConfirmResult[] = []
      for (const id of ids) {
        try {
          results.push({ id, ok: true, action: await this.confirm(id) })
        } catch (error) {
          results.push({
            id,
            ok: false,
            error: error instanceof Error ? error.message : String(error)
          })
        }
      }
      return results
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
