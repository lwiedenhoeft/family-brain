import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@renderer/components/ui/select'
import type { ProfileId, Settings } from '../../../shared/settings'

export function ProfileSelect({ settings, onChange }: { settings: Settings; onChange: (s: Settings) => void }): React.JSX.Element {
  return (
    <Select
      value={settings.activeProfile}
      onValueChange={async (v) => onChange(await window.api.settings.update({ activeProfile: v as ProfileId }))}
    >
      <SelectTrigger aria-label="Wer schreibt?" className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="a">{settings.profiles.a}</SelectItem>
        <SelectItem value="b">{settings.profiles.b}</SelectItem>
        <SelectItem value="shared">Gemeinsam</SelectItem>
      </SelectContent>
    </Select>
  )
}
