import { radiusMeters, searchCatalog, validPosition } from '../shared/driverCatalog.mjs'

function searchError(status, message) {
  return Object.assign(new Error(message), { status })
}

function toProvider(place) {
  if (!place || typeof place.place_name !== 'string' || !place.place_name.trim()) return null
  if (typeof place.id !== 'string' || !/^\d{1,20}$/.test(place.id)) return null
  const categories = typeof place.category_name === 'string' ? place.category_name.split('>') : []
  if (!categories.some((item) => /^(대리운전|운전대행)$/.test(item.trim()))) return null
  if (typeof place.distance !== 'string' || !/^\d+$/.test(place.distance)) return null
  const distanceMeters = Number(place.distance)
  if (distanceMeters > radiusMeters) return null
  const phone = typeof place.phone === 'string' ? place.phone.trim() : ''
  const street = typeof place.road_address_name === 'string' && place.road_address_name.trim()
  const lot = typeof place.address_name === 'string' && place.address_name.trim()
  return {
    id: 'kakao-' + place.id,
    name: place.place_name.trim(),
    phone: /^[0-9()+ -]{7,22}$/.test(phone) ? phone : '',
    address: street || lot || '',
    distanceMeters,
    source: 'https://place.map.kakao.com/' + place.id,
  }
}

export async function searchNearbyDrivers(
  position,
  { apiKey = process.env.KAKAO_REST_API_KEY, fetchImpl = fetch } = {},
) {
  if (!validPosition(position)) throw searchError(400, '현재 위치의 위도와 경도를 확인해 주세요.')
  if (!apiKey?.trim()) return searchCatalog(position)

  // Ask for just the nearest results. The keyword and host are never supplied by the client.
  const url = new URL('https://dapi.kakao.com/v2/local/search/keyword.json')
  url.search = new URLSearchParams({
    query: '대리운전',
    x: position.longitude.toFixed(3),
    y: position.latitude.toFixed(3),
    radius: String(radiusMeters),
    size: '15',
    sort: 'distance',
  }).toString()

  const signal = AbortSignal.timeout(6000)
  const providers = new Map()
  try {
    for (let page = 1; page <= 3; page++) {
      url.searchParams.set('page', String(page))
      const response = await fetchImpl(url, {
        headers: { Authorization: 'KakaoAK ' + apiKey.trim() },
        redirect: 'error',
        signal,
      })
      if (!response.ok) {
        if (response.status === 429)
          throw searchError(503, '업체 검색 한도에 도달했어요. 잠시 후 다시 시도해 주세요.')
        throw searchError(502, '카카오 업체 검색을 사용할 수 없어요. 잠시 후 다시 시도해 주세요.')
      }
      const data = await response.json()
      if (!Array.isArray(data?.documents) || typeof data.meta?.is_end !== 'boolean') {
        throw searchError(502, '업체 검색 응답을 확인할 수 없어요.')
      }
      for (const place of data.documents.slice(0, 15)) {
        const provider = toProvider(place)
        if (provider && !providers.has(provider.id)) providers.set(provider.id, provider)
      }
      if (data.meta.is_end || providers.size >= 15 || !data.documents.length) break
    }
  } catch (error) {
    if (signal.aborted || error?.name === 'TimeoutError')
      throw searchError(504, '업체 검색 시간이 초과됐어요.')
    if (error?.status === 502 || error?.status === 503) throw error
    throw searchError(502, '업체 검색 서버에 연결할 수 없어요.')
  }
  const ordered = [...providers.values()].sort((a, b) => a.distanceMeters - b.distanceMeters)
  return { source: 'kakao', radiusMeters, providers: ordered.slice(0, 15) }
}
