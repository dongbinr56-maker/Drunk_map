import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Camera, ImagePlus, Trash2 } from 'lucide-react'
import { positionAtShutter, type PhotoCoordinates } from './photoPosition'

const maxFileBytes = 12 * 1024 * 1024
const maxJpegBytes = 600 * 1024
const acceptedImages = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif'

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
  throw new Error('사진 용량이 너무 커요. 사진 크기를 줄인 후 다시 선택해 주세요.')
}

export type PhotoCaptureValue = { photo: string; coordinates: PhotoCoordinates | null }

type Props = {
  value: PhotoCaptureValue | null
  onChange: (value: PhotoCaptureValue | null) => void
  onBusy: (busy: boolean) => void
}

export default function PhotoCapture({ value, onChange, onBusy }: Props) {
  const [mode, setMode] = useState<'idle' | 'requesting' | 'live' | 'reading' | 'locating'>('idle')
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const generation = useRef(0)
  const activeStream = useRef<MediaStream | null>(null)
  const video = useRef<HTMLVideoElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const cameraFile = useRef<HTMLInputElement>(null)
  const locationRequest = useRef<AbortController | null>(null)

  function stopStream() {
    activeStream.current?.getTracks().forEach((track) => track.stop())
    activeStream.current = null
    if (video.current) video.current.srcObject = null
  }

  useEffect(() => {
    return () => {
      generation.current++
      stopStream()
      locationRequest.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (mode === 'live' && video.current) video.current.srcObject = activeStream.current
  }, [mode])

  function finish() {
    generation.current++
    stopStream()
    locationRequest.current?.abort()
    locationRequest.current = null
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

  async function capture() {
    const frame = video.current
    if (!frame || !ready || !activeStream.current) return
    const token = ++generation.current
    const shutter = Date.now()
    try {
      const photo = encodePhoto(frame, frame.videoWidth, frame.videoHeight)
      stopStream()
      setMode('locating')
      const controller = new AbortController()
      locationRequest.current = controller
      const coordinates = await positionAtShutter(shutter, controller.signal)
      if (generation.current !== token) return
      onChange({ photo, coordinates })
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : '촬영에 실패했어요.')
    } finally {
      if (generation.current === token) finish()
    }
  }

  async function loadFile(event: ChangeEvent<HTMLInputElement>) {
    const source = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!source) return
    setError('')
    const accepted = source.type
      ? /^image\/(jpeg|png|webp|heic|heif)$/i.test(source.type)
      : /\.(jpe?g|png|webp|heic|heif)$/i.test(source.name)
    if (source.size > maxFileBytes || !accepted) {
      setError('12MB 이하의 JPG, PNG, WebP, HEIC 사진을 선택해 주세요.')
      return
    }
    const token = ++generation.current
    setMode('reading')
    onBusy(true)
    const url = URL.createObjectURL(source)
    try {
      const image = new Image()
      image.src = url
      const [, coordinates] = await Promise.all([
        image.decode(),
        import('./photoExif')
          .then(({ embeddedPosition }) => embeddedPosition(source))
          .catch(() => null),
      ])
      if (generation.current !== token) return
      onChange({ photo: encodePhoto(image, image.naturalWidth, image.naturalHeight), coordinates })
    } catch {
      if (generation.current === token) {
        setError('이 브라우저에서 사진을 읽을 수 없어요. JPG로 저장한 뒤 다시 선택해 주세요.')
      }
    } finally {
      URL.revokeObjectURL(url)
      if (generation.current === token) finish()
    }
  }

  return (
    <section className="photo-capture" aria-labelledby="photo-capture-title">
      <h2 id="photo-capture-title">사진</h2>
      <p>직접 찍으면 촬영 순간의 위치를, 앨범에서는 사진에 기록된 위치를 사용해요.</p>
      <input
        ref={file}
        type="file"
        hidden
        accept={acceptedImages}
        aria-label="사진 파일"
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
      {mode === 'idle' && value && <img src={value.photo} alt="선택한 사진" />}
      {mode === 'idle' ? (
        <div className="photo-capture-actions">
          <button type="button" className="secondary-button" onClick={openCamera}>
            <Camera size={17} />
            카메라 열기
          </button>
          <button type="button" className="secondary-button" onClick={() => file.current?.click()}>
            <ImagePlus size={17} />
            사진 선택
          </button>
          {value && (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setError('')
                onChange(null)
              }}
            >
              <Trash2 size={16} />
              사진 빼기
            </button>
          )}
        </div>
      ) : (
        <div className="photo-capture-actions">
          {mode === 'live' && (
            <button type="button" className="secondary-button" disabled={!ready} onClick={capture}>
              촬영하기
            </button>
          )}
          {mode !== 'live' && (
            <span role="status">
              {mode === 'reading' && '사진을 읽고 있어요.'}
              {mode === 'requesting' && '기기에서 카메라 사용을 허용해 주세요.'}
              {mode === 'locating' && '촬영 위치를 확인하고 있어요.'}
            </span>
          )}
          {mode === 'locating' && (
            <button
              type="button"
              className="text-button"
              onClick={() => locationRequest.current?.abort()}
            >
              주소 직접 입력
            </button>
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
