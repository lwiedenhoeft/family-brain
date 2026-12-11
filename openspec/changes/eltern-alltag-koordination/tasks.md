# Tasks

## 1. Optionale Partner-Termin-Einladung (Google Calendar & Einstellungen)

- [ ] 1.1 `profileEmails: { a: string; b: string }` in `src/shared/settings.ts` ergänzen und im strengen `settings:update`-Schema (`src/main/index.ts`) auf leer oder gültiges E-Mail-Format prüfen; Unit-Tests für Validierung und Datenschutz-Invariante (E-Mails erscheinen nie im Chat-Kontext oder in `telemetry.ts`).
- [ ] 1.2 `src/main/google/calendar.ts` (`createEvent`) um optionale `attendees` (`sendUpdates: 'all'`) erweitern; `actions:confirm` akzeptiert ausschließlich symbolische `inviteProfiles?: ('a' | 'b')[]` und löst Adressen rein im Main-Prozess auf; Unit-Tests.
- [ ] 1.3 Optionale E-Mail-Felder in der Einstellungskarte „Erscheinungsbild & Familie“ (`settings-page.tsx`) und optionale, standardmäßig deaktivierte Checkbox „Auch <Name> per Termin-Einladung informieren“ auf Kalender-Action-Cards (`action-card.tsx`).
- [ ] 1.4 `site/datenschutz.html` Abschnitt 4 („Google Kalender“) um den optionalen Versand von Termin-Einladungen an die lokal hinterlegte Partner-E-Mail präzisieren.

## 2. Zuständigkeitsbereiche („Light Fair Play“) & Arbeits-Ausnahmen

- [ ] 2.1 Kleinen Parser für `## Zuständigkeiten` aus `familienkompass.md` bauen (`src/main/vault/domains.ts`) + Unit-Tests; kompakten Auszug (max. 1.500 Zeichen) in `systemPrompt` (`src/main/chat/index.ts`) einbinden.
- [ ] 2.2 `resources/prompts/chief-of-staff.md` um zwei prägnante Regeln ergänzen: (a) Zuständigkeitsbereiche als Standard bei `aufgabe_anlegen`, wenn keine Person genannt wurde; (b) Arbeits-/Schicht-Ausnahmen gegen Familienkompass und Kalender auf Hol-/Bring-Lücken prüfen. Unit-Tests.
- [ ] 2.3 Ruhige Karte „Wer kümmert sich um was?“ im Aufgaben-Spiegel (`tasks-page.tsx`) ergänzen (ohne Punkte/Wertung, mit direktem Link zum Familienkompass).

## 3. Eltern-Gruppenchat-Rauschfilter

- [ ] 3.1 Skill `resources/prompts/skills/gruppenchat-filter.md` anlegen und per `ChatMode.skill = 'gruppenchat'` in `src/main/chat/index.ts` einbinden (inkl. Familienkompass-Kontext, harter Längenbegrenzung 24.000 Zeichen und zwingendem `external: true`). Unit-Tests inkl. Prompt-Injection-Schutz bei aktivem Auto-Approve.
- [ ] 3.2 Schnell-Einstieg „Gruppenchat filtern“ in `src/renderer/src/features/chat.tsx` umsetzen (einfaches Einfüge-Panel → sendet als extern markierte Nachricht mit Gruppenchat-Skill).

## 4. Geführter „Sonntags-Sync“ (10-Minuten-Wochenabgleich)

- [ ] 4.1 `src/renderer/src/features/sunday-sync-dialog.tsx`: ruhiger 4-Schritte-Abgleich (1. Engpässe & Termine, 2. Aufgaben direkt zuweisen/verschieben/abhaken, 3. volle Abende & optional Essensplan, 4. Vorlauf-Hinweise & Abschluss mit optionalem Briefing-„Gelesen“).
- [ ] 4.2 Einstieg „Woche gemeinsam durchgehen“ auf `src/renderer/src/features/briefing-card.tsx` anbinden.

## 5. E2E-Tests & Abschlussprüfung

- [ ] 5.1 E2E-Tests (`e2e/`) für Sonntags-Sync-Durchlauf, Gruppenchat-Filter (inkl. erzwungener Action-Card bei Auto-Approve), Zuständigkeits-Anzeige und optionale Partner-Einladung auf Kalender-Action-Card; `npm run typecheck`, `npm test`, `npm run test:e2e`.
