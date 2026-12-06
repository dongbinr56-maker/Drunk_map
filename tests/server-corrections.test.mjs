import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import sharp from 'sharp'
import { createApi } from '../server/index.mjs'

async function withServer(t) {
  const directory = await mkdtemp(join(tmpdir(), 'gilmok-test-'))
  const start = async () => {
    const server = createApi({ directory, origins: ['https://team.example'] })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const url = 'http://127.0.0.1:' + server.address().port + '/api/provider-corrections'
    return { url, close: () => new Promise((resolve) => server.close(resolve)) }
  }
  let server = await start()
  t.after(async () => {
    await server.close()
    await rm(directory, { recursive: true, force: true })
  })
  return {
    directory,
    restart: async () => {
      await server.close()
      server = await start()
    },
    send: (body, origin = 'https://team.example') =>
      fetch(server.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin },
        body: JSON.stringify(body),
      }),
    get: () => fetch(server.url),
  }
}

test('confirmed corrections survive restart and concurrent retries, with private metadata-free photos', async (t) => {
  const api = await withServer(t)
  const jpg = await sharp({ create: { width: 8, height: 8, channels: 3, background: 'green' } })
    .withExif({ IFD0: { Artist: 'EXIF_TEST' } })
    .jpeg()
    .toBuffer()
  const request = {
    requestId: randomUUID(),
    providerName: '스마트 오대리',
    issue: 'phone',
    photo: 'data:image/jpeg;base64,' + jpg.toString('base64'),
  }
  const results = await Promise.all([api.send(request), api.send(request)])
  assert.deepEqual(
    results.map((r) => r.status),
    [201, 201],
  )
  const [a, b] = await Promise.all(results.map((r) => r.json()))
  assert.deepEqual(a, b)
  assert.equal(a.status, 'received')
  assert.deepEqual(Object.keys(a).sort(), ['createdAt', 'receiptId', 'status'])
  await api.restart()
  assert.deepEqual(await (await api.send(request)).json(), a)
  assert.equal((await api.send({ ...request, correctedPhone: '15771234' })).status, 409)
  const db = new DatabaseSync(join(api.directory, 'corrections.sqlite'), { readOnly: true })
  try {
    const rows = db.prepare('SELECT photo FROM corrections').all()
    assert.equal(rows.length, 1)
    const metadata = await sharp(Buffer.from(rows[0].photo)).metadata()
    assert.equal(metadata.format, 'jpeg')
    assert.equal(metadata.exif, undefined)
  } finally {
    db.close()
  }
})

test('intake accepts only known provider fields and never exposes uploaded data publicly', async (t) => {
  const api = await withServer(t)
  const request = { requestId: randomUUID(), providerName: '1577 대리운전', issue: 'closed' }
  assert.equal((await api.send(request, 'https://other.example')).status, 403)
  assert.equal((await api.send({ ...request, latitude: 37.5 })).status, 400)
  assert.equal((await api.send({ ...request, providerName: 'unknown' })).status, 400)
  assert.equal(
    (await api.send({ ...request, photo: 'data:image/jpeg;base64,YmxhaA==' })).status,
    400,
  )
  assert.equal((await api.get()).status, 405)
  const res = await api.send(request)
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'https://team.example')
  assert.equal(res.status, 201)
})
