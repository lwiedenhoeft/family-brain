/** Shown before mobile access is turned on; the family's consent rests on exactly this text. */
export const MOBILE_CONSENT = [
  'Family Brain legt in Ihrem eigenen Notion-Konto die Datenbank „Family Brain – Aufgaben“ an und hält sie mit Ihren Aufgaben aktuell.',
  'Übertragen werden nur: Titel, Fälligkeit, Zuständigkeit, Erledigt und die Wiederholung als Text. Notizen, Uploads, Termine und Chats bleiben auf diesem Rechner.',
  'Notion speichert diese Daten in den USA. Claude oder ChatGPT lesen und ändern sie unterwegs über ihren Notion-Connector mit Ihrem Notion-Login.',
  'Unterwegs fragt die Chat-App selbst, bevor sie etwas ändert. Erlauben Sie Schreibzugriffe dort nicht dauerhaft.',
  'Sie können den mobilen Zugriff jederzeit beenden und die Kopie in Notion entfernen.'
] as const

export type SyncField = 'title' | 'due' | 'assignee' | 'done'

export type SyncNotice =
  | { kind: 'invalid'; title: string; reason: string }
  | { kind: 'conflict'; title: string; field: SyncField; kept: 'desktop' | 'notion'; desktop: string; notion: string }

export type MobileProblem = 'reauth' | 'schema' | 'unavailable'

export type MobileStatus =
  | { state: 'off' }
  | { state: 'on'; lastSync: string | null; running: boolean; notices: SyncNotice[]; problem: MobileProblem | null }

export type MobileSetupResult = { ok: true } | { ok: false; reason: 'cancelled' | 'timeout' | 'failed' | 'encryption-unavailable' }
