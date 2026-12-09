# Design

## Context

Baut auf `chat-und-freigaben` (Aktionen, `external`-Flag) und dem Geheimnis-Speicher auf. Motivation: siehe `proposal.md`. Die Spec `onboarding` stammt aus `einrichtung-und-llm`, das noch nicht archiviert ist; die MODIFIED-Delta setzt dessen Archivierung voraus.

## Goals / Non-Goals

**Goals:** OAuth-Ablauf und Kalenderzugriff hinter kleinen Schnittstellen, damit Tests ohne Google laufen.

**Non-Goals:** Sync oder Cache von Terminen (jede Anzeige fragt Google), Push-Benachrichtigungen.

## Decisions

### OAuth: Loopback + PKCE mit `google-auth-library`
1. Main startet einen HTTP-Server auf `127.0.0.1:0` (zufälliger Port), erzeugt `state` (zufällig) und PKCE-Paar (`generateCodeVerifierAsync`).
2. Auth-URL mit `access_type=offline`, `prompt=consent` (sonst kein Refresh-Token bei erneuter Anmeldung), Scopes: `openid`, `email`, `calendar.calendarlist.readonly`, `calendar.events`.
3. URL öffnet per `shell.openExternal` (Nutzer hat geklickt; kein Bestätigungsdialog nötig).
4. Server akzeptiert genau einen Aufruf auf `/callback`; `state` falsch → 400 und Abbruch; `error` → Abbruch. Antwort: einfache deutsche HTML-Seite „Sie können dieses Fenster schließen“.
5. Code-Austausch mit Verifier; Refresh-Token + E-Mail (aus ID-Token) in den Geheimnis-Speicher; Server schließt. Zeitlimit 5 Minuten.
Client-ID/Secret kommen aus Build-Variablen; fehlen sie, ist der Kalender-Bereich deaktiviert mit Hinweis.

### Kalender-Schnittstelle
`CalendarApi = { listCalendars(), listEvents(calendarIds, from, to), createEvent(calendarId, draft) }`. Produktion: `@googleapis/calendar` mit `OAuth2Client`. Tests und E2E: In-Memory-Fake (`FAMILY_BRAIN_TEST_CALENDAR=1`, nur ungepackt). `invalid_grant` / 401 → `CalendarAuthError` → Meldung „Verbindung erneuern“.

### Termine
`EventView = { id, calendarId, title, start, end, allDay }`; Zeiten als ISO-Strings, ganztägig als Tag. Wochenansicht gruppiert im Renderer nach lokalem Tag.
Entwurf `EventDraft = { title, start, end?, allDay }`: ohne Ende 1 Stunde; Zeitzone = Systemzeitzone.

### Aktion `calendar.create`
Immer `external: true` ⇒ `decideApproval` liefert immer `ask`. Bestätigen ruft `createEvent` im gewählten Schreib-Kalender. Bearbeiten in der Card: Titel.

### Einstellungen
`calendars: { visible: string[]; writeTo: string | null }`. Nach der Anmeldung: Hauptkalender (`primary`) für beides.

## Risks / Trade-offs

- [Unverifizierte App: Google zeigt Warnung] → Erwartet bis zur Verifizierung; in der Anleitung erklärt.
- [Port-Konflikte] → Port 0 lässt das System einen freien Port wählen.
- [Zeitzonen] → Termine mit Uhrzeit als `dateTime` mit Offset, ganztägig als `date`; Darstellung über `Intl` in lokaler Zeit.
