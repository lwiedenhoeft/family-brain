import { randomBytes } from 'node:crypto'
import { createServer, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'

export type LoopbackResult<T> = { ok: true; value: T } | { ok: false; reason: 'cancelled' | 'timeout' | 'failed' }

const PAGE = (text: string): string =>
  `<!doctype html><meta charset="utf-8"><title>Family Brain</title><body style="font-family:sans-serif;padding:3em"><h1>${text}</h1><p>Sie können dieses Fenster schließen und zu Family Brain zurückkehren.</p></body>`

export interface LoopbackFlow<T> {
  /** Builds the provider's authorization URL for this redirect URI and state. */
  start: (redirectUri: string, state: string) => Promise<string>
  /** Exchanges the code; throwing means the login failed. `params` is the whole callback query (OpenAI adds `client_id`). */
  exchange: (code: string, redirectUri: string, params: URLSearchParams) => Promise<T>
  openBrowser: (url: string) => void | Promise<void>
  timeoutMs?: number
  /** OpenAI accepts only `/auth/callback`; Google and Notion are registered with `/callback`. */
  callbackPath?: string
}

/**
 * Desktop OAuth: loopback redirect on a random port. `state` guards the callback against
 * other local processes; PKCE (inside `start`/`exchange`) guards the code exchange.
 */
export async function loopbackLogin<T>({ start, exchange, openBrowser, timeoutMs = 5 * 60_000, callbackPath = '/callback' }: LoopbackFlow<T>): Promise<LoopbackResult<T>> {
  const state = randomBytes(24).toString('base64url')
  let server: Server | undefined
  try {
    return await new Promise<LoopbackResult<T>>((resolve) => {
      let redirectUri = ''
      // The first callback decides; repeats (reloads, other local processes) must not exchange a code twice.
      let handled = false
      const timer = setTimeout(() => resolve({ ok: false, reason: 'timeout' }), timeoutMs)
      const finish = (r: LoopbackResult<T>): void => {
        clearTimeout(timer)
        resolve(r)
      }
      // Resolve only after the page is flushed (the finally below closes all connections), or right away if the browser is gone.
      const reply = (res: ServerResponse, status: number, text: string, r: LoopbackResult<T>): void => {
        if (res.destroyed) return finish(r)
        res.once('close', () => finish(r))
        res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' }).end(PAGE(text))
      }

      server = createServer((req, res) => {
        let url: URL
        try {
          url = new URL(req.url ?? '/', 'http://127.0.0.1')
        } catch {
          res.writeHead(400).end()
          return
        }
        if (req.method !== 'GET' || url.pathname !== callbackPath || handled) {
          res.writeHead(404).end()
          return
        }
        handled = true
        if (url.searchParams.get('state') !== state) return reply(res, 400, 'Ungültige Anfrage', { ok: false, reason: 'failed' })
        const code = url.searchParams.get('code')
        if (!code) return reply(res, 200, 'Anmeldung abgebrochen', { ok: false, reason: 'cancelled' })
        exchange(code, redirectUri, url.searchParams)
          .then((value) => reply(res, 200, 'Anmeldung erfolgreich', { ok: true, value }))
          .catch(() => reply(res, 500, 'Anmeldung fehlgeschlagen', { ok: false, reason: 'failed' }))
      })
      server.on('error', () => finish({ ok: false, reason: 'failed' }))

      server.listen(0, '127.0.0.1', () => {
        const { port } = server!.address() as AddressInfo
        redirectUri = `http://127.0.0.1:${port}${callbackPath}`
        start(redirectUri, state)
          .then((url) => openBrowser(url))
          .catch(() => finish({ ok: false, reason: 'failed' }))
      })
    })
  } finally {
    server?.close()
    server?.closeAllConnections?.()
  }
}
