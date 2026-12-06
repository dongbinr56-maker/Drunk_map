import { expect, test } from '@playwright/test'

test('허용된 현재 위치를 서버로 검색하고 번호가 있는 업체만 전화할 수 있다', async ({
  page,
  context,
}) => {
  const location = { latitude: 37.525, longitude: 126.897 }
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation(location)
  let query
  await page.route('**/drivers/nearby', async (route) => {
    expect(route.request().method()).toBe('POST')
    query = route.request().postDataJSON()
    await route.fulfill({
      json: {
        source: 'kakao',
        radiusMeters: 10000,
        providers: [
          {
            id: 'a',
            name: '테스트 업체 A',
            phone: '02-555-1234',
            address: '서울 영등포구',
            distanceMeters: 241,
            source: 'https://place.map.kakao.com/1',
          },
          {
            id: 'b',
            name: '테스트 업체 B',
            phone: '',
            address: '서울 마포구',
            distanceMeters: 2200,
            source: 'https://place.map.kakao.com/2',
          },
        ],
      },
    })
  })
  await page.goto('/#/drivers')
  await expect(page.getByRole('heading', { name: '테스트 업체 A' })).toBeVisible()
  expect(query).toEqual(location)
  await expect(page.getByText('241m', { exact: true })).toBeVisible()
  await expect(page.getByText('2.2km', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: /전화하기/ })).toHaveCount(1)
  await expect(page.getByRole('link', { name: /전화하기/ })).toHaveAttribute(
    'href',
    'tel:025551234',
  )
  await expect(page.getByRole('link', { name: '카카오맵에서 보기' }).first()).toHaveAttribute(
    'href',
    'https://place.map.kakao.com/1',
  )
  await page.getByRole('button', { name: '선택 지역 목록 보기' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: '1577 대리운전' })).toBeVisible()
  await expect(page.getByText('테스트 업체 A')).toHaveCount(0)
})

test('권한 요청은 버튼에서 시작하고 거절해도 지역 목록을 열 수 있다', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.permissions.query = async () => ({ state: 'prompt' }) as PermissionStatus
    navigator.geolocation.getCurrentPosition = (_success, failure) => {
      failure?.({ code: 1 } as GeolocationPositionError)
    }
  })
  await page.goto('/#/drivers')
  await expect(page.getByRole('heading', { name: '1577 대리운전' })).toBeVisible()
  await page.getByRole('button', { name: '내 위치로 찾기' }).click()
  await expect(page.getByRole('alert')).toContainText('위치 접근이 차단')
  await page.getByRole('button', { name: '선택 지역 목록 보기' }).click()
  await page.getByRole('button', { name: '지역 변경' }).click()
  await page.getByRole('radio', { name: '부산광역시' }).check()
  await page.getByRole('button', { name: '선택 완료' }).click()
  await expect(page.getByRole('heading', { name: '등록된 업체가 없어요' })).toBeVisible()
})

test('지역 목록으로 돌아간 뒤 늦게 도착한 위치 응답은 사용하지 않는다', async ({ page }) => {
  let queries = 0
  await page.route('**/drivers/nearby', async (route) => {
    queries += 1
    await route.fulfill({ json: { source: 'catalog', providers: [], radiusMeters: 10000 } })
  })
  await page.addInitScript(() => {
    navigator.permissions.query = async () => ({ state: 'prompt' }) as PermissionStatus
    navigator.geolocation.getCurrentPosition = (success) => {
      window.addEventListener(
        'test-position',
        () =>
          success({
            coords: { latitude: 35, longitude: 127 },
          } as GeolocationPosition),
        { once: true },
      )
    }
  })
  await page.goto('/#/drivers')
  await page.getByRole('button', { name: '내 위치로 찾기' }).click()
  await expect(page.getByRole('status').filter({ hasText: '현재 위치를 확인' })).toBeVisible()
  await page.getByRole('button', { name: '선택 지역 목록 보기' }).click()
  await page.evaluate(() => window.dispatchEvent(new Event('test-position')))
  await expect(page.getByRole('heading', { name: '1577 대리운전' })).toBeVisible()
  expect(queries).toBe(0)
})

test('지도 검색 오류를 빈 결과와 구분하고 재시도한다', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 33.489, longitude: 126.498 })
  let attempt = 0
  await page.route('**/drivers/nearby', async (route) => {
    attempt += 1
    if (attempt === 1) {
      await route.fulfill({ status: 503, json: { message: '장소 검색을 이용할 수 없어요.' } })
      return
    }
    await route.fulfill({ json: { source: 'catalog', providers: [], radiusMeters: 10000 } })
  })
  await page.goto('/#/drivers')
  await expect(page.getByRole('alert')).toContainText('장소 검색을 이용할 수 없어요')
  await expect(page.getByRole('heading', { name: '검색된 업체가 없어요' })).toHaveCount(0)
  await page.getByRole('button', { name: '다시 검색' }).click()
  await expect(page.getByRole('heading', { name: '검색된 업체가 없어요' })).toBeVisible()
  await expect(page.getByRole('link', { name: '카카오맵에서 대리운전 검색' })).toBeVisible()
})
