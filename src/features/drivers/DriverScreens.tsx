import { useRef, useState } from 'react'
import {
  ArrowUpRight,
  CarFront,
  Check,
  ChevronDown,
  Copy,
  LocateFixed,
  MapPin,
  Phone,
  Route,
  X,
} from 'lucide-react'
import { providers, type DriverProvider } from './providers'
import { apiAvailable } from '../../app/api'
import type { NearbyProvider } from '../../../shared/driverCatalog.mjs'
import { useNearbyDrivers } from './useNearbyDrivers'
import './drivers.css'

interface Props {
  screen: string
  go: (screen: string) => void
  back: () => void
  region: string
  chooseRegion: () => void
}

function formatDistance(meters: number) {
  if (meters < 1000) return Math.round(meters) + 'm'
  return (meters / 1000).toLocaleString('ko-KR', { maximumFractionDigits: 1 }) + 'km'
}

function ProviderCard({
  provider,
  onMap = false,
}: {
  provider: DriverProvider | NearbyProvider
  onMap?: boolean
}) {
  const numberForDialing = provider.phone.replace(/[()\s-]/g, '')
  const callable = /^\+?[0-9]{3,16}$/.test(numberForDialing)
  const distance = 'distanceMeters' in provider ? formatDistance(provider.distanceMeters) : ''
  const source = /^https?:\/\//i.test(provider.source) ? provider.source : ''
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
          {'address' in provider && (
            <p className="driver-address">
              <strong>{distance}</strong> {provider.address}
            </p>
          )}
          <span ref={number} className="driver-phone">
            {callable ? provider.phone : '등록된 전화번호 없음'}
          </span>
        </div>
      </div>
      {callable && (
        <a
          className="driver-call"
          href={`tel:${numberForDialing}`}
          aria-label={`${provider.name} ${provider.phone} 전화하기`}
        >
          <Phone size={16} aria-hidden="true" /> 전화
        </a>
      )}
      <div className="driver-card-actions">
        {callable && (
          <button type="button" onClick={copyPhone} aria-label={`${provider.name} 번호 복사`}>
            <Copy size={14} /> 번호 복사
          </button>
        )}
        {source && (
          <a href={source} target="_blank" rel="noopener noreferrer">
            {onMap ? '카카오맵에서 보기' : '업체 안내'} <ArrowUpRight size={14} />
          </a>
        )}
      </div>
      <p className="driver-copy-status" role="status">
        {copyMessage}
      </p>
    </article>
  )
}

function Directory({ region, chooseRegion, go }: Pick<Props, 'region' | 'chooseRegion' | 'go'>) {
  const { state, search, useManual } = useNearbyDrivers()
  const manual = state.stage === 'manual'
  const busy = state.stage === 'locating' || state.stage === 'loading'
  const result = state.stage === 'ready' ? state.result : undefined
  const entries = manual
    ? providers.filter((provider) => region.startsWith(provider.region))
    : (result?.providers ?? [])
  const searchArea = manual
    ? region
    : result?.providers[0]?.address.trim().split(/\s+/).slice(0, 2).join(' ')
  const searchTerm = [searchArea, '대리운전'].filter(Boolean).join(' ')
  const mapSearch = 'https://map.kakao.com/link/search/' + encodeURIComponent(searchTerm)
  const locationButton = busy ? '검색 중' : manual ? '내 위치로 찾기' : '다시 검색'
  return (
    <section className="flow-page driver-page">
      <header>
        <h1 className="flow-title">대리운전 업체</h1>
        <p className="flow-description">
          가까운 업체를 찾고 전화로 요금과 배차 가능 여부를 확인하세요.
        </p>
      </header>
      <div className="driver-lookup">
        <div>
          <strong>현재 위치 주변 검색</strong>
          <p>
            {apiAvailable
              ? '주변 검색에 필요한 대략적인 위치를 서버에 보내요. 카카오 장소 검색 시 카카오에도 전달해요.'
              : '이 기기에서 위치를 1회 확인해 등록된 업체 주소와의 거리를 계산해요.'}
          </p>
        </div>
        <button
          type="button"
          className="primary-button"
          disabled={busy}
          onClick={() => void search()}
        >
          <LocateFixed size={17} aria-hidden="true" />
          {locationButton}
        </button>
      </div>
      <div className="panel driver-directory">
        <div className="driver-filter">
          <span>
            <MapPin size={18} aria-hidden="true" />
            {manual ? region || '지역 선택' : '내 주변 업체'}
          </span>
          {manual ? (
            <button
              onClick={() => {
                useManual()
                chooseRegion()
              }}
            >
              지역 변경 <ChevronDown size={15} />
            </button>
          ) : (
            <button onClick={useManual}>선택 지역 목록 보기</button>
          )}
        </div>
        {result && (
          <p className="driver-source">
            {result.source === 'kakao' ? '카카오 장소 검색' : '길목 등록 업체'} · 반경{' '}
            {formatDistance(result.radiusMeters)} · 업체 주소까지의 직선거리순
            {result.source === 'catalog' && (
              <>
                <br />
                <a
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  좌표 © OpenStreetMap 기여자
                </a>
              </>
            )}
          </p>
        )}
        {busy && (
          <p className="driver-lookup-status" role="status">
            {state.stage === 'locating'
              ? '기기에서 현재 위치를 확인하는 중이에요.'
              : '주변 업체를 찾고 있어요.'}
          </p>
        )}
        {state.stage === 'error' && (
          <p className="driver-lookup-status" role="alert">
            {state.message}
          </p>
        )}
        {entries.map((provider) => (
          <ProviderCard
            key={'id' in provider ? provider.id : provider.phone}
            provider={provider}
            onMap={result?.source === 'kakao'}
          />
        ))}
        {manual && entries.length === 0 && (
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
            <button
              className="secondary-button"
              onClick={() => {
                useManual()
                chooseRegion()
              }}
            >
              다른 지역 선택
            </button>
          </div>
        )}
        {result && entries.length === 0 && (
          <div className="driver-empty" role="status">
            <span className="driver-empty-icon">
              <CarFront />
            </span>
            <h2>검색된 업체가 없어요</h2>
            <p>
              현재 위치에서 반경 {formatDistance(result.radiusMeters)} 안에{' '}
              {result.source === 'kakao' ? '검색된' : '길목에 등록된'} 업체가 없어요.
            </p>
          </div>
        )}
        {!busy && (state.stage === 'error' || entries.length === 0 || !apiAvailable) && (
          <a
            className="driver-map-search"
            href={mapSearch}
            target="_blank"
            rel="noopener noreferrer"
          >
            카카오맵에서 {searchTerm} 검색 <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        )}
      </div>
      {entries.some((provider) => provider.phone) && (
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
  if (screen === 'drivers')
    return <Directory key={region} region={region} chooseRegion={chooseRegion} go={go} />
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
