import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, MapPin } from 'lucide-react'
import { apiAvailable } from '../../app/api'
import PhotoCapture, { type PhotoCaptureValue } from './PhotoCapture'
import { resolvePhotoAddress } from './photoAddress'
import { savePhotoReport, type PhotoReportEntry } from './reportStore'

type Props = { userId: string; go: (screen: string) => void }

export default function PhotoReport({ userId, go }: Props) {
  const [capture, setCapture] = useState<PhotoCaptureValue | null>(null)
  const [busyPhoto, setBusyPhoto] = useState(false)
  const [address, setAddress] = useState('')
  const [locating, setLocating] = useState(false)
  const [locationHelp, setLocationHelp] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState<PhotoReportEntry | null>(null)
  const lookup = useRef<AbortController | null>(null)
  const inFlight = useRef(false)
  const requestId = useRef('')

  useEffect(() => () => lookup.current?.abort(), [])

  async function changePhoto(next: PhotoCaptureValue | null) {
    lookup.current?.abort()
    setCapture(next)
    setAddress('')
    setError('')
    setLocationHelp('')
    requestId.current = ''
    setLocating(Boolean(next?.coordinates))
    if (!next) return
    if (!next.coordinates) {
      setLocationHelp('촬영 위치를 확인할 수 없어요. 사진을 찍은 곳의 주소를 입력해 주세요.')
      return
    }
    const controller = new AbortController()
    lookup.current = controller
    try {
      const resolved = await resolvePhotoAddress(next.coordinates, controller.signal)
      if (!controller.signal.aborted) {
        setAddress(resolved)
        setLocationHelp('촬영 주소를 확인하고 필요하면 도로명과 번지를 덧붙여 주세요.')
      }
    } catch (reason) {
      if (!controller.signal.aborted) {
        setLocationHelp(
          reason instanceof Error && !(reason instanceof TypeError)
            ? reason.message
            : '주소를 찾지 못했어요. 촬영 주소를 입력해 주세요.',
        )
      }
    } finally {
      if (!controller.signal.aborted) setLocating(false)
    }
  }

  const ready = Boolean(capture && address.trim() && !busyPhoto && !locating && !sending)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!ready || !capture || inFlight.current) return
    inFlight.current = true
    setSending(true)
    setError('')
    try {
      requestId.current ||= crypto.randomUUID()
      const entry = await savePhotoReport(
        userId,
        { address: address.trim(), photo: capture.photo },
        requestId.current,
      )
      setSaved(entry)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '저장하지 못했어요. 다시 시도해 주세요.')
    } finally {
      inFlight.current = false
      setSending(false)
    }
  }

  return (
    <section className="flow-page report-page">
      <header>
        <h1 className="flow-title">사진 제보</h1>
        <p className="flow-description">
          {apiAvailable
            ? '촬영 위치는 주소 조회에 사용해요. 사진과 주소는 암호화해 내 제보에 올려요.'
            : '사진과 촬영 주소를 이 브라우저의 내 제보에 저장해요.'}
        </p>
      </header>
      {saved ? (
        <div className="panel report-empty" role="status">
          <span className="report-empty-icon">
            <Check size={28} aria-hidden="true" />
          </span>
          <h2>
            {saved.storage === 'server' ? '사진 제보를 올렸어요' : '이 브라우저에 저장했어요'}
          </h2>
          <button className="primary-button" onClick={() => go('reports')}>
            내 제보 보기
          </button>
        </div>
      ) : (
        <form className="panel report-form photo-report-form" onSubmit={submit}>
          <fieldset disabled={sending}>
            <PhotoCapture value={capture} onChange={changePhoto} onBusy={setBusyPhoto} />
            <div className="photo-report-address">
              <label htmlFor="photo-address">
                <MapPin size={17} aria-hidden="true" />
                촬영 주소
              </label>
              <input
                id="photo-address"
                className="field"
                type="text"
                value={address}
                disabled={!capture || locating}
                autoComplete="off"
                required
                maxLength={160}
                aria-describedby={locationHelp || locating ? 'photo-location-help' : undefined}
                placeholder={capture ? '사진을 찍은 곳의 주소' : '사진을 먼저 추가해 주세요'}
                onChange={(event) => {
                  setAddress(event.target.value)
                  setError('')
                  requestId.current = ''
                }}
              />
              {(locationHelp || locating) && (
                <p id="photo-location-help" className="photo-help" role="status">
                  {locating ? '촬영 위치의 주소를 찾고 있어요.' : locationHelp}
                </p>
              )}
              {capture?.coordinates && (
                <a
                  className="address-source"
                  href={import.meta.env.BASE_URL + 'address/NOTICE.txt'}
                  target="_blank"
                  rel="noreferrer"
                >
                  주소 자료 출처<span className="sr-only"> (새 창)</span>
                </a>
              )}
            </div>
            {error && (
              <p className="report-error" role="alert">
                {error}
              </p>
            )}
            <button className="primary-button" type="submit" disabled={!ready}>
              {sending ? '저장하는 중…' : apiAvailable ? '사진 제보 올리기' : '이 브라우저에 저장'}
            </button>
          </fieldset>
        </form>
      )}
      {!saved && (
        <div className="report-actions">
          <button className="text-button" onClick={() => go('reports')}>
            내 제보 보기
          </button>
        </div>
      )}
    </section>
  )
}
