import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@renderer/components/ui/alert-dialog'

export interface ConfirmOptions {
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  /** Red primary button for actions that delete or overwrite. */
  destructive?: boolean
}

export function ConfirmDialog({
  open,
  options,
  onAnswer
}: {
  open: boolean
  options: ConfirmOptions
  onAnswer: (confirmed: boolean) => void
}): React.JSX.Element {
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && onAnswer(false)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{options.title}</AlertDialogTitle>
          {/* Radix warns without a description; an empty one keeps screen readers quiet. */}
          <AlertDialogDescription>{options.description ?? ''}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {/* Cancel gets the initial focus (Radix default): Enter never deletes by accident. */}
          <AlertDialogCancel>{options.cancelLabel ?? 'Abbrechen'}</AlertDialogCancel>
          <AlertDialogAction
            variant={options.destructive ? 'destructive' : 'default'}
            onClick={() => onAnswer(true)}
          >
            {options.confirmLabel ?? 'OK'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
