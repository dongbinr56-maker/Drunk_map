import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import sharp from 'sharp'
import pilotProviders from '../shared/pilotProviders.json' with { type: 'json' }

const providers = new Set(pilotProviders.map((provider) => provider.name))
const allowedFields = new Set(['requestId', 'providerName', 'issue', 'correctedPhone', 'photo'])
const MAX_JPEG_BYTES = 600 * 1024
const MAX_RECORDS = 2000
const retentionMs = 30 * 24 * 60 * 60 * 1000

function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}

function validate(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).some((key) => !allowedFields.has(key))
  ) {
    fail(400, '업체 정정 양식을 확인해 주세요.')
  }
  const { requestId, providerName, issue, correctedPhone = '', photo } = body
  if (
    typeof requestId !== 'string' ||
    !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(requestId) ||
    !providers.has(providerName) ||
    !['phone', 'closed'].includes(issue)
  ) {
    fail(400, '업체와 정정 유형을 선택해 주세요.')
  }
  if (
    typeof correctedPhone !== 'string' ||
    (correctedPhone && (issue !== 'phone' || !/^\d{8,11}$/.test(correctedPhone)))
  ) {
    fail(400, '정정할 전화번호를 확인해 주세요.')
  }
  if (
    photo !== undefined &&
    (typeof photo !== 'string' || !photo.startsWith('data:image/jpeg;base64,'))
  ) {
    fail(400, '첨부할 사진을 다시 선택해 주세요.')
  }
  return { requestId: requestId.toLowerCase(), providerName, issue, correctedPhone, photo }
}

async function privateJpeg(dataUrl) {
  if (dataUrl === undefined) return null
  const base64 = dataUrl.slice('data:image/jpeg;base64,'.length)
  if (base64.length > 4 * Math.ceil(MAX_JPEG_BYTES / 3)) fail(413, '사진이 너무 커요.')
  if (!base64 || base64.length % 4 !== 0 || !/^[a-zA-Z0-9+/]+={0,2}$/.test(base64)) {
    fail(400, '사진 데이터를 읽을 수 없어요.')
  }
  const bytes = Buffer.from(base64, 'base64')
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff)
    fail(400, 'JPEG 사진만 접수할 수 있어요.')
  try {
    // Re-encode on the server so uploaded EXIF coordinates and embedded thumbnails never persist.
    return await sharp(bytes, { limitInputPixels: 4_000_000, failOn: 'warning' })
      .rotate()
      .resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 76 })
      .toBuffer()
  } catch {
    fail(400, '손상되었거나 지원하지 않는 사진이에요.')
  }
}

export function openInbox(directory) {
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(directory, 'corrections.sqlite'))
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS corrections (
      request_id TEXT PRIMARY KEY,
      digest TEXT NOT NULL,
      receipt_id TEXT NOT NULL UNIQUE,
      provider TEXT NOT NULL,
      issue TEXT NOT NULL,
      phone TEXT,
      photo BLOB,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS corrections_by_date ON corrections(created_at);
  `)
  const find = db.prepare(
    'SELECT digest, receipt_id, created_at FROM corrections WHERE request_id=?',
  )
  const insert = db.prepare('INSERT INTO corrections VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
  const count = db.prepare('SELECT count(*) AS n FROM corrections')
  const prune = () =>
    db.prepare('DELETE FROM corrections WHERE created_at < ?').run(Date.now() - retentionMs)
  prune()

  async function accept(body) {
    const entry = validate(body)
    const digest = createHash('sha256').update(JSON.stringify(entry)).digest('hex')
    function receipt(row) {
      if (row.digest !== digest) fail(409, '접수 요청이 변경됐어요. 새 요청으로 제출해 주세요.')
      return { receiptId: row.receipt_id, createdAt: row.created_at, status: 'received' }
    }
    const existing = find.get(entry.requestId)
    if (existing) return receipt(existing)
    const photo = await privateJpeg(entry.photo)
    db.exec('BEGIN IMMEDIATE')
    try {
      const concurrent = find.get(entry.requestId)
      if (!concurrent) {
        if (count.get().n >= MAX_RECORDS)
          fail(503, '현재 접수함이 가득 찼어요. 잠시 후 다시 시도해 주세요.')
        insert.run(
          entry.requestId,
          digest,
          'GM-' + randomUUID(),
          entry.providerName,
          entry.issue,
          entry.correctedPhone || null,
          photo,
          Date.now(),
        )
      }
      const result = receipt(find.get(entry.requestId))
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  return { accept, prune, close: () => db.close() }
}
