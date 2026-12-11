import { Alert, AlertDescription, AlertTitle } from '@renderer/components/ui/alert'
import { TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'

export function SyncFolderWarning(): React.JSX.Element | null {
  const [folder, setFolder] = useState<string | null>(null)
  useEffect(() => {
    void window.api.dataFolderWarning().then(setFolder)
  }, [])
  if (!folder) return null
  return (
    <Alert variant="warning">
      <TriangleAlert />
      <AlertTitle>Datenordner liegt in einem Sync-Ordner</AlertTitle>
      <AlertDescription>
        Die Daten von Family Brain liegen im Ordner „{folder}“. Sync-Programme können die Datenbank
        beschädigen, wenn sie Dateien kopieren, während die App schreibt. Die App funktioniert
        trotzdem; sichern Sie Ihre Daten regelmäßig.
      </AlertDescription>
    </Alert>
  )
}
