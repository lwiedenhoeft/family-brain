import {
  BookOpen,
  HeartHandshake,
  House,
  ListChecks,
  LayoutDashboard,
  MessageSquare,
  Settings as SettingsIcon,
  type LucideIcon
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTheme } from './lib/theme'
import { DISCARD_PROMPT } from '@renderer/components/discard-prompt'
import { useConfirm } from '@renderer/components/use-confirm'
import { Button } from '@renderer/components/ui/button'
import { cn } from '@renderer/lib/utils'
import type { Settings } from '../../shared/settings'
import { ChatPage, useChatSession } from './features/chat'
import { ATTACHMENT_PROMPT } from './features/attachments'
import { useFileDrop } from './lib/use-file-drop'
import { greeting } from '../../shared/greeting'
import { Dashboard } from './features/dashboard'
import { TasksPage } from './features/tasks-page'
import { KnowledgePage } from './features/knowledge'
import { Onboarding } from './features/onboarding'
import { RampupPage } from './features/rampup'
import { ProfileSelect } from './features/profile-select'
import { SettingsPage, type GroupId } from './features/settings-page'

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
  // Set only by a jump into the settings; a normal visit opens at the top.
  const [settingsFocus, setSettingsFocus] = useState<GroupId>()
  const chat = useChatSession()
  useTheme(settings?.theme)
  const { dialog, ask } = useConfirm()

  // From the dashboard a document opens the chat with a suggestion; the family still presses send.
  const takeFiles = async (files: File[]): Promise<void> => {
    if (active !== 'chat') setActive('chat')
    const taken = await chat.attach(files)
    if (taken && active !== 'chat') chat.setInput((cur) => (cur.trim() ? cur : ATTACHMENT_PROMPT))
  }
  const dropping = useFileDrop(
    !!settings?.onboardingDone && (active === 'dashboard' || active === 'chat'),
    (files) => void takeFiles(files)
  )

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
      {dialog}
      {dropping && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-3 z-50 grid place-items-center rounded-2xl border-2 border-dashed border-primary bg-primary/10"
        >
          <p className="rounded-xl bg-card px-5 py-3 font-medium text-primary shadow-sm">
            Zum Anhängen loslassen
          </p>
        </div>
      )}
      <nav
        aria-label="Hauptnavigation"
        className="flex w-24 shrink-0 flex-col items-center gap-1 border-r bg-sidebar py-4"
      >
        <span
          aria-hidden
          className="mb-4 grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground"
        >
          <House className="size-6" />
        </span>
        {sections.map(({ id, label, icon: Icon }) => (
          <Button
            key={id}
            variant="ghost"
            className={cn(
              'h-auto w-20 flex-col gap-1 rounded-xl px-1 py-2 text-[11px] font-semibold text-muted-foreground [&_svg:not([class*=size-])]:size-5',
              id === active && 'bg-accent text-primary hover:bg-accent hover:text-primary'
            )}
            aria-current={id === active ? 'page' : undefined}
            onClick={async () => {
              if (id === active || (unsaved && !(await ask(DISCARD_PROMPT)))) return
              setUnsaved(false)
              setSettingsFocus(undefined)
              setActive(id)
            }}
          >
            <Icon />
            {label}
          </Button>
        ))}
        <div className="mt-auto text-center text-[10px] text-muted-foreground">
          Version {version}
        </div>
      </nav>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b bg-card px-8">
          <Clock />
          <ProfileSelect settings={settings} onChange={setSettings} />
        </header>
        <main className="flex min-h-0 flex-1 flex-col overflow-auto px-8 py-6">
          <h1 className="mb-5 text-2xl">
            {active === 'dashboard' ? <Greeting settings={settings} /> : current.label}
          </h1>
          {active === 'einstellungen' ? (
            <SettingsPage settings={settings} onChange={setSettings} focus={settingsFocus} />
          ) : active === 'dashboard' ? (
            <Dashboard
              settings={settings}
              onOpenSettings={() => setActive('einstellungen')}
              onAsk={(text) => {
                chat.setQueued(text)
                setActive('chat')
              }}
              onFiles={(files) => void takeFiles(files)}
            />
          ) : active === 'aufgaben' ? (
            <TasksPage
              settings={settings}
              onSettings={setSettings}
              onOpenMobileSetup={() => {
                setSettingsFocus('kalender')
                setActive('einstellungen')
              }}
            />
          ) : active === 'chat' ? (
            <ChatPage
              session={chat}
              provider={settings.provider}
              onOpenSettings={() => setActive('einstellungen')}
            />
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
    </div>
  )
}

/** Ticks every 30 s; the app stays open in the tray overnight, so time-based text must not freeze. */
function useNow(): Date {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  return now
}

// Own component so the 30 s tick re-renders only the text, not the whole app.
function Greeting({ settings }: { settings: Settings }): React.JSX.Element {
  return <>{greeting(useNow(), settings)}</>
}

function Clock(): React.JSX.Element {
  const now = useNow()
  return (
    <div className="text-lg font-bold tabular-nums">
      {now.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
      <span className="mx-2 font-normal text-muted-foreground">|</span>
      <span className="font-semibold">
        {now.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}
      </span>
    </div>
  )
}
