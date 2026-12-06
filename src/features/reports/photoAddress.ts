import { apiAvailable, apiUrl } from '../../app/api'

type Coordinates = { latitude: number; longitude: number }
// Each ring stores its first lon/lat in hundred-thousandths of a degree, then integer deltas.
type District = [string, [number, number, number, number], number[][][]]
let districts: District[] | undefined

function contains(ring: number[], x: number, y: number): boolean {
  const firstX = ring[0]
  const firstY = ring[1]
  let ax = firstX
  let ay = firstY
  let inside = false
  for (let i = 2; i <= ring.length; i += 2) {
    const bx = i === ring.length ? firstX : ax + ring[i]
    const by = i === ring.length ? firstY : ay + ring[i + 1]
    const crossesLatitude = (ay > y) !== (by > y)
    if (crossesLatitude && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) inside = !inside
    ax = bx
    ay = by
  }
  return inside
}

async function districtAddress({ latitude, longitude }: Coordinates, signal: AbortSignal) {
  if (!districts) {
    const response = await fetch(import.meta.env.BASE_URL + 'address/korea-districts.json', {
      signal,
    })
    if (!response.ok)
      throw new Error('주소 자료를 불러오지 못했어요. 촬영 주소를 직접 입력해 주세요.')
    districts = (await response.json()) as District[]
  }
  const x = longitude * 100000
  const y = latitude * 100000
  const matches = districts.filter(
    ([, [west, south, east, north], polygons]) =>
      x >= west &&
      x <= east &&
      y >= south &&
      y <= north &&
      polygons.some(
        ([outer, ...holes]) => contains(outer, x, y) && !holes.some((hole) => contains(hole, x, y)),
      ),
  )
  if (matches.length === 1) return matches[0][0]
  throw new Error('촬영 위치의 주소를 확인할 수 없어요. 주소를 직접 입력해 주세요.')
}

export async function resolvePhotoAddress(
  coordinates: Coordinates,
  signal: AbortSignal,
): Promise<string> {
  if (apiAvailable) {
    const controller = new AbortController()
    const abort = () => controller.abort()
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
    signal.addEventListener('abort', abort, { once: true })
    const timeout = window.setTimeout(abort, 6500)
    try {
      const response = await fetch(apiUrl('/photo-address'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        body: JSON.stringify({ lat: coordinates.latitude, lng: coordinates.longitude }),
        signal: controller.signal,
      })
      if (response.ok) {
        const result = await response.json()
        if (typeof result.address === 'string' && result.address.trim())
          return result.address.trim()
      }
    } catch {
      // A missing key or unavailable geocoder still allows a local district lookup.
    } finally {
      window.clearTimeout(timeout)
      signal.removeEventListener('abort', abort)
    }
  }
  if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
  return districtAddress(coordinates, signal)
}
