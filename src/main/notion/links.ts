import { isNotionUrl } from './mcp-table'

// The renderer names a destination; it never hands over an address to open.
const FIXED: Record<string, string> = {
  'notion-signup': 'https://www.notion.so/signup',
  claude: 'https://claude.ai/settings/connectors',
  chatgpt: 'https://chatgpt.com/#settings/Connectors',
  gemini: 'https://gemini.google.com/extensions'
}

/** The address behind a setup-guide link, or null when the key is unknown or the database not (validly) known. */
export function mobileLinkUrl(key: unknown, databaseUrl: string | null): string | null {
  if (key === 'database') return databaseUrl && isNotionUrl(databaseUrl) ? databaseUrl : null
  return typeof key === 'string' && Object.hasOwn(FIXED, key) ? FIXED[key]! : null
}
