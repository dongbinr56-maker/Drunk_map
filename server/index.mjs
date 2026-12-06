import { createServer } from 'node:http'
import { isIP } from 'node:net'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { openInbox } from './corrections.mjs'
import { searchNearbyDrivers } from './drivers.mjs'

const json = (res, status, value) => {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(JSON.stringify(value))
}
const fail = (status, message) => Object.assign(new Error(message), { status })
async function readJson(req, limit) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw fail(415, 'JSON 형식이 필요해요.')
  }
  if (Number(req.headers['content-length']) > limit) throw fail(413, '요청 용량이 너무 커요.')
  const chunks = []
  let received = 0
  for await (const chunk of req) {
    received += chunk.length
    if (received > limit) throw fail(413, '요청 용량이 너무 커요.')
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw fail(400, '요청 형식이 올바르지 않아요.')
  }
}

export function createApi({
  directory,
  origins = [],
  trustedProxy = false,
  search = searchNearbyDrivers,
}) {
  const inbox = openInbox(directory)
  const clients = new Map()
  const cleanup = setInterval(() => {
    for (const [key, entry] of clients) if (entry.until <= Date.now()) clients.delete(key)
    try {
      inbox.prune()
    } catch {
      console.error('Correction inbox maintenance failed')
    }
  }, 60_000)
  cleanup.unref()
  const server = createServer(
    { requestTimeout: 20_000, headersTimeout: 10_000 },
    async (req, res) => {
      try {
        const origin = req.headers.origin
        if (origin) {
          // Host is preserved by Vite/Caddy on same-origin requests. For a separate site, require an exact allowlist.
          const sameHost = ['https://', 'http://'].some(
            (protocol) => origin === protocol + req.headers.host,
          )
          if (!sameHost && !origins.includes(origin)) throw fail(403, '허용되지 않은 사이트예요.')
          res.setHeader('Access-Control-Allow-Origin', origin)
          res.setHeader('Vary', 'Origin')
        }
        if (req.method === 'OPTIONS') {
          res.writeHead(204, {
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
          })
          return res.end()
        }
        if (req.url === '/api/health' && req.method === 'GET') return json(res, 200, { ok: true })
        const correction = req.url === '/api/provider-corrections'
        const nearby = req.url === '/api/drivers/nearby'
        if (!correction && !nearby) throw fail(404, '알 수 없는 요청이에요.')
        if (req.method !== 'POST') throw fail(405, '이 경로에서는 POST 요청만 가능해요.')
        const now = Date.now()
        // The Compose API has no host port. Caddy overwrites this header on every request.
        const forwarded = req.headers['x-gilmok-client-ip']
        const client =
          trustedProxy && typeof forwarded === 'string' && isIP(forwarded)
            ? forwarded
            : req.socket.remoteAddress
        const key = (correction ? 'correction:' : 'nearby:') + client
        let usage = clients.get(key)
        if (!usage || usage.until <= now) {
          if (!usage && clients.size >= 5000)
            throw fail(429, '요청이 많아요. 잠시 후 다시 시도해 주세요.')
          usage = { until: now + 60_000, count: 0 }
          clients.set(key, usage)
        }
        if (++usage.count > (correction ? 12 : 90))
          throw fail(429, '요청이 많아요. 잠시 후 다시 시도해 주세요.')
        const body = await readJson(req, correction ? 825_000 : 512)
        if (nearby) return json(res, 200, await search(body))
        return json(res, 201, await inbox.accept(body))
      } catch (err) {
        const known = Number.isInteger(err?.status) && err.status >= 400 && err.status < 600
        if (!known) console.error('API request failed') // Never log coordinates, upstream queries or uploads.
        if (!res.destroyed)
          json(res, known ? err.status : 500, {
            message: known ? err.message : '서버 요청을 처리하지 못했어요.',
          })
      }
    },
  )
  server.on('close', () => {
    clearInterval(cleanup)
    inbox.close()
  })
  return server
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  process.umask(0o077)
  const host = process.env.HOST || '127.0.0.1'
  const port = Number(process.env.PORT || 8787)
  const origins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  const server = createApi({
    directory: resolve(process.env.DATA_DIR || 'api-data'),
    origins,
    trustedProxy: process.env.TRUST_CADDY === '1',
  })
  server.listen(port, host, () => console.log('길목 API listening on ' + host + ':' + port))
  process.once('SIGINT', () => server.close())
  process.once('SIGTERM', () => server.close())
}
