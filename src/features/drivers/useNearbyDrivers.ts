import { useCallback, useEffect, useRef, useState } from 'react'
import { searchCatalog, type NearbyProvider } from '../../../shared/driverCatalog.mjs'
import { apiAvailable, apiUrl } from '../../app/api'

interface NearbyResult {
  providers: NearbyProvider[]
  source: 'kakao' | 'catalog'
  radiusMeters: number
}

type Lookup =
  | { stage: 'manual' | 'locating' | 'loading' }
  | { stage: 'error'; message: string }
  | { stage: 'ready'; result: NearbyResult }

const modeKey = 'gilmok.drivers.manual'
let manualThisVisit = false

function isManual() {
  try {
    return sessionStorage.getItem(modeKey) === 'yes'
  } catch {
    return manualThisVisit
  }
}

function rememberManual(manual: boolean) {
  manualThisVisit = manual
  try {
    if (manual) sessionStorage.setItem(modeKey, 'yes')
    else sessionStorage.removeItem(modeKey)
  } catch {
    // The preference still applies for this visit when session storage is unavailable.
  }
}

function readPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation || !window.isSecureContext) {
      reject(
        new Error(
          '이 브라우저에서는 위치를 사용할 수 없어요. HTTPS로 접속하거나 지역을 선택해 주세요.',
        ),
      )
      return
    }
    navigator.geolocation.getCurrentPosition(
      resolve,
      (error) => {
        const reasons: Record<number, string> = {
          1: '위치 접근이 차단됐어요. 기기와 브라우저의 위치 권한을 확인하거나 선택 지역 목록을 이용해 주세요.',
          2: '현재 위치를 확인하지 못했어요. 기기의 위치 서비스를 확인하고 다시 시도해 주세요.',
          3: '위치 확인 시간이 초과됐어요. 다시 시도하거나 지역을 선택해 주세요.',
        }
        reject(
          new Error(reasons[error.code] ?? '현재 위치를 확인하지 못했어요. 다시 시도해 주세요.'),
        )
      },
      { timeout: 12000, maximumAge: 60000, enableHighAccuracy: false },
    )
  })
}

function isProvider(provider: unknown): provider is NearbyProvider {
  if (!provider || typeof provider !== 'object') return false
  const item = provider as Partial<NearbyProvider>
  return (
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.phone === 'string' &&
    typeof item.address === 'string' &&
    typeof item.source === 'string' &&
    typeof item.distanceMeters === 'number' &&
    Number.isFinite(item.distanceMeters) &&
    item.distanceMeters >= 0
  )
}

async function searchNearby(
  position: GeolocationPosition,
  signal: AbortSignal,
): Promise<NearbyResult> {
  const coordinates = {
    latitude: Number(position.coords.latitude.toFixed(3)),
    longitude: Number(position.coords.longitude.toFixed(3)),
  }
  if (!apiAvailable) return searchCatalog(coordinates)
  const response = await fetch(apiUrl('/drivers/nearby'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(coordinates),
    cache: 'no-store',
    signal,
  })
  const data = await response.json().catch(() => null)
  if (
    !response.ok ||
    !data ||
    !Array.isArray(data.providers) ||
    !data.providers.every(isProvider) ||
    !['catalog', 'kakao'].includes(data.source) ||
    !Number.isFinite(data.radiusMeters)
  ) {
    const message =
      !response.ok && typeof data?.message === 'string'
        ? data.message
        : '주변 업체 검색 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.'
    throw new Error(message)
  }
  return data
}

export function useNearbyDrivers() {
  const [state, setState] = useState<Lookup>({ stage: 'manual' })
  const request = useRef<AbortController | null>(null)
  const search = useCallback(async () => {
    rememberManual(false)
    request.current?.abort()
    const current = new AbortController()
    request.current = current
    setState({ stage: 'locating' })
    let timeout: number | undefined
    try {
      const position = await readPosition()
      if (current.signal.aborted) return
      setState({ stage: 'loading' })
      timeout = window.setTimeout(() => {
        if (current.signal.aborted) return
        current.abort()
        setState({ stage: 'error', message: '업체 검색 시간이 초과됐어요. 다시 시도해 주세요.' })
      }, 15000)
      const result = await searchNearby(position, current.signal)
      if (!current.signal.aborted) setState({ stage: 'ready', result })
    } catch (error) {
      if (current.signal.aborted) return
      const message =
        error instanceof Error && !(error instanceof TypeError)
          ? error.message
          : '주변 업체를 확인하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.'
      setState({ stage: 'error', message })
    } finally {
      window.clearTimeout(timeout)
    }
  }, [])
  useEffect(() => {
    let active = true
    if (!isManual() && navigator.permissions && window.isSecureContext) {
      // This query reads the permission state without opening a system prompt.
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((permission) => {
          if (active && permission.state === 'granted' && !isManual() && !request.current)
            void search()
        })
        .catch(() => {
          /* The explicit search button works without the Permissions API. */
        })
    }
    return () => {
      active = false
      request.current?.abort()
      request.current = null
    }
  }, [search])

  const useManual = () => {
    rememberManual(true)
    request.current?.abort()
    setState({ stage: 'manual' })
  }
  return { state, search, useManual }
}
