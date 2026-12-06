import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Compass,
  Crown,
  MapPin,
  Megaphone,
  Navigation,
  ShieldCheck,
} from 'lucide-react'
import RegionMap from '../region/RegionMap'
import { fullRegionName } from '../region/regionNames'
import './home.css'

type Props = {
  region: string
  chooseRegion: () => void
  go: (screen: string) => void
  status: string
  canStartTrial: boolean
}

const shortcuts = [
  {
    target: 'region',
    title: '지역 조회',
    subtitle: '관심 지역의 정보 확인',
    Icon: MapPin,
    tone: 'jade',
  },
  {
    target: 'report',
    title: '업체 정보 정정',
    subtitle: '전화번호·영업 정보 제보',
    Icon: Megaphone,
    tone: 'amber',
  },
  {
    target: 'drivers',
    title: '길찾기',
    subtitle: '귀갓길 대리운전 연결',
    Icon: Navigation,
    tone: 'blue',
  },
]

export default function Home({ region, chooseRegion, go, status, canStartTrial }: Props) {
  const hasMembership = status === 'trial' || status === 'paid'
  const date = new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
    timeZone: 'Asia/Seoul',
  }).format(new Date())
  return (
    <div className="home-view">
      <header className="home-heading">
        <h1>서비스 홈</h1>
        <span>
          <CalendarDays size={16} />
          {date}
        </span>
      </header>
      <section className="hero">
        <div className="hero-contours" aria-hidden="true" />
        <div className="hero-copy">
          <span className="hero-label">
            <ShieldCheck size={15} />
            안전 귀가 플랫폼
          </span>
          <h2>
            안전한 귀갓길,
            <br />
            길목과 함께해요
          </h2>
          <p>관심 지역 조회부터 대리운전 연결까지 한곳에서.</p>
        </div>
        <img
          className="hero-art"
          src={import.meta.env.BASE_URL + 'images/region-hero.webp'}
          alt=""
          width="860"
          height="573"
          fetchPriority="high"
        />
      </section>

      <div className="home-columns">
        <section className="home-panel map-card">
          <div className="map-card-heading">
            <div>
              <h2>관심 지역 지도</h2>
              <p>지도를 움직여 주변을 살펴보세요.</p>
            </div>
            <button
              className="select-region"
              onClick={chooseRegion}
              aria-label={'관심 지역 변경, 현재 ' + region}
            >
              <MapPin size={15} />
              {region}
              <ChevronDown size={14} />
            </button>
          </div>
          <div className="home-map">
            <RegionMap region={region} />
          </div>
          <div className="map-card-action">
            <button className="region-cta" onClick={() => go('region')}>
              <span>{fullRegionName(region)} 조회하기</span>
              <ArrowRight size={17} />
            </button>
          </div>
        </section>
        <div className="home-side">
          <section className="home-panel shortcuts">
            <h2>빠른 메뉴</h2>
            <div>
              {shortcuts.map(({ target, title, subtitle, Icon, tone }) => (
                <button key={target} className="quick-link" onClick={() => go(target)}>
                  <span className={'quick-icon ' + tone}>
                    <Icon size={22} />
                  </span>
                  <span>
                    <strong>{title}</strong>
                    <small>{subtitle}</small>
                  </span>
                  <ChevronRight size={17} />
                </button>
              ))}
            </div>
          </section>
          <button
            className="membership-teaser"
            onClick={() =>
              go(hasMembership || (!canStartTrial && status !== 'guest') ? 'subscription' : 'trial')
            }
          >
            <span className="membership-copy">
              <span className="membership-eyebrow">
                <Crown size={15} />
                길목 멤버십
              </span>
              <strong>
                {hasMembership
                  ? '내 구독 관리하기'
                  : canStartTrial || status === 'guest'
                    ? '7일 무료로 체험하기'
                    : '내 구독 확인하기'}
                <ArrowRight size={16} />
              </strong>
            </span>
            <span className="membership-ticket" aria-hidden="true">
              <span />
              <Crown size={27} strokeWidth={1.7} />
            </span>
          </button>
        </div>
      </div>
      <button className="home-guide" onClick={() => go('guide')}>
        <span className="guide-icon">
          <Compass size={20} />
        </span>
        <strong>길목 이용 가이드</strong>
        <span className="guide-detail">처음 이용하시나요? 주요 기능을 확인해 보세요.</span>
        <ChevronRight size={17} />
      </button>
    </div>
  )
}
