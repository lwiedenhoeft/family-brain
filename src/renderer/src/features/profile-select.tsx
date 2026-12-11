import { cn } from '@renderer/lib/utils'
import type { ProfileId, Settings } from '../../../shared/settings'
import { tint } from './member-tint'

const WHO: ProfileId[] = ['a', 'b', 'shared']

/** Segmented pills instead of a dropdown: switching who writes is one click, and everyone stays visible. */
export function ProfileSelect({
  settings,
  onChange
}: {
  settings: Settings
  onChange: (s: Settings) => void
}): React.JSX.Element {
  const choose = async (who: ProfileId): Promise<void> =>
    onChange(await window.api.settings.update({ activeProfile: who }))
  const name = (who: ProfileId): string => (who === 'shared' ? 'Gemeinsam' : settings.profiles[who])

  return (
    <div
      role="radiogroup"
      aria-label="Wer schreibt?"
      className="flex items-center gap-1 rounded-full bg-muted p-1"
      onKeyDown={(e) => {
        // Arrow keys move the choice, as in a native radio group.
        const step =
          e.key === 'ArrowRight' || e.key === 'ArrowDown'
            ? 1
            : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
              ? -1
              : 0
        if (!step) return
        e.preventDefault()
        const next = WHO[(WHO.indexOf(settings.activeProfile) + step + WHO.length) % WHO.length]!
        void choose(next)
        e.currentTarget.querySelector<HTMLElement>(`[data-who="${next}"]`)?.focus()
      }}
    >
      {WHO.map((who) => {
        const active = settings.activeProfile === who
        return (
          <button
            key={who}
            type="button"
            role="radio"
            aria-checked={active}
            data-who={who}
            tabIndex={active ? 0 : -1}
            title={name(who)}
            onClick={() => !active && void choose(who)}
            className={cn(
              'flex max-w-36 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
              active
                ? cn('bg-card shadow-sm', tint[who].strong)
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <span
              aria-hidden
              className={cn(
                'size-2 shrink-0 rounded-full',
                active ? 'bg-current' : tint[who].soft,
                !active && 'ring-1 ring-inset ring-current/40'
              )}
            />
            <span className="truncate">{name(who)}</span>
          </button>
        )
      })}
    </div>
  )
}
