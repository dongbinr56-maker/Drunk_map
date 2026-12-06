// Verified dispatch office addresses and the sources for their approximate positions are in DRIVER_DATA.md.
const offices = [
  {
    id: 'catalog-kdrive',
    name: '1577 대리운전',
    phone: '1577-1577',
    address: '서울특별시 영등포구 국회대로 632',
    source: 'https://www.1577-1577.com/',
    latitude: 37.525397,
    longitude: 126.904173,
  },
  {
    id: 'catalog-threecall',
    name: '트리콜 대리운전',
    phone: '1600-3333',
    address: '부산광역시 부산진구 서면로 32',
    source: 'https://www.threecall.com/about/contact',
    latitude: 35.153542,
    longitude: 129.058049,
  },
]

export const radiusMeters = 10000

export function validPosition(position) {
  return (
    Number.isFinite(position?.latitude) &&
    Math.abs(position.latitude) <= 90 &&
    Number.isFinite(position?.longitude) &&
    Math.abs(position.longitude) <= 180
  )
}

// Great-circle distance to each office, in metres.
function officeDistance(origin, office) {
  const radians = Math.PI / 180
  const halfLatitude = ((office.latitude - origin.latitude) * radians) / 2
  const halfLongitude = ((office.longitude - origin.longitude) * radians) / 2
  const a =
    Math.sin(halfLatitude) ** 2 +
    Math.cos(origin.latitude * radians) *
      Math.cos(office.latitude * radians) *
      Math.sin(halfLongitude) ** 2
  return Math.round(12742000 * Math.asin(Math.min(1, Math.sqrt(a))))
}

export function searchCatalog(position) {
  if (!validPosition(position)) throw new RangeError('현재 위치를 다시 확인해 주세요.')
  const providers = offices
    .map((office) => ({
      id: office.id,
      name: office.name,
      phone: office.phone,
      address: office.address,
      source: office.source,
      distanceMeters: officeDistance(position, office),
    }))
    .filter((office) => office.distanceMeters <= radiusMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
  return { source: 'catalog', radiusMeters, providers }
}
