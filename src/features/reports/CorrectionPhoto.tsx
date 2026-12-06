import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Camera, ImagePlus, Trash2 } from 'lucide-react'

const maxFileBytes = 12 * 1024 * 1024
const maxJpegBytes = 600 * 1024

function encodePhoto(source: HTMLVideoElement | HTMLImageElement, width: number, height: number) {
  if (!width || !height) throw new Error('사진을 읽지 못했어요.')
  const scale = Math.min(1, 1024 / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('사진을 변환할 수 없는 브라우저예요.')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  for (const quality of [0.82, 0.65, 0.45]) {
    const data = canvas.toDataURL('image/jpeg', quality)
    if (data.startsWith('data:image/jpeg;base64,') && data.length < (maxJpegBytes * 4) / 3) {
      return data
    }
  }
  throw new Error('사진 용량이 너무 커요. 안내문 부분만 가까이 촬영해 주세요.')
}

type Props = {
  photo: string
  onChange: (photo: string) => void
  onBusy: (busy: boolean) => void
}

export default function CorrectionPhoto({ photo, onChange, onBusy }: Props) {
  const [mode, setMode] = useState<'idle' | 'requesting' | 'live' | 'reading'>('idle')
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const generation = useRef(0)
  const activeStream = useRef<MediaStream | null>(null)
  const video = useRef<HTMLVideoElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const cameraFile = useRef<HTMLInputElement>(null)

  function stopStream() {
    activeStream.current?.getTracks().forEach((track) => track.stop())
    activeStream.current = null
    if (video.current) video.current.srcObject = null
  }

  useEffect(() => {
    return () => {
      generation.current++
      stopStream()
    }
  }, [])

  useEffect(() => {
    if (mode === 'live' && video.current) video.current.srcObject = activeStream.current
  }, [mode])

  function finish() {
    generation.current++
    stopStream()
    setReady(false)
    setMode('idle')
    onBusy(false)
  }

  async function openCamera() {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      cameraFile.current?.click()
      return
    }
    const token = ++generation.current
    setMode('requesting')
    onBusy(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' } },
      })
      if (token !== generation.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      activeStream.current = stream
      setMode('live')
    } catch {
      if (token !== generation.current) return
      finish()
      setError('카메라를 열 수 없어요. 브라우저 권한을 확인하거나 사진을 선택해 주세요.')
    }
  }

  function capture() {
    const frame = video.current
    if (!frame || !ready) return
    try {
      onChange(encodePhoto(frame, frame.videoWidth, frame.videoHeight))
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : '촬영에 실패했어요.')
    } finally {
      finish()
    }
  }

  async function loadFile(event: ChangeEvent<HTMLInputElement>) {
    const source = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!source) return
    setError('')
    if (source.size > maxFileBytes || !/^image\/(jpeg|png|webp)$/i.test(source.type)) {
      setError('12MB 이하의 JPG, PNG, WebP 사진을 선택해 주세요.')
      return
    }
    const token = ++generation.current
    setMode('reading')
    onBusy(true)
    const url = URL.createObjectURL(source)
    try {
      const image = new Image()
      image.src = url
      await image.decode()
      if (generation.current !== token) return
      onChange(encodePhoto(image, image.naturalWidth, image.naturalHeight))
    } catch {
      if (generation.current === token) setError('사진을 읽지 못했어요. 다른 사진을 선택해 주세요.')
    } finally {
      URL.revokeObjectURL(url)
      if (generation.current === token) finish()
    }
  }

  return (
    <section className="correction-photo" aria-labelledby="correction-photo-title">
      <h2 id="correction-photo-title">
        업체 안내문 사진 <small>선택</small>
      </h2>
      <p>전화번호나 영업 상태가 보이는 부분만 담아 주세요. 얼굴과 차량번호는 가려 주세요.</p>
      <input
        ref={file}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        aria-label="안내문 사진 파일"
        onChange={loadFile}
      />
      <input
        ref={cameraFile}
        type="file"
        hidden
        capture="environment"
        accept="image/*"
        aria-label="기기 카메라 촬영"
        onChange={loadFile}
      />
      {mode === 'live' && (
        <video
          aria-label="촬영 미리보기"
          ref={video}
          playsInline
          autoPlay
          muted
          onLoadedData={() => setReady(true)}
          onError={() => {
            finish()
            setError('카메라 영상을 표시하지 못했어요. 사진을 선택해 주세요.')
          }}
        />
      )}
      {mode === 'idle' && photo && <img src={photo} alt="접수할 업체 안내문 사진" />}
      {mode === 'idle' ? (
        <div className="correction-photo-actions">
          <button type="button" className="secondary-button" onClick={openCamera}>
            <Camera size={17} />
            카메라 열기
          </button>
          <button type="button" className="secondary-button" onClick={() => file.current?.click()}>
            <ImagePlus size={17} />
            사진 선택
          </button>
          {photo && (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setError('')
                onChange('')
              }}
            >
              <Trash2 size={16} />
              사진 빼기
            </button>
          )}
        </div>
      ) : (
        <div className="correction-photo-actions">
          {mode === 'live' && (
            <button type="button" className="secondary-button" disabled={!ready} onClick={capture}>
              촬영하기
            </button>
          )}
          {mode !== 'live' && (
            <span role="status">
              {mode === 'reading' ? '사진을 읽고 있어요.' : '기기에서 카메라 사용을 허용해 주세요.'}
            </span>
          )}
          <button type="button" className="text-button" onClick={finish}>
            취소
          </button>
        </div>
      )}
      {error && (
        <p className="report-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
