import { BookOpen, HeartHandshake, ListChecks, LayoutDashboard, MessageSquare, Settings as SettingsIcon, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@renderer/components/ui/button'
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
      <nav aria-label="Hauptnavigation" className="flex w-56 flex-col gap-1 border-r p-3">
        <div className="px-3 py-2 text-lg font-semibold">Family Brain</div>
        <div className="mb-4 px-1">
          <ProfileSelect settings={settings} onChange={setSettings} />
        </div>
        {sections.map(({ id, label, icon: Icon }) => (
          <Button
            key={id}
            variant={id === active ? 'secondary' : 'ghost'}
            className="justify-start"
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
      <main className="flex-1 overflow-auto p-8">
        <h1 className="mb-6 text-2xl font-semibold">{current.label}</h1>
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
