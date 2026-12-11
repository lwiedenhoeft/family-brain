/** Upper bound for the mail text handed to the model (subject, sender, date and body together). */
export const MAX_EMAIL_TEXT = 16_000
const MAX_HEADER_BYTES = 64 * 1024
const MAX_DEPTH = 5
const MAX_PARTS = 50

type Headers = Map<string, string>
interface Part {
  headers: Headers
  body: Buffer
}

const latin1 = (b: Buffer): string => b.toString('latin1')

/** Splits header block and body at the first empty line; folded header lines are joined. */
function splitMessage(raw: Buffer): Part | undefined {
  const text = latin1(raw.subarray(0, MAX_HEADER_BYTES + 4))
  const m = text.match(/\r?\n\r?\n/)
  const headerEnd = m?.index ?? text.length
  const separator = m?.[0].length ?? 0
  const headers: Headers = new Map()
  let last = ''
  for (const line of text.slice(0, headerEnd).split(/\r?\n/)) {
    if (/^[ \t]/.test(line) && last) headers.set(last, `${headers.get(last)} ${line.trim()}`)
    else {
      const h = line.match(/^([!-9;-~]+):\s*(.*)$/)
      if (!h) continue
      const name = h[1]!.toLowerCase()
      // A repeated header is ignored, and so are its folded continuation lines.
      last = headers.has(name) ? '' : name
      if (last) headers.set(last, h[2]!)
    }
  }
  return {
    headers,
    body: raw.subarray(Buffer.byteLength(text.slice(0, headerEnd), 'latin1') + separator)
  }
}

/** A header block with a sender and at least one other mail header, all plain text. */
export function isEmail(bytes: Uint8Array): boolean {
  let raw = Buffer.from(bytes)
  // Thunderbird and mbox exports start with a "From " envelope line.
  if (latin1(raw.subarray(0, 5)) === 'From ') raw = raw.subarray(raw.indexOf(0x0a) + 1)
  const head = latin1(raw.subarray(0, MAX_HEADER_BYTES))
  const end = head.search(/\r?\n\r?\n/)
  // eslint-disable-next-line no-control-regex
  if (end <= 0 || /[\x00-\x08\x0e-\x1f]/.test(head.slice(0, end))) return false
  const lines = head.slice(0, end).split(/\r?\n/)
  if (!/^[!-9;-~]+:/.test(lines[0]!)) return false
  const names = new Set(
    lines.map((l) => l.match(/^([!-9;-~]+):/)?.[1]?.toLowerCase()).filter(Boolean)
  )
  return (
    names.has('from') &&
    ['subject', 'date', 'mime-version', 'message-id', 'to'].some((n) => names.has(n))
  )
}

function decodeCharset(bytes: Buffer, charset: string | undefined): string {
  const label = (charset ?? 'utf-8').trim().toLowerCase()
  try {
    return new TextDecoder(label === 'us-ascii' ? 'utf-8' : label).decode(bytes)
  } catch {
    return new TextDecoder('utf-8').decode(bytes)
  }
}

function decodeQuotedPrintable(text: string): Buffer {
  const bytes: number[] = []
  const s = text.replace(/=\r?\n/g, '')
  for (let i = 0; i < s.length; i++) {
    const hex = s[i] === '=' ? s.slice(i + 1, i + 3) : ''
    if (/^[0-9A-Fa-f]{2}$/.test(hex)) {
      bytes.push(parseInt(hex, 16))
      i += 2
    } else bytes.push(s.charCodeAt(i) & 0xff)
  }
  return Buffer.from(bytes)
}

/** RFC 2047 encoded words, e.g. =?UTF-8?B?...?= and =?ISO-8859-1?Q?...?= */
function decodeWords(value: string): string {
  return value
    .replace(/(=\?[^?]+\?[BbQq]\?[^?]*\?=)\s+(?==\?)/g, '$1')
    .replace(
      /=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g,
      (_, charset: string, enc: string, data: string) => {
        const bytes =
          enc.toUpperCase() === 'B'
            ? Buffer.from(data, 'base64')
            : decodeQuotedPrintable(data.replace(/_/g, ' '))
        return decodeCharset(bytes, charset)
      }
    )
}

