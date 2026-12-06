import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { createApi } from '../server/index.mjs'
import { photoAddress } from '../server/photo-address.mjs'

const token = () => randomBytes(32).toString('base64url')
const auth = (owner) => ({ Authorization: 'Bearer ' + owner })

async function fixture(t, prepare) {
  const directory = await mkdtemp(join(tmpdir(), 'gilmok-test-'))
  const dbPath = join(directory, 'corrections.sqlite')
  if (prepare) prepare(dbPath)
  let server
  async function start() {
    server = createApi({
      directory,
      origins: ['https://team.example'],
      address: (body) => photoAddress(body, { apiKey: '' }),
    })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  }
  const close = () => new Promise((resolve) => server.close(resolve))
  await start()
  t.after(async () => {
    await close()
    await rm(directory, { recursive: true, force: true })
  })
  const request = (path, options) =>
    fetch('http://127.0.0.1:' + server.address().port + path, options)
  return {
    dbPath,
    restart: async () => {
      await close()
      await start()
    },
    request,
    post: (owner, body, extraHeaders = {}) =>
      request('/api/photo-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...auth(owner), ...extraHeaders },
        body: JSON.stringify(body),
      }),
  }
}

test('private encrypted records survive restart; only the device can open them', async (t) => {
  const api = await fixture(t)
  const owner = token()
  const secret = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ])
  const iv = randomBytes(12)
  const content = JSON.stringify({
    address: '서면 테스트 주소',
    photo: 'data:image/jpeg;base64,dGVzdA==',
  })
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    secret,
    Buffer.from(content),
  )
  const ciphertext = Buffer.concat([iv, Buffer.from(encrypted)]).toString('base64')
  const body = { requestId: randomUUID(), ciphertext }
  const pair = await Promise.all([api.post(owner, body), api.post(owner, body)])
  assert.deepEqual(pair.map((r) => r.status).sort(), [200, 201])
  const [a, b] = await Promise.all(pair.map((r) => r.json()))
  assert.deepEqual(a, b)
  assert.deepEqual(Object.keys(a).sort(), ['createdAt', 'receiptId', 'status'])
  assert.equal(a.status, 'received')
  await api.restart()
  assert.deepEqual(await (await api.post(owner, body)).json(), a)
  assert.equal(
    (await api.post(owner, { ...body, ciphertext: randomBytes(33).toString('base64') })).status,
    409,
  )
  const path = '/api/photo-reports/' + a.receiptId
  assert.equal((await api.request(path)).status, 401)
  assert.equal((await api.request(path, { headers: auth(token()) })).status, 404)
  assert.equal((await api.request('/api/photo-reports')).status, 405)
  const res = await api.request(path, { headers: auth(owner) })
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('Cache-Control'), 'no-store')
  const envelope = await res.json()
  assert.deepEqual(envelope, { ...a, ciphertext })
  const bytes = Buffer.from(envelope.ciphertext, 'base64')
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.subarray(0, 12) },
    secret,
    bytes.subarray(12),
  )
  assert.equal(Buffer.from(decrypted).toString(), content)
  const db = new DatabaseSync(api.dbPath, { readOnly: true })
  try {
    const row = db.prepare('SELECT * FROM photo_reports').get()
    assert.deepEqual(Object.keys(row).sort(), [
      'ciphertext',
      'created_at',
      'owner_hash',
      'receipt_id',
      'request_id',
    ])
    assert.notEqual(row.owner_hash, owner)
    assert.deepEqual(Buffer.from(row.ciphertext), bytes)
  } finally {
    db.close()
  }
})

test('a device can recover a receipt after a lost POST response using the original request ID', async (t) => {
  const api = await fixture(t)
  const owner = token()
  const other = token()
  const body = { requestId: randomUUID(), ciphertext: randomBytes(40).toString('base64') }
  const path = '/api/photo-reports/by-request/' + body.requestId
  assert.equal((await api.request(path, { headers: auth(owner) })).status, 404)
  const received = await (await api.post(owner, body)).json()
  await api.restart()
  assert.equal((await api.request(path)).status, 401)
  assert.equal((await api.request(path, { headers: auth(other) })).status, 404)
  const recovered = await api.request(path, { headers: auth(owner) })
  assert.equal(recovered.status, 200)
  assert.deepEqual(await recovered.json(), { ...received, ciphertext: body.ciphertext })
})

