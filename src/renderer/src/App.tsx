import { BookOpen, HeartHandshake, House, ListChecks, LayoutDashboard, MessageSquare, Settings as SettingsIcon, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@renderer/components/ui/button'
import { cn } from '@renderer/lib/utils'
import type { Settings } from '../../shared/settings'
import { ChatPage, useChatSession } from './features/chat'
import { Dashboard } from './features/dashboard'
import { TasksPage } from './features/tasks-page'
import { KnowledgePage } from './features/knowledge'
import { Onboarding } from './features/onboarding'
import { RampupPage } from './features/rampup'
import { ProfileSelect } from './features/profile-select'
import { SettingsPage } from './features/settings-page'

type Section = 'dashboard' | 'chat' | 'aufgaben' | 'wissen' | 'kennenlernen' | 'einstellungen'

const sections: { id: Section; label: string; icon: LucideIcon }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'aufgaben', label: 'Aufgaben', icon: ListChecks },
  { id: 'wissen', label: 'Wissen', icon: BookOpen },
  { id: 'kennenlernen', label: 'Kennenlernen', icon: HeartHandshake },
  { id: 'einstellungen', label: 'Einstellungen', icon: SettingsIcon }
]

export default function App(): React.JSX.Element | null {
  const [active, setActive] = useState<Section>('dashboard')
  const [version, setVersion] = useState('')
  const [settings, setSettings] = useState<Settings | null>(null)
  const [unsaved, setUnsaved] = useState(false)
  const chat = useChatSession()

  useEffect(() => {
    void window.api.version().then(setVersion)
    void window.api.settings.get().then(setSettings)
  }, [])

  if (!settings) return null
  if (!settings.onboardingDone) {
    return (
      <Onboarding
        settings={settings}
        onDone={() => {
          // First stop after setup: getting to know the family.
          setActive('kennenlernen')
          void window.api.settings.get().then(setSettings)
        }}
      />
    )
  }

  const current = sections.find((s) => s.id === active)!

  return (
    <div className="flex h-screen">
      <nav aria-label="Hauptnavigation" className="flex w-60 flex-col gap-1 bg-sidebar p-4">
        <div className="flex items-center gap-2.5 px-2 py-2">
          <span aria-hidden className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
            <House className="size-5" />
          </span>
          <span className="font-display text-xl font-semibold tracking-tight">Family Brain</span>
        </div>
        <div className="mt-2 mb-5 px-1">
          <ProfileSelect settings={settings} onChange={setSettings} />
        </div>
        {sections.map(({ id, label, icon: Icon }) => (
          <Button
            key={id}
            variant="ghost"
            className={cn('h-10 justify-start text-[15px]', id === active && 'sticky-note font-semibold hover:bg-note hover:text-note-foreground')}
            aria-current={id === active ? 'page' : undefined}
            onClick={() => {
              if (id === active || (unsaved && !window.confirm('Ungespeicherte Änderungen verwerfen?'))) return
              setUnsaved(false)
              setActive(id)
            }}
          >
            <Icon />
            {label}
          </Button>
        ))}
        <div className="mt-auto px-3 text-xs text-muted-foreground">Version {version}</div>
      </nav>
      <main className="flex flex-1 flex-col overflow-auto px-10 py-8">
        {active === 'dashboard' && (
          <p className="text-sm font-medium text-muted-foreground">
            {new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        )}
        <h1 className="mb-6 text-3xl">{current.label}</h1>
        {active === 'einstellungen' ? (
          <SettingsPage settings={settings} onChange={setSettings} />
        ) : active === 'dashboard' ? (
          <Dashboard settings={settings} onOpenSettings={() => setActive('einstellungen')} />
        ) : active === 'aufgaben' ? (
          <TasksPage settings={settings} />
        ) : active === 'chat' ? (
          <ChatPage session={chat} provider={settings.provider} onOpenSettings={() => setActive('einstellungen')} />
        ) : active === 'kennenlernen' ? (
          <RampupPage
            settings={settings}
            onOpenSettings={() => setActive('einstellungen')}
            onRefresh={() => void window.api.settings.get().then(setSettings)}
          />
        ) : active === 'wissen' ? (
          <KnowledgePage onDirtyChange={setUnsaved} />
        ) : (
          <p className="text-muted-foreground">Dieser Bereich ist noch in Arbeit.</p>
        )}
      </main>
    </div>
  )
}