const param = (header: string | undefined, name: string): string | undefined => {
  const m = header?.match(new RegExp(`(?:^|;)\\s*${name}\\*?=\\s*(?:"([^"]*)"|([^;\\s]*))`, 'i'))
  const v = m?.[1] ?? m?.[2]
  // RFC 2231 (filename*=UTF-8''elternbrief%20m%C3%A4rz.pdf)
  const ext = v?.match(/^([^']*)'[^']*'(.*)$/)
  if (ext) {
    try {
      return decodeURIComponent(ext[2]!)
    } catch {
      return ext[2]
    }
  }
  return v === undefined ? undefined : decodeWords(v)
}

function decodeBody(part: Part): Buffer {
  const enc = (part.headers.get('content-transfer-encoding') ?? '').trim().toLowerCase()
  if (enc === 'base64')
    return Buffer.from(latin1(part.body).replace(/[^A-Za-z0-9+/=]/g, ''), 'base64')
  if (enc === 'quoted-printable') return decodeQuotedPrintable(latin1(part.body))
  return part.body
}

interface Collected {
  plain?: string
  html?: string
  attachments: string[]
  parts: number
}

function collect(part: Part, out: Collected, depth: number): void {
  if (++out.parts > MAX_PARTS || depth > MAX_DEPTH) return
  const type = (part.headers.get('content-type') ?? 'text/plain').toLowerCase()
  const disposition = part.headers.get('content-disposition')
  const filename = param(disposition, 'filename') ?? param(part.headers.get('content-type'), 'name')
  if (/^attachment/i.test(disposition ?? '') || (filename && !type.startsWith('multipart/'))) {
    out.attachments.push((filename ?? 'ohne Namen').replace(/[\r\n]/g, ' ').slice(0, 100))
    return
  }
  if (type.startsWith('multipart/')) {
    const boundary = param(part.headers.get('content-type'), 'boundary')
    if (!boundary) return
    const sections = latin1(part.body).split(`--${boundary}`)
    for (const section of sections.slice(1)) {
      if (section.startsWith('--')) break
      const child = splitMessage(Buffer.from(section.replace(/^\r?\n/, ''), 'latin1'))
      if (child) collect(child, out, depth + 1)
    }
    return
  }
  const charset = param(part.headers.get('content-type'), 'charset')
  if (type.startsWith('text/plain') && out.plain === undefined)
    out.plain = decodeCharset(decodeBody(part), charset)
  else if (type.startsWith('text/html') && out.html === undefined)
    out.html = decodeCharset(decodeBody(part), charset)
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  auml: 'ä',
  ouml: 'ö',
  uuml: 'ü',
  Auml: 'Ä',
  Ouml: 'Ö',
  Uuml: 'Ü',
  szlig: 'ß',
  euro: '€'
}

// Leftovers of split tags (`<scr<b>ipt>`) and decoded `&lt;…&gt;` must not read as markup again.
const noMarkup = (text: string): string => text.replace(/</g, '‹').replace(/>/g, '›')

/** Text only: scripts, styles and markup go; links and images never reach the model as URLs to load. */
function htmlToText(html: string): string {
  return noMarkup(
    html
      .replace(/<(script|style|head|title)\b[\s\S]*?<\/\1\s*>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(br|\/p|\/div|\/li|\/tr|\/h[1-6])\b[^>]*>/gi, '\n')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, e: string) => {
        if (e[0] === '#') {
          const code =
            e[1]?.toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
          return Number.isFinite(code) && code > 0 && code < 0x110000
            ? String.fromCodePoint(code)
            : ' '
        }
        // Umlauts differ by case (`&Auml;`); the rest also arrives as `&AMP;` or `&NBSP;`.
        return ENTITIES[e] ?? ENTITIES[e.toLowerCase()] ?? whole
      })
  )
}

const tidy = (text: string): string =>
  text
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\r?\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

// The frame marks where third-party text ends; the mail itself must not be able to close it.
const unframe = (text: string): string =>
  text.replace(/<\s*\/?\s*email-anhang\s*>/gi, '[email-anhang]')

function sender(from: string | undefined): string {
  if (!from) return 'unbekannt'
  const decoded = decodeWords(from)
  // The display name is what precedes the address in angle brackets.
  const lt = decoded.lastIndexOf('<')
  const name = noMarkup((lt >= 0 ? decoded.slice(0, lt) : decoded).replace(/"/g, '')).trim()
  if (name && !name.includes('@')) return name
  const domain = decoded.match(/@([A-Za-z0-9.-]+)/)?.[1]
  return domain ? `(Adresse bei ${domain})` : 'unbekannt'
}

/**
 * The mail as plain text for the model: subject, sender name, date and body in an `<email-anhang>` frame.
 * Recipients, addresses, HTML and attachment contents stay on the machine.
 */
export function emailToText(bytes: Uint8Array): string {
  let raw = Buffer.from(bytes)
  if (latin1(raw.subarray(0, 5)) === 'From ') raw = raw.subarray(raw.indexOf(0x0a) + 1)
  const message = splitMessage(raw)
  const out: Collected = { attachments: [], parts: 0 }
  if (message) collect(message, out, 0)
  const h = message?.headers ?? new Map<string, string>()
  const line = (v: string | undefined): string =>
    unframe(tidy(decodeWords(v ?? '')).replace(/\n/g, ' ')).slice(0, 300)
  let body = unframe(tidy(out.plain ?? (out.html !== undefined ? htmlToText(out.html) : '')))
  if (body.length > MAX_EMAIL_TEXT) body = `${body.slice(0, MAX_EMAIL_TEXT)}\n[… gekürzt]`
  const n = out.attachments.length
  const note = n
    ? `\nHinweis: Diese E-Mail enthält ${n} ${n === 1 ? 'Anhang' : 'Anhänge'} (${unframe(out.attachments.join(', '))}) – bei Bedarf separat hineinziehen.`
    : ''
  return [
    '<email-anhang>',
    `Betreff: ${line(h.get('subject')) || '(ohne Betreff)'}`,
    `Von: ${unframe(sender(h.get('from'))).slice(0, 200)}`,
    `Datum: ${line(h.get('date'))}`,
    '',
    body || '(kein Text)',
    note,
    '</email-anhang>'
  ]
    .join('\n')
    .replace(/\n\n\n+/g, '\n\n')
}
