import { deletePhotoData } from './photoStore'
export { listPhotoReports, savePhotoReport, type PhotoReportEntry } from './photoStore'

export type Receipt = { id: string; createdAt: number }
export type PrivacyInquiry = Receipt & { category: string; message: string; receiptId: string }

const prefix = (userId: string) => `gilmok.report.v1.${encodeURIComponent(userId)}.`
const inquiryPrefix = (userId: string) => `${prefix(userId)}inquiry.`

function parseRecord(value: string | null): (Receipt & Partial<PrivacyInquiry>) | null {
  if (!value) return null
  try {
    const record = JSON.parse(value)
    if (
      typeof record?.id !== 'string' ||
      typeof record.createdAt !== 'number' ||
      !Number.isFinite(new Date(record.createdAt).getTime())
    )
      return null
    return record
  } catch {
    return null
  }
}

function newId(label: string) {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  return `${label}-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`
}

export function listPrivacyInquiries(userId: string): PrivacyInquiry[] {
  const records: PrivacyInquiry[] = []
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(inquiryPrefix(userId))) continue
    const entry = parseRecord(localStorage.getItem(key))
    if (
      entry &&
      typeof entry.category === 'string' &&
      typeof entry.message === 'string' &&
      typeof entry.receiptId === 'string'
    ) {
      records.push({
        id: entry.id,
        createdAt: entry.createdAt,
        category: entry.category,
        message: entry.message,
        receiptId: entry.receiptId,
      })
    }
  }
  return records.sort((a, b) => b.createdAt - a.createdAt)
}

export function savePrivacyInquiry(
  userId: string,
  draft: Pick<PrivacyInquiry, 'category' | 'message' | 'receiptId'>,
) {
  const record: PrivacyInquiry = { ...draft, id: newId('Q'), createdAt: Date.now() }
  localStorage.setItem(`${inquiryPrefix(userId)}${record.id}`, JSON.stringify(record))
  return record
}

export async function deleteReportData(userId: string) {
  await deletePhotoData(userId)
  const keys = Object.keys(localStorage).filter((key) => key.startsWith(prefix(userId)))
  for (const key of keys) localStorage.removeItem(key)
}
