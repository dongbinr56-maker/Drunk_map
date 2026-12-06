import { useEffect, useRef, useState } from 'react'
import Shell from '../components/Shell'
import RegionPicker from '../features/region/RegionPicker'
import '../features/region/region-pages.css'
import Home from '../features/home/Home'
import Guide from '../features/home/Guide'
import RegionOverview from '../features/region/RegionOverview'
import { regions } from '../features/region/regions'
import AccountScreens from '../features/account/AccountScreens'
import { useAccount } from '../features/account/useAccount'
import ReportScreens from '../features/reports/ReportScreens'
import DriverScreens from '../features/drivers/DriverScreens'
import { titles, useNavigation } from './navigation'

const privateRoutes = ['report', 'reports', 'privacy', 'subscription', 'trial', 'delete-account']
const reportRoutes = ['report', 'reports', 'privacy']
const regionKey = 'gilmok.region'
function initialRegion() {
  try {
    return regions.find((name) => name === localStorage.getItem(regionKey)) ?? '서울'
  } catch {
    return '서울'
  }
}

export default function App() {
  const account = useAccount()
  const { route, navigate, back } = useNavigation()
  const [region, setRegion] = useState<string>(initialRegion)
  const [picker, setPicker] = useState(false)
  const isGuarded = !account.user && privateRoutes.includes(route.screen)
  const alreadySignedIn = !!account.user && ['login', 'signup'].includes(route.screen)
  const screen = isGuarded ? 'login' : alreadySignedIn ? 'account' : route.screen
  const previousScreen = useRef(screen)
  useEffect(() => {
    if (isGuarded) navigate('login', route.screen, true)
    if (alreadySignedIn) {
      const target = ['login', 'signup', ''].includes(route.next) ? 'account' : route.next
      navigate(target === 'trial' && account.isEntitled ? 'region' : target, '', true)
    }
  }, [isGuarded, alreadySignedIn, route.screen, route.next, account.isEntitled, navigate])
  useEffect(() => {
    document.title = titles[screen] + ' · 길목'
    if (screen !== previousScreen.current) {
      setPicker(false)
      window.scrollTo(0, 0)
      document.getElementById('main-content')?.focus({ preventScroll: true })
      previousScreen.current = screen
    }
  }, [screen])
  const go = (target: string) => {
    if (target === 'trial' && account.isEntitled) return navigate('subscription')
    if (!account.user && privateRoutes.includes(target))
      return navigate(target === 'trial' ? 'signup' : 'login', target)
    if (target === 'login' || target === 'signup') {
      if (account.user) return navigate('account')
      const next = route.next || (screen === 'region' ? 'region' : 'account')
      return navigate(target, next)
    }
    if (target === 'trial') return navigate(target, screen === 'region' ? 'region' : 'subscription')
    navigate(target)
  }
  const afterAuth = (status: string) => {
    const target = route.next || 'account'
    if (target === 'region' || target === 'trial') {
      if (status === 'member' && (screen === 'signup' || target === 'trial'))
        return navigate('trial', 'region', true)
      return navigate('region', '', true)
    }
    navigate(target, '', true)
  }
  const selectRegion = (value: string) => {
    setRegion(value)
    try {
      localStorage.setItem(regionKey, value)
    } catch {
      /* Keep the selection for this visit. */
    }
    setPicker(false)
  }
  const shared = {
    region,
    go,
    chooseRegion: () => setPicker(true),
    status: account.status,
    canStartTrial: account.canStartTrial,
  }
  return (
    <Shell screen={screen} go={go} back={back} email={account.user?.email} status={account.status}>
      {screen === 'home' ? (
        <Home {...shared} />
      ) : screen === 'region' ? (
        <RegionOverview {...shared} />
      ) : screen === 'guide' ? (
        <Guide go={go} />
      ) : reportRoutes.includes(screen) && account.user ? (
        <ReportScreens
          key={account.user.id}
          screen={screen}
          go={go}
          back={back}
          userId={account.user.id}
        />
      ) : ['directions', 'drivers'].includes(screen) ? (
        <DriverScreens
          screen={screen}
          go={go}
          back={back}
          region={region}
          chooseRegion={shared.chooseRegion}
        />
      ) : (
        <AccountScreens
          key={screen}
          screen={screen}
          go={go}
          back={back}
          account={account}
          region={region}
          afterAuth={afterAuth}
          afterTrial={() => navigate(route.next || 'region', '', true)}
        />
      )}
      {picker && (
        <RegionPicker region={region} select={selectRegion} close={() => setPicker(false)} />
      )}
    </Shell>
  )
}
