import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export const uuidV4 = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i
const maxCipherBytes = 850_000
export const maxReportJsonBytes = 4 * Math.ceil(maxCipherBytes / 3) + 256
const maxRecords = 2_000
const maxStoredBytes = 128 * 1024 * 1024
const retentionMs = 30 * 24 * 60 * 60 * 1000

function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}

export function ownerDigest(authorization) {
  const token = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(authorization || '')?.[1]
  if (!token || Buffer.from(token, 'base64url').toString('base64url') !== token)
    fail(401, '이 기기의 열람 권한을 확인해 주세요.')
  return createHash('sha256').update(token).digest('hex')
}

function readEnvelope(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    typeof body.requestId !== 'string' ||
    !uuidV4.test(body.requestId) ||
    typeof body.ciphertext !== 'string' ||
    Object.keys(body).some((field) => field !== 'requestId' && field !== 'ciphertext')
  )
    fail(400, '사진 제보 형식을 확인해 주세요.')
  if (body.ciphertext.length > 4 * Math.ceil(maxCipherBytes / 3))
    fail(413, '사진 제보 용량이 너무 커요.')
  const bytes = Buffer.from(body.ciphertext, 'base64')
  // AES-GCM stores a 12-byte IV, a nonempty ciphertext, and a 16-byte authentication tag.
  if (bytes.length <= 28 || bytes.toString('base64') !== body.ciphertext)
    fail(400, '암호화된 사진 제보를 읽을 수 없어요.')
  if (bytes.length > maxCipherBytes) fail(413, '사진 제보 용량이 너무 커요.')
  return { requestId: body.requestId.toLowerCase(), bytes }
}

function receipt(row) {
  return { receiptId: row.receipt_id, createdAt: row.created_at, status: 'received' }
}

export function openPhotoReports(directory) {
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  // Use the existing volume/database so the previous version's 30-day retention still runs.
  const db = new DatabaseSync(join(directory, 'corrections.sqlite'))
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS photo_reports (
      owner_hash TEXT NOT NULL,
      request_id TEXT NOT NULL,
      receipt_id TEXT NOT NULL UNIQUE,
      ciphertext BLOB NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (owner_hash, request_id)
    );
    CREATE INDEX IF NOT EXISTS photo_reports_by_date ON photo_reports(created_at);
  `)
  const removeExpired = db.prepare('DELETE FROM photo_reports WHERE created_at <= ?')
  const legacy = db
    .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='corrections'")
    .get()
  const removeLegacyExpired = legacy && db.prepare('DELETE FROM corrections WHERE created_at <= ?')
  function prune() {
    const cutoff = Date.now() - retentionMs
    removeExpired.run(cutoff)
    removeLegacyExpired?.run(cutoff)
  }
  prune()

  const previous = db.prepare(
    'SELECT receipt_id, created_at, ciphertext = ? AS identical FROM photo_reports WHERE owner_hash=? AND request_id=?',
  )
  const usage = db.prepare(
    'SELECT count(*) AS records, coalesce(sum(length(ciphertext)), 0) AS bytes FROM photo_reports',
  )
  const insert = db.prepare(`
    INSERT INTO photo_reports (owner_hash, request_id, receipt_id, ciphertext, created_at)
    VALUES (?, ?, ?, ?, ?)
  `)
  const owned = db.prepare(`
    SELECT receipt_id, created_at, ciphertext FROM photo_reports
    WHERE owner_hash=? AND receipt_id=? AND created_at>?
  `)

  const ownedByRequest = db.prepare(`
    SELECT receipt_id, created_at, ciphertext FROM photo_reports
    WHERE owner_hash=? AND request_id=? AND created_at>?
  `)

  function save(owner, body) {
    const { requestId, bytes } = readEnvelope(body)
    db.exec('BEGIN IMMEDIATE')
    try {
      prune()
      let row = previous.get(bytes, owner, requestId)
      const created = !row
      if (row) {
        if (!row.identical) fail(409, '사진이나 주소가 변경됐어요. 새 요청으로 제출해 주세요.')
      } else {
        const stored = usage.get()
        if (stored.records >= maxRecords || stored.bytes + bytes.length > maxStoredBytes)
          fail(503, '서버 저장 공간이 가득 찼어요. 잠시 후 다시 시도해 주세요.')
        row = { receipt_id: randomUUID(), created_at: Date.now() }
        insert.run(owner, requestId, row.receipt_id, bytes, row.created_at)
      }
      db.exec('COMMIT')
      return { created, receipt: receipt(row) }
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  function get(owner, id, byRequest) {
    const statement = byRequest ? ownedByRequest : owned
    const row = statement.get(owner, id.toLowerCase(), Date.now() - retentionMs)
    if (!row) fail(404, '이 기기에서 확인할 수 있는 사진 제보가 없어요.')
    return { ...receipt(row), ciphertext: Buffer.from(row.ciphertext).toString('base64') }
  }
  return { save, get, prune, close: () => db.close() }
}
