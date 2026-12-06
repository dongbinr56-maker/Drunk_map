import test from 'node:test'
import assert from 'node:assert/strict'
import { searchNearbyDrivers } from '../server/drivers.mjs'
import { searchCatalog } from '../shared/driverCatalog.mjs'

const yeongdeungpo = { latitude: 37.525397, longitude: 126.904173 }

test('offline catalog uses actual office distance and only returns offices within the radius', async () => {
  const result = await searchNearbyDrivers(yeongdeungpo, {
    apiKey: '',
    fetchImpl: () => assert.fail('offline search contacted a third party'),
  })
  assert.equal(result.source, 'catalog')
  assert.deepEqual(
    result.providers.map((p) => [p.id, p.distanceMeters]),
    [['catalog-kdrive', 0]],
  )
  assert.equal(
    searchCatalog({ latitude: 35.1535, longitude: 129.058 }).providers[0].id,
    'catalog-threecall',
  )
  assert.deepEqual(searchCatalog({ latitude: 33.5, longitude: 126.53 }).providers, [])
})

test('positions must be finite geographic coordinates', async () => {
  for (const invalid of [
    null,
    {},
    { latitude: '37', longitude: 127 },
    { latitude: 100, longitude: 0 },
    { latitude: 0, longitude: Infinity },
  ]) {
    await assert.rejects(searchNearbyDrivers(invalid, { apiKey: '' }), { status: 400 })
  }
})

function place(id, distance, overrides = {}) {
  return {
    id,
    distance,
    place_name: '검색 테스트 업체',
    phone: '',
    category_name: '교통,수송 > 대리운전',
    road_address_name: '서울 예시 주소',
    ...overrides,
  }
}

test('live search uses the key server-side, coarsens coordinates and paginates eligible places', async () => {
  const queryPages = []
  const result = await searchNearbyDrivers(yeongdeungpo, {
    apiKey: 'test-only',
    fetchImpl: async (url, { headers, signal }) => {
      assert.equal(url.origin, 'https://dapi.kakao.com')
      assert.equal(url.searchParams.get('query'), '대리운전')
      assert.equal(url.searchParams.get('x'), '126.904')
      assert.equal(url.searchParams.get('y'), '37.525')
      assert.equal(url.searchParams.get('radius'), '10000')
      assert.equal(url.searchParams.get('sort'), 'distance')
      assert.equal(headers.Authorization, 'KakaoAK test-only')
      assert.ok(signal instanceof AbortSignal)
      const page = Number(url.searchParams.get('page'))
      queryPages.push(page)
      const documents =
        page === 1
          ? [
              place('10', '21', { phone: '02-123-1234' }),
              place('20', '5', { category_name: '음식점' }),
              place('30', '10001'),
            ]
          : [place('10', '21'), place('40', '12', { place_url: 'file:///invalid' })]
      return Response.json({ documents, meta: { is_end: page === 2 } })
    },
  })
  assert.deepEqual(queryPages, [1, 2])
  assert.equal(result.source, 'kakao')
  assert.deepEqual(
    result.providers.map((p) => [p.id, p.distanceMeters, p.source]),
    [
      ['kakao-40', 12, 'https://place.map.kakao.com/40'],
      ['kakao-10', 21, 'https://place.map.kakao.com/10'],
    ],
  )
})

test('provider failures and malformed payloads do not look like empty searches', async () => {
  for (const [response, expectedStatus] of [
    [new Response(null, { status: 429 }), 503],
    [new Response(null, { status: 403 }), 502],
    [Response.json({}), 502],
  ]) {
    await assert.rejects(
      searchNearbyDrivers(yeongdeungpo, {
        apiKey: 'test-only',
        fetchImpl: async () => response,
      }),
      { status: expectedStatus },
    )
  }
  await assert.rejects(
    searchNearbyDrivers(yeongdeungpo, {
      apiKey: 'test-only',
      fetchImpl: async () => {
        throw new DOMException('', 'TimeoutError')
      },
    }),
    { status: 504 },
  )
  const result = await searchNearbyDrivers(yeongdeungpo, {
    apiKey: 'test-only',
    fetchImpl: async () => Response.json({ documents: [], meta: { is_end: true } }),
  })
  assert.deepEqual(result, { source: 'kakao', providers: [], radiusMeters: 10000 })
})
