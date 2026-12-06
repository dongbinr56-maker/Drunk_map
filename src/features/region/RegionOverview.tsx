import { useState } from 'react'
import { ArrowRight, CarFront, ChevronDown, LockKeyhole, MapPin } from 'lucide-react'
import RegionMap from './RegionMap'
import { fullRegionName } from './regionNames'
import { getRegionalMap, type MapLabel } from './regions'

type Props = {
  region: string
  chooseRegion: () => void
  go: (screen: string) => void
  status: string
  canStartTrial: boolean
}
function MemberPlaces({ region }: { region: string }) {
  const [focus, setFocus] = useState<{ place: MapLabel } | null>(null)
  const { labels } = getRegionalMap(region)
  const places = [
    labels.find((label) => label[3] === 'station'),
    labels.find((label) => label[3] === 'park'),
    labels.find((label) => label[3] === undefined || label[3] === 'place'),
  ].filter((label) => label !== undefined)
  return (
    <>
      <div className="overview-map">
        <RegionMap region={region} focus={focus} onRecenter={() => setFocus(null)} />
      </div>
      <section className="region-places" aria-label="주요 장소">
        <h2>주요 장소</h2>
        <div className="region-places__list">
          {places.map((place) => (
            <button
              type="button"
              key={place[0]}
              aria-pressed={focus?.place === place}
              onClick={() => setFocus({ place })}
            >
              <MapPin size={14} aria-hidden="true" />
              {place[0]}
            </button>
          ))}
        </div>
      </section>
    </>
  )
}

export default function RegionOverview({ region, chooseRegion, go, status, canStartTrial }: Props) {
  const entitled = status === 'paid' || status === 'trial'
  return (
    <section className="region-overview">
      <div className="overview-heading">
        <div>
          <h1 className="flow-title">{fullRegionName(region)}</h1>
          <p className="flow-description">선택한 지역의 지도와 안전 귀가 서비스</p>
        </div>
        <button className="select-region" onClick={chooseRegion}>
          지역 다시 선택
          <ChevronDown size={15} />
        </button>
      </div>
      <div className="panel overview-map-card">
        {entitled ? (
          <MemberPlaces key={region} region={region} />
        ) : (
          <div className="overview-map">
            <RegionMap region={region} preview />
            <div className="map-lock">
              <LockKeyhole size={15} />
              지역 미리보기
            </div>
          </div>
        )}
        <div className="overview-info">
          {entitled ? (
            <>
              <span className="state-pill">
                <i />
                {status === 'trial' ? '체험 중' : '구독 중'}
              </span>
              <h2>{region} 지역 이용 안내</h2>
              <p>
                주요 장소를 눌러 지도에서 위치를 살펴보세요. 귀갓길에 이용할 수 있는 대리운전 업체도
                확인할 수 있어요.
              </p>
              <button className="primary-button" onClick={() => go('drivers')}>
                <CarFront size={18} />
                대리운전 보기
              </button>
            </>
          ) : (
            <>
              <span className="flow-kicker">길목 멤버십</span>
              <h2>
                {canStartTrial || status === 'guest'
                  ? '7일 동안 무료로 둘러보세요'
                  : '체험 기간이 종료되었어요'}
              </h2>
              <p>
                {canStartTrial || status === 'guest'
                  ? '체험을 시작하면 선택한 지역의 상세 지도와 주요 장소를 확인할 수 있어요. 유료 전환은 별도로 동의할 때만 예약돼요.'
                  : '내 구독에서 이전 체험 내역과 멤버십 상태를 확인하세요.'}
              </p>
              <div className="overview-actions">
                <button
                  className="primary-button"
                  onClick={() =>
                    go(status === 'guest' ? 'signup' : canStartTrial ? 'trial' : 'subscription')
                  }
                >
                  {status === 'guest'
                    ? '가입하고 체험하기'
                    : canStartTrial
                      ? '7일 체험 신청'
                      : '내 구독 보기'}
                  <ArrowRight size={16} />
                </button>
                {status === 'guest' && (
                  <button className="secondary-button" onClick={() => go('login')}>
                    기존 계정 로그인
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
