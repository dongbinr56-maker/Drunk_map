import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  CircleUserRound,
  ClipboardList,
  CreditCard,
  House,
  Map,
  Navigation,
  Megaphone,
  UserRound,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { titles } from '../app/navigation'

const serviceLinks = [
  { route: 'home', label: '홈', Icon: House },
  { route: 'region', label: '지역 조회', Icon: Map },
  { route: 'report', label: '제보하기', Icon: Megaphone },
  { route: 'drivers', label: '길찾기', Icon: Navigation },
]
const personalLinks = [
  { route: 'reports', label: '내 제보', Icon: ClipboardList },
  { route: 'subscription', label: '내 구독', Icon: CreditCard },
]

function Brand({ onClick }: { onClick: () => void }) {
  return (
    <button className="brand" onClick={onClick} aria-label="길목 홈">
      <img src={import.meta.env.BASE_URL + 'brand.svg'} width="35" height="35" alt="" />
      <strong>길목</strong>
      <span>Beta</span>
    </button>
  )
}

type Props = {
  screen: string
  go: (screen: string) => void
  back: () => void
  email?: string
  status: string
  children: ReactNode
}

export default function Shell({ screen, go, back, email, status, children }: Props) {
  const selected =
    screen === 'directions' ? 'drivers' : screen === 'trial' ? 'subscription' : screen
  const mobileSelected =
    personalLinks.some((item) => item.route === selected) ||
    ['login', 'signup', 'privacy', 'delete-account', 'guide'].includes(selected)
      ? 'account'
      : selected
  const accountLabel = status === 'trial' ? '체험 중' : status === 'paid' ? '구독 중' : '내 계정'
  const navLink = ({ route, label, Icon }: (typeof serviceLinks)[number]) => (
    <button
      key={route}
      className={'side-link' + (selected === route ? ' selected' : '')}
      aria-current={selected === route ? 'page' : undefined}
      onClick={() => go(route)}
    >
      <Icon size={20} />
      {label}
    </button>
  )

  return (
    <div className="app-shell">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main-content')?.focus()
        }}
      >
        본문 바로가기
      </a>
      <aside className="sidebar">
        <Brand onClick={() => go('home')} />
        <nav aria-label="주 메뉴" className="side-nav">
          <div className="side-group">
            <span className="nav-caption">서비스</span>
            {serviceLinks.map(navLink)}
          </div>
          <div className="side-group">
            <span className="nav-caption">내 활동</span>
            {personalLinks.map(navLink)}
          </div>
        </nav>
        <div className="sidebar-bottom">
          <button
            onClick={() => go('guide')}
            className={'side-link' + (screen === 'guide' ? ' selected' : '')}
          >
            <BookOpen size={19} />
            이용 가이드
          </button>
          <button className="profile-entry" onClick={() => go(email ? 'account' : 'login')}>
            <span className="avatar">
              <UserRound size={19} />
            </span>
            <span>
              <strong>{email || '게스트'}</strong>
              <small>{email ? accountLabel : '로그인하기'}</small>
            </span>
            <ChevronRight size={15} />
          </button>
        </div>
      </aside>
      <div className="mobile-header">
        <Brand onClick={() => go('home')} />
        <button
          className="mobile-account"
          aria-label={email ? '내 계정' : '로그인'}
          onClick={() => go(email ? 'account' : 'login')}
        >
          <CircleUserRound size={24} />
        </button>
      </div>
      <main
        id="main-content"
        className={'main-content' + (screen === 'home' ? ' is-home' : '')}
        tabIndex={-1}
      >
        <div className="workspace">
          {screen !== 'home' && (
            <div className="crumb">
              <button onClick={back} aria-label="이전 화면으로">
                <ArrowLeft size={19} />
              </button>
              <button onClick={() => go('home')}>홈</button>
              <ChevronRight size={13} />
              <span>{titles[screen]}</span>
            </div>
          )}
          {children}
        </div>
      </main>
      <nav className="bottom-nav" aria-label="모바일 메뉴">
        {[...serviceLinks, { route: 'account', label: '내 계정', Icon: UserRound }].map(
          ({ route, label, Icon }) => (
            <button
              key={route}
              className={mobileSelected === route ? 'selected' : ''}
              aria-current={mobileSelected === route ? 'page' : undefined}
              onClick={() => go(route)}
            >
              <Icon size={21} />
              <span>{label}</span>
            </button>
          ),
        )}
      </nav>
    </div>
  )
}
