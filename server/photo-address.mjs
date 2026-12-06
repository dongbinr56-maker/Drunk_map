function error(status, message) {
  return Object.assign(new Error(message), { status })
}

// Kakao Local returns Korean road and parcel addresses. Only coordinates leave the API.
export async function photoAddress(
  position,
  { apiKey = process.env.KAKAO_REST_API_KEY, fetchImpl = fetch } = {},
) {
  if (
    !Number.isFinite(position?.lat) ||
    Math.abs(position.lat) > 90 ||
    !Number.isFinite(position.lng) ||
    Math.abs(position.lng) > 180 ||
    Object.keys(position).some((field) => field !== 'lat' && field !== 'lng')
  )
    throw error(400, '사진의 촬영 위치를 확인해 주세요.')
  if (!apiKey?.trim()) throw error(503, '촬영 주소 자동 조회가 아직 연결되지 않았어요.')
  const url = new URL('https://dapi.kakao.com/v2/local/geo/coord2address.json')
  url.search = new URLSearchParams({
    x: position.lng.toFixed(6),
    y: position.lat.toFixed(6),
    input_coord: 'WGS84',
  }).toString()
  const signal = AbortSignal.timeout(6000)
  try {
    const response = await fetchImpl(url, {
      headers: { Authorization: 'KakaoAK ' + apiKey.trim() },
      signal,
      redirect: 'error',
    })
    if (response.status === 429)
      throw error(503, '주소 조회 한도에 도달했어요. 잠시 후 다시 시도해 주세요.')
    if (!response.ok) throw error(502, '카카오 주소 조회에 실패했어요. 잠시 후 다시 시도해 주세요.')
    const data = await response.json()
    if (!Array.isArray(data?.documents)) throw error(502, '주소 조회 응답을 확인할 수 없어요.')
    const result = data.documents[0]
    for (const address of [result?.road_address?.address_name, result?.address?.address_name]) {
      if (typeof address === 'string' && address.trim()) return { address: address.trim() }
    }
    throw error(404, '이 위치의 국내 도로명·지번 주소를 찾지 못했어요.')
  } catch (cause) {
    if (signal.aborted || cause?.name === 'TimeoutError')
      throw error(504, '주소 조회 시간이 초과됐어요.')
    if ([404, 502, 503].includes(cause?.status)) throw cause
    throw error(502, '주소 조회 서버에 연결할 수 없어요.')
  }
}
