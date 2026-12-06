import { useRef, useState } from 'react'
import {
  ArrowUpRight,
  CarFront,
  Check,
  ChevronDown,
  Copy,
  MapPin,
  Phone,
  Route,
  X,
} from 'lucide-react'
import { providers, type DriverProvider } from './providers'
import './drivers.css'

interface Props {
  screen: string
  go: (screen: string) => void
  back: () => void
  region: string
  chooseRegion: () => void
}

function ProviderCard({ provider }: { provider: DriverProvider }) {
  const [copyMessage, setCopyMessage] = useState('')
  const number = useRef<HTMLSpanElement>(null)
  async function copyPhone() {
    try {
      await navigator.clipboard.writeText(provider.phone)
      setCopyMessage('전화번호를 복사했어요.')
    } catch {
      if (number.current) {
        const range = document.createRange()
        range.selectNodeContents(number.current)
        const selection = window.getSelection()
        selection?.removeAllRanges()
        selection?.addRange(range)
      }
      setCopyMessage('표시된 전화번호를 선택해 복사해 주세요.')
    }
  }
  return (
    <article className="driver-card">
      <div className="driver-card-info">
        <span className="driver-icon">
          <CarFront size={23} aria-hidden="true" />
        </span>
        <div>
          <h2>{provider.name}</h2>
          <span ref={number} className="driver-phone">
            {provider.phone}
          </span>
        </div>
      </div>
      <a
        className="driver-call"
        href={`tel:${provider.phone.replaceAll('-', '')}`}
        aria-label={`${provider.name} ${provider.phone} 전화하기`}
      >
        <Phone size={16} aria-hidden="true" /> 전화
      </a>
      <div className="driver-card-actions">
        <button type="button" onClick={copyPhone} aria-label={`${provider.name} 번호 복사`}>
          <Copy size={14} /> 번호 복사
        </button>
        <a href={provider.source} target="_blank" rel="noopener noreferrer">
          업체 안내 <ArrowUpRight size={14} />
        </a>
      </div>
      <p className="driver-copy-status" role="status">
        {copyMessage}
      </p>
    </article>
  )
}

function Directory({ region, chooseRegion, go }: Pick<Props, 'region' | 'chooseRegion' | 'go'>) {
  const localProviders = providers.filter((provider) => region.startsWith(provider.region))
  return (
    <section className="flow-page driver-page">
      <header>
        <h1 className="flow-title">대리운전 업체</h1>
        <p className="flow-description">전화로 요금과 배차 가능 여부를 확인하세요.</p>
      </header>
      <div className="panel driver-directory">
        <div className="driver-filter">
          <span>
            <MapPin size={18} aria-hidden="true" /> {region || '지역 선택'}
          </span>
          <button onClick={chooseRegion}>
            지역 변경 <ChevronDown size={15} />
          </button>
        </div>
        {localProviders.length ? (
          localProviders.map((provider) => (
            <ProviderCard key={provider.phone} provider={provider} />
          ))
        ) : (
          <div className="driver-empty">
            <span className="driver-empty-icon">
              <CarFront />
            </span>
            <h2>등록된 업체가 없어요</h2>
            <p>
              {region
                ? `${region}의 업체 정보는 준비 중이에요.`
                : '업체를 찾을 지역을 먼저 선택하세요.'}
            </p>
            <button className="secondary-button" onClick={chooseRegion}>
              다른 지역 선택
            </button>
          </div>
        )}
      </div>
      {localProviders.length > 0 && (
        <div className="driver-tip">
          <Phone size={17} aria-hidden="true" />
          <p>전화를 누르면 기기의 전화 앱이 열려요. 전화가 어려운 기기에서는 번호를 복사하세요.</p>
        </div>
      )}
      <button className="secondary-button driver-wide" onClick={() => go('directions')}>
        <X size={17} /> 목록 닫기
      </button>
    </section>
  )
}

export default function DriverScreens({ screen, go, region, chooseRegion }: Props) {
  const [destination, setDestination] = useState('')
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle')
  const input = useRef<HTMLInputElement>(null)
  async function copyDestination() {
    if (!destination.trim()) return
    try {
      await navigator.clipboard.writeText(destination.trim())
      setCopyState('copied')
    } catch {
      input.current?.focus()
      input.current?.select()
      setCopyState('manual')
    }
  }
  if (screen === 'drivers') return <Directory region={region} chooseRegion={chooseRegion} go={go} />
  return (
    <section className="flow-page driver-page">
      <header>
        <h1 className="flow-title">길찾기</h1>
        <p className="flow-description">대리운전 기사에게 전할 목적지를 준비해 두세요.</p>
      </header>
      <div className="panel driver-route">
        <div className="driver-route-origin">
          <span className="driver-location-dot" aria-hidden="true" />
          <div>
            <small>선택 지역</small>
            <strong>{region || '지역 미선택'}</strong>
          </div>
          <button onClick={chooseRegion}>변경</button>
        </div>
        <div className="driver-destination">
          <MapPin size={20} aria-hidden="true" />
          <div>
            <label htmlFor="driver-destination">목적지</label>
            <input
              ref={input}
              id="driver-destination"
              value={destination}
              maxLength={160}
              onChange={(e) => {
                setDestination(e.target.value)
                setCopyState('idle')
              }}
              placeholder="장소나 주소를 입력해 주세요"
              autoComplete="off"
            />
          </div>
        </div>
        <button
          className="driver-copy-destination"
          disabled={!destination.trim()}
          onClick={copyDestination}
        >
          {copyState === 'copied' ? <Check size={16} /> : <Copy size={16} />} 목적지 복사
        </button>
        <p className="driver-copy-status" role="status">
          {copyState === 'copied'
            ? '목적지를 복사했어요.'
            : copyState === 'manual'
              ? '입력란의 주소를 선택해 복사해 주세요.'
              : ''}
        </p>
      </div>
      <div className="driver-actions">
        <button className="primary-button driver-wide" onClick={() => go('drivers')}>
          <Route size={19} /> 대리운전 다시 보기
        </button>
        <button className="text-button" onClick={() => go('home')}>
          홈으로
        </button>
      </div>
    </section>
  )
}
