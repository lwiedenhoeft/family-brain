# Tasks

## 1. Backup

- [x] 1.1 Backup erzeugen (Online-Backup der DB, Geheimnisse geleert, Vault, Uploads, Manifest); verifiziert durch Unit-Test (ZIP enthält erwartete Einträge, keine Geheimnisse)
- [x] 1.2 Prüfen und Vormerken der Wiederherstellung; Übernahme beim Start mit Sicherung des vorherigen Stands; verifiziert durch Unit-Tests (Roundtrip, Zip-Slip, fehlende/ungültige DB abgelehnt ohne Änderung)
- [x] 1.3 Wochen-Backup in gewählten Ordner, 4 behalten, nicht erreichbar → Status; verifiziert durch Unit-Tests
- [x] 1.4 IPC und Einstellungen (Backup erstellen/laden mit Dateidialog, Ordner wählen, Status); verifiziert durch E2E mit gestubbten Dialogen

## 2. Updates und Log

- [x] 2.1 Log-Rotation, „Log kopieren“; verifiziert durch Unit-Test und E2E
- [x] 2.2 electron-updater (nur gepackt), Status in den Einstellungen; Publish-Konfiguration; Release-Workflow; verifiziert durch Typecheck, `electron-builder --dir` lokal und Workflow-Syntax

## 3. Abschluss

- [ ] 3.1 Spec-Szenarien abgleichen, `openspec validate backup-update-verteilung --strict`, CI grün, Reviews bearbeitet; README mit Installationsanleitung
