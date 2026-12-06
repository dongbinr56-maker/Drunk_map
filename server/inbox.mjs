// Operator-only inspection runs on the host with filesystem access to the private inbox.
import { DatabaseSync } from 'node:sqlite'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const [receiptId, destination] = process.argv.slice(2)
const db = new DatabaseSync(resolve(process.env.DATA_DIR || 'api-data', 'corrections.sqlite'), {
  readOnly: true,
})
try {
  if (receiptId && destination) {
    const row = db.prepare('SELECT photo FROM corrections WHERE receipt_id=?').get(receiptId)
    if (!row?.photo) throw new Error('이 접수번호에 사진이 없습니다.')
    writeFileSync(destination, row.photo, { flag: 'wx', mode: 0o600 })
    console.log('첨부 사진을 저장했습니다.')
  } else if (receiptId) {
    throw new Error('사진 내보내기: npm run inbox -- <접수번호> <새 JPEG 파일 경로>')
  } else {
    const rows = db
      .prepare(
        `SELECT receipt_id, provider, issue, phone, created_at, photo IS NOT NULL AS has_photo
      FROM corrections ORDER BY created_at DESC LIMIT 100`,
      )
      .all()
    console.table(
      rows.map((row) => ({ ...row, created_at: new Date(row.created_at).toISOString() })),
    )
  }
} finally {
  db.close()
}
