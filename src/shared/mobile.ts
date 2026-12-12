/** Shown before mobile access is turned on; the family's consent rests on exactly this text. */
export const MOBILE_CONSENT = [
  'Family Brain legt in Ihrem eigenen Notion-Konto die Datenbank „Family Brain – Aufgaben“ an und hält sie mit Ihren Aufgaben aktuell.',
  'Übertragen werden nur: Titel, Fälligkeit, Zuständigkeit, Erledigt und die Wiederholung als Text. Notizen, Uploads, Termine und Chats bleiben auf diesem Rechner.',
  'Notion speichert diese Daten in den USA. Claude oder ChatGPT lesen und ändern sie unterwegs über ihren Notion-Connector mit Ihrem Notion-Login.',
  'Unterwegs fragt die Chat-App selbst, bevor sie etwas ändert. Erlauben Sie Schreibzugriffe dort nicht dauerhaft.',
  'Sie können den mobilen Zugriff jederzeit beenden und die Kopie in Notion entfernen.'
] as const

/** How Notion shows tasks for both parents. */
export const SHARED_NAME = 'Gemeinsam'

/** Destinations the setup guide may open; main maps each to a fixed address. */
export type MobileLink = 'notion-signup' | 'claude' | 'chatgpt' | 'gemini' | 'database'

/** Ready-to-paste instruction for a Claude/ChatGPT project on the phone. */
export function buildMobilePrompt(profiles: { a: string; b: string }): string {
  const a = profiles.a.trim()
  const b = profiles.b.trim()
  return [
    'Du hilfst unserer Familie mit den Aufgaben in der Notion-Datenbank „Family Brain – Aufgaben“.',
    `Die Spalte „Zuständig“ kennt nur „${a}“, „${b}“ und „${SHARED_NAME}“ (für beide).`,
    'Neue Aufgaben bekommen einen Titel, eine Zuständigkeit und, wenn genannt, ein Fälligkeitsdatum. Die Spalten „FB-ID“ und „Wiederholung“ nie ändern.',
    'Frag vor jeder Änderung an der Datenbank kurz nach und warte auf mein Okay.'
  ].join('\n')
}

/** Notion tells parents apart by name only, and its choice list cannot hold commas. */
export function validProfileNames(p: { a: string; b: string }): boolean {
  const a = p.a.trim()
  const b = p.b.trim()
  // eslint-disable-next-line no-control-regex
  return a !== '' && b !== '' && a !== b && ![a, b].includes(SHARED_NAME) && !/[,\u0000-\u001f]/.test(a + b)
}

export type SyncField = 'title' | 'due' | 'assignee' | 'done'

export type SyncNotice =
  | { kind: 'invalid'; title: string; reason: string }
  | { kind: 'conflict'; title: string; field: SyncField; kept: 'desktop' | 'notion'; desktop: string; notion: string }

export type MobileProblem = 'reauth' | 'schema' | 'format' | 'too-many' | 'unavailable'

/** `settingUp`: a Notion login is waiting in the browser. */
export type MobileStatus =
  | { state: 'off'; settingUp: boolean }
  | { state: 'on'; lastSync: string | null; running: boolean; settingUp: boolean; notices: SyncNotice[]; problem: MobileProblem | null }

export interface MobileStopResult {
  copyRemoved: boolean
}

export type MobileSetupResult = { ok: true } | { ok: false; reason: 'cancelled' | 'timeout' | 'failed' | 'encryption-unavailable' }