test('photo API rejects plaintext and invalid envelopes; CORS supports the device credential', async (t) => {
  const api = await fixture(t)
  const owner = token()
  const body = { requestId: randomUUID(), ciphertext: randomBytes(40).toString('base64') }
  assert.equal((await api.post(owner, body, { origin: 'https://other.example' })).status, 403)
  assert.equal((await api.post('invalid', body)).status, 401)
  assert.equal((await api.post(owner, { ...body, address: 'addr' })).status, 400)
  assert.equal((await api.post(owner, { ...body, photo: 'img' })).status, 400)
  assert.equal((await api.post(owner, { ...body, ciphertext: 'abc' })).status, 400)
  assert.equal((await api.post(owner, { ...body, ciphertext: 't'.repeat(1_200_000) })).status, 413)
  const opts = await api.request('/api/photo-reports', {
    method: 'OPTIONS',
    headers: { origin: 'https://team.example' },
  })
  assert.equal(opts.headers.get('Access-Control-Allow-Origin'), 'https://team.example')
  assert.match(opts.headers.get('Access-Control-Allow-Headers'), /Authorization/i)
  assert.equal((await api.request('/api/provider-corrections', { method: 'POST' })).status, 404)
  assert.equal(
    (
      await api.request('/api/photo-address', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: 37, lng: 127 }),
      })
    ).status,
    503,
  )
})

test('thirty-day retention keeps unexpired legacy data and expires private ciphertext', async (t) => {
  const cutoff = Date.now() - 30 * 86400000
  const api = await fixture(t, (path) => {
    const db = new DatabaseSync(path)
    try {
      db.exec('CREATE TABLE corrections (created_at INTEGER)')
      const add = db.prepare('INSERT INTO corrections VALUES (?)')
      add.run(cutoff - 1000)
      add.run(Date.now())
    } finally {
      db.close()
    }
  })
  const owner = token()
  const body = { requestId: randomUUID(), ciphertext: randomBytes(32).toString('base64') }
  const { receiptId } = await (await api.post(owner, body)).json()
  const db = new DatabaseSync(api.dbPath)
  try {
    assert.equal(db.prepare('SELECT count(*) AS n FROM corrections').get().n, 1)
    db.prepare('UPDATE photo_reports SET created_at=? WHERE receipt_id=?').run(
      cutoff - 1000,
      receiptId,
    )
    const path = '/api/photo-reports/' + receiptId
    assert.equal((await api.request(path, { headers: auth(owner) })).status, 404)
    await api.restart()
    assert.equal(db.prepare('SELECT count(*) AS n FROM photo_reports').get().n, 0)
  } finally {
    db.close()
  }
})

test('Kakao photo geocoding uses exact coordinates and prefers a street address with parcel fallback', async () => {
  const location = { lat: 37.123456, lng: 127.261543 }
  const road = '서울 테스트로 17'
  const lot = '서울 테스트동 3'
  for (const roadAddress of [null, { address_name: road }]) {
    const result = await photoAddress(location, {
      apiKey: 'test',
      fetchImpl: async (url, options) => {
        assert.equal(
          url.origin + url.pathname,
          'https://dapi.kakao.com/v2/local/geo/coord2address.json',
        )
        assert.equal(url.searchParams.get('x'), String(location.lng))
        assert.equal(url.searchParams.get('y'), String(location.lat))
        assert.equal(url.searchParams.get('input_coord'), 'WGS84')
        assert.equal(options.headers.Authorization, 'KakaoAK test')
        assert.equal(options.redirect, 'error')
        return Response.json({
          documents: [{ road_address: roadAddress, address: { address_name: lot } }],
        })
      },
    })
    assert.deepEqual(result, { address: roadAddress ? road : lot })
  }
  for (const [upstream, status] of [
    [Response.json({ documents: [] }), 404],
    [new Response(null, { status: 429 }), 503],
    [Response.json({}), 502],
  ]) {
    await assert.rejects(photoAddress(location, { apiKey: 'test', fetchImpl: () => upstream }), {
      status,
    })
  }
  await assert.rejects(photoAddress({ lat: 91, lng: 81 }), { status: 400 })
  await assert.rejects(photoAddress({ ...location, photo: 'img' }), { status: 400 })
  await assert.rejects(photoAddress(location, { apiKey: '' }), { status: 503 })
})
