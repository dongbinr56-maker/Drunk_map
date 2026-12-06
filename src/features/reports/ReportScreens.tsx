import { useEffect, useState, type FormEvent } from 'react'
import { Camera, Check, ChevronRight, FileText, Images, LockKeyhole, MapPin } from 'lucide-react'
import {
  listPhotoReports,
  listPrivacyInquiries,
  savePrivacyInquiry,
  type PhotoReportEntry,
  type PrivacyInquiry,
} from './reportStore'
import PhotoReport from './PhotoReport'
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

function MyReports({ userId, go }: Pick<Props, 'userId' | 'go'>) {
  const [entries, setEntries] = useState<PhotoReportEntry[] | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setError('')
    listPhotoReports(userId).then(
      (records) => {
        if (active) setEntries(records)
      },
      (reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : storageError)
      },
    )
    return () => {
      active = false
    }
  }, [userId, attempt])

  return (
    <section className="flow-page report-page">
      <header>
        <h1 className="flow-title">내 제보</h1>
        <p className="flow-description">이 브라우저에서 내가 남긴 사진과 촬영 주소를 확인하세요.</p>
      </header>
      {error ? (
        <div className="panel report-empty">
          <p role="alert">{error}</p>
          <button className="secondary-button" onClick={() => setAttempt((value) => value + 1)}>
            다시 불러오기
          </button>
        </div>
      ) : entries === null ? (
        <p className="panel report-loading" role="status">
          내 제보를 불러오는 중이에요.
        </p>
      ) : entries.length === 0 ? (
        <div className="panel report-empty">
          <span className="report-empty-icon">
            <Images size={28} aria-hidden="true" />
          </span>
          <h2>아직 저장한 사진 제보가 없어요</h2>
          <button className="primary-button" onClick={() => go('report')}>
            <Camera size={18} aria-hidden="true" /> 사진 제보하기
          </button>
        </div>
      ) : (
        <>
          <div className="photo-report-list">
            {entries.map((entry) => (
              <figure className="panel photo-report-card" key={entry.id}>
                <img src={entry.photo} alt="저장한 제보 사진" loading="lazy" />
                <figcaption>
                  <MapPin size={17} aria-hidden="true" />
                  {entry.address}
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="report-actions">
            <button className="secondary-button" onClick={() => go('report')}>
              <Camera size={18} aria-hidden="true" /> 새 사진 제보
            </button>
          </div>
        </>
      )}
      <div className="report-actions">
        <button className="text-button" onClick={() => go('privacy')}>
          개인정보 문의
        </button>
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

function Inquiries({ userId, go }: Pick<Props, 'userId' | 'go'>) {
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
  const [error, setError] = useState(history.error)
  const [saved, setSaved] = useState(false)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!message.trim()) {
      setError('문의 내용을 입력해 주세요.')
      return
    }
    try {
      const record = savePrivacyInquiry(userId, {
        category,
        receiptId: '',
        message: message.trim(),
      })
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

export default function ReportScreens({ screen, userId, go }: Props) {
  if (screen === 'report') return <PhotoReport userId={userId} go={go} />
  if (screen === 'reports') return <MyReports userId={userId} go={go} />
  return <Inquiries userId={userId} go={go} />
}
