import { useState, type FormEvent } from 'react'
import {
  Camera,
  Check,
  ChevronRight,
  FileCheck2,
  FileText,
  Inbox,
  LockKeyhole,
  MessageSquareText,
  ShieldCheck,
} from 'lucide-react'
import {
  createExampleReceipt,
  listPrivacyInquiries,
  readReceipt,
  savePrivacyInquiry,
  type PrivacyInquiry,
  type Receipt,
} from './reportStore'
import './reports.css'

interface Props {
  screen: string
  go: (screen: string) => void
  back: () => void
  userId: string
}

const storageError =
  '이 기기의 저장 공간을 사용할 수 없어요. 브라우저 설정을 확인한 뒤 다시 시도해 주세요.'
const formatDate = (time: number) =>
  new Intl.DateTimeFormat('ko-KR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Seoul',
  }).format(time)

function ReportGuide({ go }: Pick<Props, 'go'>) {
  return (
    <section className="flow-page report-page">
      <header>
        <h1 className="flow-title">제보 안내</h1>
        <p className="flow-description">
          제보 전에 공개 범위와 개인정보 보호 방법을 확인해 주세요.
        </p>
      </header>
      <div className="panel report-guide">
        <div className="report-guide-row">
          <span className="report-icon">
            <ShieldCheck aria-hidden="true" />
          </span>
          <div>
            <h2>제보자는 익명으로 표시돼요</h2>
            <p>이름, 이메일, 연락처는 다른 이용자에게 공개되지 않아요.</p>
          </div>
        </div>
        <div className="report-guide-row">
          <span className="report-icon report-icon-violet">
            <Camera aria-hidden="true" />
          </span>
          <div>
            <h2>얼굴과 차량번호를 보호해 주세요</h2>
            <p>
              다른 사람을 알아볼 수 있는 정보는 가려 주세요. 사진과 위치를 첨부하는 기능은 베타에서
              제공하지 않아요.
            </p>
          </div>
        </div>
        <div className="report-guide-row">
          <span className="report-icon report-icon-blue">
            <FileCheck2 aria-hidden="true" />
          </span>
          <div>
            <h2>접수 내역은 본인만 볼 수 있어요</h2>
            <p>내 제보에서 접수번호와 상태를 확인하고 개인정보 문의를 작성할 수 있어요.</p>
          </div>
        </div>
      </div>
      <div className="report-actions">
        <button className="primary-button" onClick={() => go('reports')}>
          내 제보 보기 <ChevronRight size={18} />
        </button>
        <button className="text-button" onClick={() => go('home')}>
          홈으로
        </button>
      </div>
    </section>
  )
}

function Receipts({
  go,
  userId,
  initialReceipt,
  initialError,
}: Pick<Props, 'go' | 'userId'> & { initialReceipt: Receipt | null; initialError: string }) {
  const [receipt, setReceipt] = useState(initialReceipt)
  const [error, setError] = useState(initialError)
  const showExample = () => {
    try {
      setReceipt(createExampleReceipt(userId))
      setError('')
    } catch {
      setError(storageError)
    }
  }
  return (
    <section className="flow-page report-page">
      <header>
        <h1 className="flow-title">내 제보</h1>
        <p className="flow-description">이 계정의 접수 내역을 확인해 보세요.</p>
      </header>
      {receipt ? (
        <article className="panel report-receipt">
          <div className="report-receipt-heading">
            <span className="report-icon">
              <FileCheck2 aria-hidden="true" />
            </span>
            <div>
              <h2>접수 내역 예시</h2>
              <p>이 기기에 저장된 베타 예시예요.</p>
            </div>
          </div>
          <dl className="report-details">
            <div>
              <dt>접수번호</dt>
              <dd>{receipt.id}</dd>
            </div>
            <div>
              <dt>예시 생성 일시</dt>
              <dd>{formatDate(receipt.createdAt)}</dd>
            </div>
            <div>
              <dt>예시 상태</dt>
              <dd>
                <span className="report-status">
                  <Check size={13} /> 접수 완료
                </span>
              </dd>
            </div>
          </dl>
          <button className="report-contact" onClick={() => go('privacy')}>
            <MessageSquareText size={18} /> 이 건에 대해 개인정보 문의 <ChevronRight size={16} />
          </button>
        </article>
      ) : (
        <div className="panel report-empty">
          <span className="report-empty-icon">
            <Inbox size={30} aria-hidden="true" />
          </span>
          <h2>아직 접수한 제보가 없어요</h2>
          <p>
            베타용 예시로 접수번호와 상태가
            <br />
            어떻게 표시되는지 확인할 수 있어요.
          </p>
          <button className="secondary-button" onClick={showExample}>
            접수 예시 보기
          </button>
        </div>
      )}
      {error && (
        <p className="report-error" role="alert">
          {error}
        </p>
      )}
      <div className="report-actions">
        <button className="primary-button" onClick={() => go('home')}>
          홈으로
        </button>
        {!receipt && (
          <button className="text-button" onClick={() => go('privacy')}>
            개인정보 문의
          </button>
        )}
      </div>
    </section>
  )
}

