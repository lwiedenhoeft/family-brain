import { BookOpen, LayoutDashboard, MessageSquare, Settings, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@renderer/components/ui/button'

type Section = 'dashboard' | 'chat' | 'wissen' | 'einstellungen'

const sections: { id: Section; label: string; icon: LucideIcon }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'wissen', label: 'Wissen', icon: BookOpen },
  { id: 'einstellungen', label: 'Einstellungen', icon: Settings }
]

export default function App(): React.JSX.Element {
  const [active, setActive] = useState<Section>('dashboard')
  const [version, setVersion] = useState('')

  useEffect(() => {
    void window.api.version().then(setVersion)
  }, [])

  const current = sections.find((s) => s.id === active)!

  return (
    <div className="flex h-screen">
      <nav aria-label="Hauptnavigation" className="flex w-56 flex-col gap-1 border-r p-3">
        <div className="mb-4 px-3 py-2 text-lg font-semibold">Family Brain</div>
        {sections.map(({ id, label, icon: Icon }) => (
          <Button
            key={id}
            variant={id === active ? 'secondary' : 'ghost'}
            className="justify-start"
            aria-current={id === active ? 'page' : undefined}
            onClick={() => setActive(id)}
          >
            <Icon />
            {label}
          </Button>
        ))}
        <div className="mt-auto px-3 text-xs text-muted-foreground">Version {version}</div>
      </nav>
      <main className="flex-1 p-8">
        <h1 className="text-2xl font-semibold">{current.label}</h1>
        <p className="mt-2 text-muted-foreground">Dieser Bereich ist noch in Arbeit.</p>
      </main>
    </div>
  )
}
