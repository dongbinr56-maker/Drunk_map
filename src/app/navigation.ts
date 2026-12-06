import { useCallback, useEffect, useState } from 'react'

export const titles: Record<string, string> = {
  home: '홈',
  region: '지역 조회',
  report: '제보 안내',
  reports: '내 제보',
  drivers: '대리운전 업체',
  directions: '길찾기',
  account: '내 계정',
  login: '로그인',
  signup: '회원가입',
  trial: '7일 무료 체험',
  subscription: '내 구독',
  'delete-account': '계정 탈퇴',
  privacy: '개인정보 문의',
  guide: '이용 가이드',
}

type Route = { screen: string; next: string; index: number }

function readRoute(): Route {
  const [path, query] = window.location.hash.slice(1).replace(/^\//, '').split('?')
  const target = new URLSearchParams(query).get('next') ?? ''
  return {
    screen: Object.hasOwn(titles, path) ? path : 'home',
    next: Object.hasOwn(titles, target) ? target : '',
    index: Number(window.history.state?.gilmokIndex) || 0,
  }
}

export function useNavigation() {
  const [route, setRoute] = useState(readRoute)
  useEffect(() => {
    const sync = () => setRoute(readRoute())
    window.addEventListener('popstate', sync)
    window.addEventListener('hashchange', sync)
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener('hashchange', sync)
    }
  }, [])
  const navigate = useCallback((screen: string, next = '', replace = false) => {
    if (!Object.hasOwn(titles, screen)) return
    const current = readRoute()
    if (current.screen === screen && current.next === next) return
    const index = current.index + (replace ? 0 : 1)
    const hash = '#/' + screen + (next ? '?next=' + encodeURIComponent(next) : '')
    if (replace) history.replaceState({ gilmokIndex: index }, '', hash)
    else history.pushState({ gilmokIndex: index }, '', hash)
    setRoute(readRoute())
  }, [])
  const back = () => {
    if (readRoute().index > 0) history.back()
    else navigate('home', '', true)
  }
  return { route, navigate, back }
}