const categories = [
  '사진·개인정보 삭제 요청',
  '내 계정 정보 문의',
  '구독 결제·환불 문의',
  '기타 개인정보 문의',
]

function Inquiries({
  userId,
  go,
  receipt,
  initialError,
}: Pick<Props, 'userId' | 'go'> & { receipt: Receipt | null; initialError: string }) {
  const [history] = useState(() => {
    try {
      return { entries: listPrivacyInquiries(userId), error: '' }
    } catch {
      return { entries: [] as PrivacyInquiry[], error: storageError }
    }
  })
  const [entries, setEntries] = useState(history.entries)
  const [category, setCategory] = useState(categories[0])
  const [message, setMessage] = useState('')
  const [receiptId, setReceiptId] = useState(receipt?.id ?? '')
  const [error, setError] = useState(initialError || history.error)
  const [saved, setSaved] = useState(false)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!message.trim()) {
      setError('문의 내용을 입력해 주세요.')
      return
    }
    try {
      const record = savePrivacyInquiry(userId, { category, receiptId, message: message.trim() })
      setEntries((previous) => [record, ...previous])
      setError('')
      setSaved(true)
    } catch {
      setError(storageError)
    }
  }
  return (
    <section className="flow-page report-page">
      <header>
        <h1 className="flow-title">개인정보 문의</h1>
        <p className="flow-description">
          개인정보 삭제 요청과 구독 결제·환불 문의를 작성할 수 있어요.
        </p>
      </header>
      {saved ? (
        <div className="panel report-empty" role="status">
          <span className="report-empty-icon">
            <Check size={30} />
          </span>
          <h2>문의 초안을 저장했어요</h2>
          <p>
            이 기기의 내 문의에서 확인할 수 있어요.
            <br />
            담당자에게 보내는 기능은 준비 중이에요.
          </p>
          <button
            className="secondary-button"
            onClick={() => {
              setSaved(false)
              setMessage('')
            }}
          >
            새 문의 작성
          </button>
        </div>
      ) : (
        <form className="panel report-form" onSubmit={submit}>
          <div className="report-notice">
            <LockKeyhole size={19} aria-hidden="true" />
            <p>
              베타에서는 문의가 이 기기에만 저장돼요. 이름, 연락처, 실제 차량번호는 입력하지 마세요.
            </p>
          </div>
          <label htmlFor="inquiry-category">문의 유형</label>
          <select
            id="inquiry-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {categories.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          {receipt && (
            <>
              <label htmlFor="inquiry-receipt">관련 접수번호</label>
              <select
                id="inquiry-receipt"
                value={receiptId}
                onChange={(e) => setReceiptId(e.target.value)}
              >
                <option value="">해당 없음</option>
                <option value={receipt.id}>{receipt.id} (예시)</option>
              </select>
            </>
          )}
          <label htmlFor="inquiry-content">문의 내용</label>
          <textarea
            id="inquiry-content"
            value={message}
            rows={4}
            required
            maxLength={1000}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="어떤 도움이 필요하신가요?"
          />
          <span className="report-length">{message.length.toLocaleString()} / 1,000</span>
          <button className="primary-button" type="submit">
            문의 초안 저장
          </button>
        </form>
      )}
      {error && (
        <p className="report-error" role="alert">
          {error}
        </p>
      )}
      {entries.length > 0 && (
        <section className="panel report-history">
          <h2>
            내 문의 <span>{entries.length}</span>
          </h2>
          {entries.map((entry) => (
            <details key={entry.id}>
              <summary>
                <FileText size={18} />
                <div>
                  <strong>{entry.category}</strong>
                  <small>기기 저장 · {formatDate(entry.createdAt)}</small>
                </div>
                <ChevronRight size={17} />
              </summary>
              <div className="report-message">
                {entry.receiptId && <small>관련 접수번호 {entry.receiptId}</small>}
                <p>{entry.message}</p>
              </div>
            </details>
          ))}
        </section>
      )}
      <div className="report-actions">
        <button className="text-button" onClick={() => go('home')}>
          홈으로
        </button>
      </div>
    </section>
  )
}

function AccountReportPage({ screen, go, userId }: Props) {
  const [initial] = useState(() => {
    try {
      return { receipt: readReceipt(userId), error: '' }
    } catch {
      return { receipt: null, error: storageError }
    }
  })
  return screen === 'reports' ? (
    <Receipts
      userId={userId}
      go={go}
      initialReceipt={initial.receipt}
      initialError={initial.error}
    />
  ) : (
    <Inquiries userId={userId} go={go} receipt={initial.receipt} initialError={initial.error} />
  )
}

export default function ReportScreens(props: Props) {
  if (props.screen === 'report') return <ReportGuide go={props.go} />
  return <AccountReportPage key={`${props.userId}:${props.screen}`} {...props} />
}
