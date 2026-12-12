import { expect, test } from 'vitest'
import { mobileLinkUrl } from './links'

const DB = 'https://app.notion.com/p/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'

test.each([
  ['notion-signup', 'https://www.notion.so/signup'],
  ['claude', 'https://claude.ai/settings/connectors'],
  ['chatgpt', 'https://chatgpt.com/#settings/Connectors'],
  ['gemini', 'https://gemini.google.com/extensions'],
  ['database', DB]
])('%s opens a fixed official address', (key, url) => {
  expect(mobileLinkUrl(key, DB)).toBe(url)
})

test.each([
  ['an unknown key', 'https://evil.example', DB],
  ['a free URL instead of a key', 'https://claude.ai/anything', DB],
  ['the database before it is known', 'database', null],
  ['a stored address that is not Notion', 'database', 'https://evil.example/p/x'],
  ['a non-string', 42, DB]
])('nothing opens for %s', (_, key, stored) => {
  expect(mobileLinkUrl(key, stored)).toBeNull()
})
