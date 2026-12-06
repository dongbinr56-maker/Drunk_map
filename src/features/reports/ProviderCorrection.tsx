import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, ShieldCheck } from 'lucide-react'
import { apiAvailable, apiUrl } from '../../app/api'
import { providers } from '../drivers/providers'
import CorrectionPhoto from './CorrectionPhoto'
import { saveCorrectionReceipt, type CorrectionReceipt } from './reportStore'

type Props = { userId: string; go: (screen: string) => void }
type ReceiptResponse = { receiptId: string; createdAt: number; status: string }

function isReceipt(value: unknown): value is ReceiptResponse {
  if (!value || typeof value !== 'object') return false
  const receipt = value as Partial<ReceiptResponse>
  return (
    receipt.status === 'received' &&
    typeof receipt.receiptId === 'string' &&
    receipt.receiptId.length > 0 &&
    typeof receipt.createdAt === 'number' &&
    Number.isFinite(new Date(receipt.createdAt).getTime())
  )
}

function newRequestId() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-')
}

export default function ProviderCorrection({ userId, go }: Props) {
  const [providerName, setProviderName] = useState('')
  const [issue, setIssue] = useState<'phone' | 'closed'>('phone')
  const [correctedPhone, setCorrectedPhone] = useState('')
  const [photo, setPhoto] = useState('')
  const [busyPhoto, setBusyPhoto] = useState(false)
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState('')
  const [receipt, setReceipt] = useState<CorrectionReceipt | null>(null)
  const active = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      active.current?.abort()
    },
    [],
  )
  const requestId = useRef('')
  const provider = providers.find((entry) => entry.name === providerName)

  function changed() {
    requestId.current = ''
    setMessage('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (active.current || busyPhoto || !provider || !apiAvailable) return
    const phone = correctedPhone.trim().replace(/[\s-]+/g, '')
    if (issue === 'phone' && phone && !/^\d{8,11}$/.test(phone)) {
      setMessage('업체 공개 전화번호를 숫자 8~11자리로 입력해 주세요.')
      return
    }
    setSending(true)
    setMessage('')
    const controller = new AbortController()
    active.current = controller
    const timeout = window.setTimeout(() => controller.abort(), 25000)
    try {
      requestId.current ||= newRequestId()
      const response = await fetch(apiUrl('/provider-corrections'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        credentials: 'omit',
        body: JSON.stringify({
          requestId: requestId.current,
          providerName,
          issue,
          ...(issue === 'phone' && phone ? { correctedPhone: phone } : {}),
          ...(photo ? { photo } : {}),
        }),
      })
      const json: unknown = await response.json().catch(() => null)
      if (!response.ok || !isReceipt(json)) {
        const reason =
          json && typeof json === 'object' && 'message' in json && typeof json.message === 'string'
            ? json.message
            : '접수 확인을 받지 못했어요. 입력 내용을 확인하고 다시 시도해 주세요.'
        throw new Error(reason)
      }
      if (controller.signal.aborted) return
      const entry = { id: json.receiptId, createdAt: json.createdAt, providerName, issue }
      setReceipt(entry)
      setPhoto('')
      try {
        saveCorrectionReceipt(userId, entry)
      } catch {
        setMessage(
          '서버 접수는 완료됐어요. 이 기기에 내역을 보관할 수 없어 접수번호를 따로 기록해 주세요.',
        )
      }
    } catch (error) {
      setMessage(
        error instanceof TypeError || (error instanceof DOMException && error.name === 'AbortError')
          ? '서버에 접수를 확인할 수 없어요. 연결을 확인한 뒤 다시 시도해 주세요.'
          : error instanceof Error
            ? error.message
            : '접수에 실패했어요. 다시 시도해 주세요.',
      )
    } finally {
      clearTimeout(timeout)
      active.current = null
      setSending(false)
    }
  }

  return (
    <section className="flow-page report-page">
      <header>
        <h1 className="flow-title">제보 안내</h1>
        <p className="flow-description">
          길목에 등록된 대리운전 업체의 전화번호나 영업 정보가 달라졌다면 알려 주세요.
        </p>
      </header>
      {receipt ? (
        <div className="panel report-empty correction-success" role="status">
          <span className="report-empty-icon">
            <Check aria-hidden="true" />
          </span>
          <h2>업체 정보 정정을 접수했어요</h2>
          <p>
            {receipt.providerName} · {receipt.issue === 'phone' ? '전화번호 오류' : '영업 종료'}
            <br />
            접수번호 <strong>{receipt.id}</strong>
          </p>
          {message && <p>{message}</p>}
          <button className="primary-button" onClick={() => go('reports')}>
            내 제보 보기
          </button>
        </div>
      ) : (
        <form className="panel report-form correction-form" onSubmit={submit}>
          <div className="report-notice">
            <ShieldCheck size={19} aria-hidden="true" />
            <p>
              {apiAvailable
                ? '업체 정보와 첨부 사진은 운영팀에만 전달되며 서버에 최대 30일 보관돼요. 접수번호는 이 기기의 내 제보에 저장돼요.'
                : '지금은 기기에서 정정 양식과 사진 미리보기를 체험할 수 있어요. 사진은 화면을 떠나면 사라져요.'}
            </p>
          </div>
          <fieldset disabled={sending}>
            <label htmlFor="correction-provider">시범 업체</label>
            <select
              id="correction-provider"
              required
              value={providerName}
              onChange={(e) => {
                changed()
                setProviderName(e.target.value)
              }}
            >
              <option value="">업체를 선택해 주세요</option>
              {providers.map((entry) => (
                <option key={entry.name} value={entry.name}>
                  {entry.name}
                </option>
              ))}
            </select>
            {provider && <p className="correction-help">등록된 전화번호 {provider.phone}</p>}
            <label htmlFor="correction-issue">정정 유형</label>
            <select
              id="correction-issue"
              value={issue}
              onChange={(e) => {
                changed()
                setIssue(e.target.value as 'phone' | 'closed')
              }}
            >
              <option value="phone">전화번호 오류</option>
              <option value="closed">영업 종료</option>
            </select>
            {issue === 'phone' && (
              <>
                <label htmlFor="corrected-phone">
                  새 업체 전화번호 <small>선택</small>
                </label>
                <input
                  className="field"
                  type="tel"
                  inputMode="tel"
                  id="corrected-phone"
                  autoComplete="off"
                  maxLength={17}
                  placeholder="업체가 공개한 번호"
                  value={correctedPhone}
                  onChange={(e) => {
                    changed()
                    setCorrectedPhone(e.target.value)
                  }}
                />
              </>
            )}
            <CorrectionPhoto
              photo={photo}
              onChange={(next) => {
                changed()
                setPhoto(next)
              }}
              onBusy={setBusyPhoto}
            />
            {message && (
              <p role="alert" className="report-error">
                {message}
              </p>
            )}
            <button
              className="primary-button"
              type="submit"
              disabled={busyPhoto || !provider || sending || !apiAvailable}
            >
              {sending ? '접수하는 중…' : '정정 요청 접수'}
            </button>
          </fieldset>
          {!apiAvailable && (
            <p className="correction-help" role="status">
              현재 화면에는 정정 접수 서버가 연결되어 있지 않아요.
            </p>
          )}
        </form>
      )}
      <div className="report-actions">
        {!receipt && (
          <button className="secondary-button" onClick={() => go('reports')}>
            내 제보 보기
          </button>
        )}
        <button className="text-button" onClick={() => go('home')}>
          홈으로
        </button>
      </div>
    </section>
  )
}
