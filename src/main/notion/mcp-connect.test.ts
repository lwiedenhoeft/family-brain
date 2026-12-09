import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import type { OAuthClientProvider } from '@modelcontextprotocol/sdk/client/auth.js'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, expect, test } from 'vitest'
import { createNotionAuth, NotionAuthError } from './auth'
import { memorySecrets } from '../test/memory-secrets'
import { connectNotionMcp } from './mcp-table'

let server: Server | undefined
afterEach(() => {
  server?.closeAllConnections()
  server?.close()
})

/** A local MCP server with two tools; `token` is the bearer it accepts; `down` answers authorized requests with 503. */
async function startServer(token: string, down = false): Promise<string> {
  let base = ''
  server = createServer(async (req, res) => {
    const json = (v: unknown): void => void res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(v))
    // Just enough OAuth for a refresh: discovery and a token endpoint that trades r1 for the valid token.
    if (req.url?.startsWith('/.well-known/oauth-protected-resource')) return json({ resource: `${base}/mcp`, authorization_servers: [base] })
    if (req.url === '/.well-known/oauth-authorization-server')
      return json({ issuer: base, authorization_endpoint: `${base}/authorize`, token_endpoint: `${base}/token`, response_types_supported: ['code'], code_challenge_methods_supported: ['S256'] })
    if (req.url === '/token') {
      const body = await new Promise<string>((r) => {
        let d = ''
        req.on('data', (c) => (d += c)).on('end', () => r(d))
      })
      const ok = new URLSearchParams(body).get('refresh_token') === 'r1'
      if (!ok) return void res.writeHead(400, { 'content-type': 'application/json' }).end('{"error":"invalid_grant"}')
      return json({ access_token: token, refresh_token: 'r2', token_type: 'Bearer' })
    }
    if (req.headers.authorization !== `Bearer ${token}`) {
      res.writeHead(401, { 'www-authenticate': 'Bearer' }).end()
      return
    }
    if (down) return void res.writeHead(503).end()
    const mcp = new McpServer({ name: 'fake-notion', version: '1' })
    mcp.registerTool('echo', {}, async () => ({ content: [{ type: 'text', text: '{"ok":true}' }] }))
    mcp.registerTool('broken', {}, async () => ({ isError: true, content: [{ type: 'text', text: 'Could not find page' }] }))
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined })
    await mcp.connect(transport)
    await transport.handleRequest(req, res)
  })
  await new Promise<void>((r) => server!.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${(server!.address() as AddressInfo).port}`
  return `${base}/mcp`
}

const provider = (accessToken: string): OAuthClientProvider => ({
  redirectUrl: undefined,
  clientMetadata: { redirect_uris: [] },
  clientInformation: () => ({ client_id: 'c' }),
  tokens: () => ({ access_token: accessToken, token_type: 'Bearer' }),
  saveTokens: () => undefined,
  redirectToAuthorization: () => {
    throw new NotionAuthError('expired')
  },
  saveCodeVerifier: () => undefined,
  codeVerifier: () => ''
})

test('tool text comes back; a tool error becomes an exception', async () => {
  const { call } = connectNotionMcp(await startServer('t1'), provider('t1'), '0.0.0')
  expect(await call('echo', {})).toBe('{"ok":true}')
  await expect(call('broken', {})).rejects.toThrow('broken: Could not find page')
  // The session is rebuilt after a failure.
  expect(await call('echo', {})).toBe('{"ok":true}')
})

test('a rejected token surfaces as NotionAuthError', async () => {
  const { call } = connectNotionMcp(await startServer('valid'), provider('expired'), '0.0.0')
  await expect(call('echo', {})).rejects.toThrow(NotionAuthError)
})

test('an expired access token is refreshed silently and the new grant is stored', async () => {
  const url = await startServer('fresh')
  const secrets = memorySecrets()
  secrets.set('notion:oauth', JSON.stringify({ client: { client_id: 'c' }, tokens: { access_token: 'stale', refresh_token: 'r1', token_type: 'Bearer' } }))
  const { call } = connectNotionMcp(url, createNotionAuth({ secrets, serverUrl: url }).sessionProvider(), '0.0.0')
  expect(await call('echo', {})).toBe('{"ok":true}')
  expect(JSON.parse(secrets.get('notion:oauth')!).tokens).toMatchObject({ access_token: 'fresh', refresh_token: 'r2' })
})

test('a refresh token Notion no longer accepts means a new login', async () => {
  const url = await startServer('fresh')
  const secrets = memorySecrets()
  secrets.set('notion:oauth', JSON.stringify({ client: { client_id: 'c' }, tokens: { access_token: 'stale', refresh_token: 'revoked', token_type: 'Bearer' } }))
  const notion = createNotionAuth({ secrets, serverUrl: url })
  const { call } = connectNotionMcp(url, notion.sessionProvider(), '0.0.0')
  await expect(call('echo', {})).rejects.toThrow(NotionAuthError)
  // Mobile access stays on and asks for a new login instead of silently switching off.
  expect(notion.connected()).toBe(true)
})

test('a tool error after a silent refresh is not mistaken for an expired login', async () => {
  const url = await startServer('fresh')
  const secrets = memorySecrets()
  secrets.set('notion:oauth', JSON.stringify({ client: { client_id: 'c' }, tokens: { access_token: 'stale', refresh_token: 'r1', token_type: 'Bearer' } }))
  const { call } = connectNotionMcp(url, createNotionAuth({ secrets, serverUrl: url }).sessionProvider(), '0.0.0')
  const error = await call('broken', {}).catch((e: unknown) => e)
  expect(error).toBeInstanceOf(Error)
  expect(error).not.toBeInstanceOf(NotionAuthError)
})

test('a server error after a silent refresh is not mistaken for an expired login', async () => {
  const url = await startServer('fresh', true)
  const secrets = memorySecrets()
  secrets.set('notion:oauth', JSON.stringify({ client: { client_id: 'c' }, tokens: { access_token: 'stale', refresh_token: 'r1', token_type: 'Bearer' } }))
  const { call } = connectNotionMcp(url, createNotionAuth({ secrets, serverUrl: url }).sessionProvider(), '0.0.0')
  const error = await call('echo', {}).catch((e: unknown) => e)
  expect(error).toBeInstanceOf(Error)
  expect(error).not.toBeInstanceOf(NotionAuthError)
})
