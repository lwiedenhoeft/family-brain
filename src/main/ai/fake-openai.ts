import { createSign, generateKeyPairSync, randomUUID } from 'node:crypto'
import { createServer, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'

/** What the simulated account does; tests and E2E flip these to reach each branch. */
export interface FakeOpenAiBehavior {
  /** The user clicks "deny" in the browser. */
  deny: boolean
  /** Sign-in succeeds but the ChatGPT-plan permission is not granted. */
  withoutPlanScope: boolean
  /** Refresh is answered with this OAuth error instead of new tokens. */
  refreshError?: string
  /** /v1/responses fails with this `subscription_sharing_*` code (as an in-stream error event). */
  responsesError?: string
  /** Access-token lifetime in seconds. */
  expiresIn: number
}

export interface FakeOpenAi {
  origin: string
  behavior: FakeOpenAiBehavior
  /** Every request body received by /v1/responses, parsed. */
  responsesBodies: Record<string, unknown>[]
  refreshCount: number
  revoked: string[]
  /** Revoked tokens that were still valid, i.e. not already spent by rotation. */
  revokedLive: string[]
  close(): Promise<void>
}

const b64url = (v: string | Buffer): string => Buffer.from(v).toString('base64url')

const readBody = (req: IncomingMessage): Promise<string> =>
  new Promise((resolve) => {
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', () => resolve(body))
  })

/**
 * Stand-in for auth.openai.com and api.openai.com: authorization (consent is immediate), token,
 * refresh with rotating tokens, revocation, JWKS and a streaming /v1/responses. Unit and E2E tests only.
 */
export async function startFakeOpenAi(
  initial: Partial<FakeOpenAiBehavior> = {}
): Promise<FakeOpenAi> {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const kid = 'fake-key'
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid, alg: 'RS256', use: 'sig' }
  const behavior: FakeOpenAiBehavior = {
    deny: false,
    withoutPlanScope: false,
    expiresIn: 3600,
    ...initial
  }
  const codes = new Map<string, { clientId: string; nonce: string; scope: string }>()
  const refreshTokens = new Map<string, string>()
  const state: Omit<FakeOpenAi, 'close' | 'origin' | 'behavior'> = {
    responsesBodies: [],
    refreshCount: 0,
    revoked: [],
    revokedLive: []
  }
  let origin = ''

  const idToken = (clientId: string, nonce: string): string => {
    const header = b64url(JSON.stringify({ alg: 'RS256', kid, typ: 'JWT' }))
    const now = Math.floor(Date.now() / 1000)
    const payload = b64url(
      JSON.stringify({
        iss: origin,
        aud: [clientId],
        sub: 'user-123',
        email: 'eltern@example.org',
        nonce,
        iat: now,
        exp: now + 3600
      })
    )
    const sig = createSign('RSA-SHA256').update(`${header}.${payload}`).sign(privateKey)
    return `${header}.${payload}.${b64url(sig)}`
  }

  const issue = (clientId: string, nonce: string, scope: string): object => {
    const refresh = `rt-${randomUUID()}`
    refreshTokens.set(refresh, clientId)
    return {
      access_token: `at-${randomUUID()}`,
      refresh_token: refresh,
      id_token: idToken(clientId, nonce),
      token_type: 'Bearer',
      expires_in: behavior.expiresIn,
      scope
    }
  }

  const server: Server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', origin)
    const json = (status: number, body: unknown): void =>
      void res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))

    if (req.method === 'GET' && url.pathname === '/api/accounts/authorize') {
      const p = url.searchParams
      const redirect = new URL(p.get('redirect_uri') ?? '')
      redirect.searchParams.set('state', p.get('state') ?? '')
      if (behavior.deny) redirect.searchParams.set('error', 'access_denied')
      else {
        const dynamic = p.get('client_id') === 'dynamic_agent_client'
        const clientId = dynamic ? `oaiapp_${randomUUID().slice(0, 8)}` : (p.get('client_id') ?? '')
        const scope = behavior.withoutPlanScope
          ? 'email openid profile'
          : 'chatgpt.tokens.use.direct email offline_access openid profile resource.invoke'
        const code = `code-${randomUUID()}`
        codes.set(code, { clientId, nonce: p.get('nonce') ?? '', scope })
        redirect.searchParams.set('code', code)
        redirect.searchParams.set('scope', scope)
        if (dynamic) redirect.searchParams.set('client_id', clientId)
      }
      return void res.writeHead(302, { location: redirect.toString() }).end()
    }

    if (req.method === 'POST' && url.pathname === '/api/accounts/oauth/token') {
      const p = new URLSearchParams(await readBody(req))
      if (p.get('grant_type') === 'authorization_code') {
        const c = codes.get(p.get('code') ?? '')
        codes.delete(p.get('code') ?? '')
        if (!c || c.clientId !== p.get('client_id')) return json(400, { error: 'invalid_grant' })
        return json(200, issue(c.clientId, c.nonce, c.scope))
      }
      if (p.get('grant_type') === 'refresh_token') {
        state.refreshCount++
        if (behavior.refreshError) return json(400, { error: behavior.refreshError })
        const old = p.get('refresh_token') ?? ''
        const clientId = refreshTokens.get(old)
        // Rotation: a used refresh token is spent.
        refreshTokens.delete(old)
        if (!clientId || clientId !== p.get('client_id'))
          return json(400, { error: 'invalid_grant' })
        return json(
          200,
          issue(
            clientId,
            '',
            'chatgpt.tokens.use.direct email offline_access openid profile resource.invoke'
          )
        )
      }
      return json(400, { error: 'unsupported_grant_type' })
    }

    if (req.method === 'POST' && url.pathname === '/api/accounts/oauth/revoke') {
      const p = new URLSearchParams(await readBody(req))
      state.revoked.push(p.get('token') ?? '')
      if (refreshTokens.has(p.get('token') ?? '')) state.revokedLive.push(p.get('token') ?? '')
      refreshTokens.delete(p.get('token') ?? '')
      return void res.writeHead(200).end()
    }

    if (req.method === 'GET' && url.pathname === '/.well-known/jwks.json')
      return json(200, { keys: [jwk] })

    if (req.method === 'POST' && url.pathname === '/v1/responses') {
      const body = JSON.parse(await readBody(req)) as Record<string, unknown>
      state.responsesBodies.push(body)
      if (body.store !== false) return json(400, { detail: 'Store must be set to false' })
      if (body.stream !== true) return json(400, { detail: 'Stream must be set to true' })
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      const send = (event: Record<string, unknown>): boolean =>
        res.write(`data: ${JSON.stringify(event)}\n\n`)
      const id = `resp_${randomUUID().slice(0, 8)}`
      const created = Math.floor(Date.now() / 1000)
      send({
        type: 'response.created',
        sequence_number: 0,
        response: { id, created_at: created, model: body.model, status: 'in_progress', output: [] }
      })
      if (behavior.responsesError) {
        send({
          type: 'error',
          sequence_number: 1,
          error: {
            type: 'invalid_request_error',
            code: behavior.responsesError,
            message: behavior.responsesError,
            param: null
          }
        })
        return void res.end()
      }
      const text = 'Antwort über das ChatGPT-Abo.'
      const item = {
        id: 'msg_1',
        type: 'message',
        role: 'assistant',
        status: 'completed',
        content: [{ type: 'output_text', text, annotations: [] }]
      }
      send({
        type: 'response.output_item.added',
        sequence_number: 1,
        output_index: 0,
        item: { ...item, status: 'in_progress', content: [] }
      })
      send({
        type: 'response.output_text.delta',
        sequence_number: 2,
        item_id: 'msg_1',
        output_index: 0,
        content_index: 0,
        delta: text,
        logprobs: []
      })
      send({ type: 'response.output_item.done', sequence_number: 3, output_index: 0, item })
      send({
        type: 'response.completed',
        sequence_number: 4,
        response: {
          id,
          created_at: created,
          model: body.model,
          status: 'completed',
          output: [item],
          usage: {
            input_tokens: 1,
            input_tokens_details: { cached_tokens: 0 },
            output_tokens: 1,
            output_tokens_details: { reasoning_tokens: 0 }
          }
        }
      })
      return void res.end()
    }

    if (req.method === 'GET' && url.pathname === '/v1/models')
      return json(200, {
        models: [
          { slug: 'gpt-6-luna', visibility: 'list' },
          { slug: 'gpt-6.2-sol', visibility: 'list' }
        ]
      })

    json(404, { error: 'not_found' })
  })

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  return Object.assign(state, {
    origin,
    behavior,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections()
        server.close(() => resolve())
      })
  })
}
