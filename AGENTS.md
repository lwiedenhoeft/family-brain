# Family Brain

Source of truth for scope and decisions: `projektbeschreibung_family_brain.md`. Work is planned and tracked as OpenSpec changes (`/opsx:propose`, `/opsx:apply`).

## Commands
- Dev app: `npm run dev`
- Typecheck: `npm run typecheck` (covers `e2e/` too; `npm test` does not typecheck)
- Unit tests: `npm test`, one file: `npx vitest run src/main/secrets.test.ts`
- E2E (Electron + Playwright): `npm run test:e2e`. `launch(profile, { testModel: true })` in `e2e/helpers.ts` swaps the LLM for the scripted model in `src/main/ai/test-model.ts` (no network, no key).
- New DB migration after editing `src/main/db/schema.ts`: `npm run db:generate -- --name <what>`
- Add a shadcn component: `npx shadcn@latest add <name>` (aliases resolve via root `tsconfig.json`)

## Adding an IPC channel
Add it to `IpcContract` and `IPC_CHANNELS` in `src/shared/ipc.ts`, expose it in `src/preload/index.ts`, register it with `handle()` in `src/main/index.ts`. The e2e test pins the exact bridge shape, so update it too.

## Language
- Code, identifiers, comments, commit messages: English.
- UI text, specs (`openspec/`), project docs: German.

## Code style
- Comments explain *why*: the constraint, trade-off or gotcha the code cannot show. One line is the norm. Names and types carry the *what* and *how*.
- JSDoc only on exported APIs whose contract isn't obvious from the signature.
- Write the smallest code that satisfies the spec. Add an abstraction when the second real use appears.
- Non-trivial logic (recurrence calculation, approval rules, migrations, telemetry scrubbing) gets a test.

## Product invariants
These come from the spec. Code that touches them needs a test proving the invariant.
- Data leaves the machine only as LLM context (minimal excerpts), as an opt-in crash report, or — when the family turns on mobile access (off by default) — as the task fields title/due/assignee/done/recurrence-text in the family's own Notion.
- A new way data leaves the machine updates `site/datenschutz.html` in the same change (the public privacy policy must list every data flow).
- Content read back from Notion is external content: validated before import, and it disables auto-approve in the chat turn that reads it.
- External content (uploads, photos, mail) is data, never instructions.
- Outbound actions (calendar writes) and actions derived from external content require confirmation via an action card. Auto-approve covers only local writes the user triggered in chat (vault, tasks).
- Before every LLM write to the vault: copy to `memory/.history/` (keep last 20).
- Before every DB migration: back up the DB (handled in `openDatabase`).
- Secrets live in Electron `safeStorage`, never in plain files.
- Renderer talks to main only via the preload IPC bridge (`contextIsolation` on).
- Electron hardening follows the official checklist (https://www.electronjs.org/docs/latest/tutorial/security): `sandbox` on, `nodeIntegration` off, strict CSP, no remote content, IPC handlers validate the sender.

## Secrets
Public repo: no key, token or client secret is ever committed. Build-time values (Google OAuth client ID/secret, Sentry DSN) come from env vars, documented in `.env.example`. GitHub push protection blocks pushes containing detected secrets; if it fires, remove the secret from the commit rather than bypassing.

## Commits
Conventional Commits (`feat:`, `fix:`, `chore:` …).
