import { apiAvailable, apiUrl } from '../../app/api'

type PhotoContent = { address: string; photo: string }
export type PhotoReportEntry = PhotoContent & {
  id: string
  createdAt: number
  storage: 'device' | 'server'
}

type StoredPhoto = {
  requestId: string
  receiptId?: string
  createdAt: number
  storage: 'device' | 'pending' | 'server'
  ciphertext: Uint8Array<ArrayBuffer>
  key: CryptoKey
  owner: string
  endpoint: string
}

type Receipt = { receiptId: string; createdAt: number; status: 'received' }
const nameFor = (userId: string) => 'gilmok.photos.v1.' + encodeURIComponent(userId)
const endpoint = () => new URL(apiUrl('/photo-reports'), location.origin).href
const retention = 30 * 86400000
const storageError =
  '이 기기에 사진을 저장할 수 없어요. 브라우저의 저장 공간과 사이트 설정을 확인해 주세요.'

async function open(userId: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(nameFor(userId), 1)
    request.onupgradeneeded = () =>
      request.result.createObjectStore('photos', { keyPath: 'requestId' })
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => db.close()
      resolve(db)
    }
    request.onerror = () => reject(new Error(storageError))
  })
}

function transact<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
) {
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction('photos', mode)
    const request = run(tx.objectStore('photos'))
    tx.oncomplete = () => resolve(request.result)
    tx.onabort = () => reject(new Error(storageError))
  })
}

async function withDatabase<T>(userId: string, work: (db: IDBDatabase) => Promise<T>): Promise<T> {
  const db = await open(userId)
  try {
    return await work(db)
  } finally {
    db.close()
  }
}

export async function deletePhotoData(userId: string) {
  if (!globalThis.indexedDB) return
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(nameFor(userId))
    request.onsuccess = () => resolve()
    request.onerror = () => reject(new Error(storageError))
    request.onblocked = () => reject(new Error('다른 길목 탭을 닫고 다시 시도해 주세요.'))
  })
}

function base64(bytes: Uint8Array): string {
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192))
  }
  return btoa(binary)
}

async function prepare(content: PhotoContent, requestId: string): Promise<StoredPhoto> {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const body = new TextEncoder().encode(JSON.stringify(content))
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, body)
  const ciphertext = new Uint8Array(iv.length + encrypted.byteLength)
  ciphertext.set(iv)
  ciphertext.set(new Uint8Array(encrypted), iv.length)
  return {
    requestId,
    createdAt: Date.now(),
    key,
    ciphertext,
    storage: apiAvailable ? 'pending' : 'device',
    endpoint: apiAvailable ? endpoint() : '',
    owner: apiAvailable
      ? base64(crypto.getRandomValues(new Uint8Array(32)))
          .replace(/\+/g, '-')
          .replace(/\//g, '_')
          .replace(/=+$/, '')
      : '',
  }
}

async function storedContent(row: StoredPhoto): Promise<PhotoContent> {
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: row.ciphertext.subarray(0, 12) },
    row.key,
    row.ciphertext.subarray(12),
  )
  return JSON.parse(new TextDecoder().decode(plaintext))
}

async function readReceipt(response: Response): Promise<Receipt> {
  const json = await response.json().catch(() => null)
  if (
    response.ok &&
    json?.status === 'received' &&
    typeof json.receiptId === 'string' &&
    json.receiptId &&
    typeof json.createdAt === 'number' &&
    Number.isFinite(json.createdAt)
  )
    return json
  throw new Error(
    typeof json?.message === 'string'
      ? json.message
      : '저장 결과를 확인할 수 없어요. 다시 시도해 주세요.',
  )
}

async function confirm(userId: string, row: StoredPhoto, receipt: Receipt) {
  // Update only an existing entry. A response arriving after account deletion must not recreate it.
  await withDatabase(userId, (db) =>
    transact(db, 'readwrite', (store) => {
      const request = store.openCursor(row.requestId)
      request.onsuccess = () => {
        request.result?.update({
          ...row,
          storage: 'server',
          receiptId: receipt.receiptId,
          createdAt: receipt.createdAt,
        })
      }
      return request
    }),
  )
}

export async function savePhotoReport(
  userId: string,
  input: PhotoContent,
  requestId: string,
): Promise<PhotoReportEntry> {
  const address = input.address.trim()
  if (!address || address.length > 160 || !input.photo.startsWith('data:image/jpeg;base64,')) {
    throw new Error('촬영 주소와 사진을 확인해 주세요.')
  }
  const content = { address, photo: input.photo }
  const row = await withDatabase(userId, async (db) => {
    const existing: StoredPhoto | undefined = await transact(db, 'readonly', (store) =>
      store.get(requestId),
    )
    if (existing) return existing
    const prepared = await prepare(content, requestId)
    // Hold the same connection while sealing the image. Account deletion closes it before any later write.
    await transact(db, 'readwrite', (store) => store.add(prepared))
    return prepared
  })
  if (row.storage !== 'pending') {
    return {
      ...content,
      id: row.receiptId || row.requestId,
      createdAt: row.createdAt,
      storage: row.storage,
    }
  }
  if (!apiAvailable || row.endpoint !== endpoint())
    throw new Error('저장할 서버가 변경됐어요. 화면을 새로 열어 주세요.')
  let response: Response
  try {
    response = await fetch(row.endpoint, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + row.owner },
      body: JSON.stringify({ requestId, ciphertext: base64(row.ciphertext) }),
      signal: AbortSignal.timeout(25000),
    })
  } catch {
    throw new Error('서버에 연결할 수 없어요. 연결을 확인하고 다시 시도해 주세요.')
  }
  const receipt = await readReceipt(response)
  await confirm(userId, row, receipt)
  return { ...content, id: receipt.receiptId, createdAt: receipt.createdAt, storage: 'server' }
}

export async function listPhotoReports(userId: string): Promise<PhotoReportEntry[]> {
  const rows: StoredPhoto[] = await withDatabase(userId, (db) =>
    transact(db, 'readonly', (store) => store.getAll()),
  )
  const entries: PhotoReportEntry[] = []
  let recoveryUnavailable = false
  for (const row of rows) {
    if (row.storage !== 'device' && row.createdAt <= Date.now() - retention) {
      await withDatabase(userId, (db) =>
        transact(db, 'readwrite', (store) => store.delete(row.requestId)),
      )
      continue
    }
    if (row.storage === 'pending') {
      if (recoveryUnavailable || !apiAvailable || row.endpoint !== endpoint()) continue
      // The server may have saved a POST even if the browser never received its response.
      let receipt: Receipt
      try {
        const response = await fetch(row.endpoint + '/by-request/' + row.requestId, {
          headers: { Authorization: 'Bearer ' + row.owner },
          credentials: 'omit',
          signal: AbortSignal.timeout(8000),
        })
        if (response.status === 404) continue
        receipt = await readReceipt(response)
      } catch {
        recoveryUnavailable = true
        continue
      }
      await confirm(userId, row, receipt)
      row.storage = 'server'
      row.receiptId = receipt.receiptId
      row.createdAt = receipt.createdAt
    }
    entries.push({
      ...(await storedContent(row)),
      id: row.receiptId || row.requestId,
      createdAt: row.createdAt,
      storage: row.storage,
    })
  }
  if (recoveryUnavailable && !entries.length) {
    throw new Error('서버에서 사진의 저장 여부를 확인하지 못했어요. 연결 후 다시 불러와 주세요.')
  }
  return entries.sort((a, b) => b.createdAt - a.createdAt)
}
