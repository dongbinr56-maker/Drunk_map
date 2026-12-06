import { expect, test, type Page } from '@playwright/test'

async function openForm(page: Page, url = '/#/report') {
  await page.addInitScript(() => {
    const user = { id: 'demo-correction-owner', email: 'tester@example.com', plan: null }
    localStorage.setItem(
      'gilmok.accounts.v1',
      JSON.stringify({
        users: [user],
        session: { id: user.id, expires: Date.now() + 3600000 },
      }),
    )
  })
  await page.goto(url)
  await page.getByLabel('시범 업체').selectOption('스마트 오대리')
}

test('카메라 권한 거부 후 사진 파일을 첨부하고 같은 요청으로 재시도해 접수번호를 보관한다', async ({
  page,
}) => {
  const requests: Record<string, string>[] = []
  await page.route('**/api/provider-corrections', async (route) => {
    requests.push(route.request().postDataJSON())
    if (requests.length === 1) {
      await route.fulfill({ status: 503, json: { message: '다시 시도해 주세요.' } })
    } else {
      await route.fulfill({
        status: 201,
        json: { receiptId: 'COR-TEST-1', createdAt: Date.now(), status: 'received' },
      })
    }
  })
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('Denied', 'NotAllowedError')
    }
  })
  await openForm(page)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.getByRole('button', { name: '카메라 열기' }).click()
  await expect(page.getByRole('alert')).toContainText('카메라')
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1600
    canvas.height = 400
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await page.getByLabel('안내문 사진 파일').setInputFiles({
    name: 'notice.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  })
  await expect(page.getByAltText('접수할 업체 안내문 사진')).toBeVisible()
  await page.getByLabel('새 업체 전화번호').fill('02-1234-5678')
  const submit = page.getByRole('button', { name: '정정 요청 접수' })
  await submit.click()
  await expect(page.getByRole('alert')).toContainText('다시 시도')
  await expect(page.getByRole('heading', { name: '업체 정보 정정을 접수했어요' })).toHaveCount(0)
  await submit.click()
  await expect(page.getByText('COR-TEST-1', { exact: true })).toBeVisible()
  expect(requests[0]).toEqual(requests[1])
  expect(Object.keys(requests[1]).sort()).toEqual([
    'correctedPhone',
    'issue',
    'photo',
    'providerName',
    'requestId',
  ])
  expect(requests[1]).toMatchObject({
    providerName: '스마트 오대리',
    issue: 'phone',
    correctedPhone: '0212345678',
  })
  expect(requests[1].photo).toMatch(/^data:image\/jpeg;base64,/)
  await page.getByRole('main').getByRole('button', { name: '내 제보 보기' }).click()
  await page.reload()
  await expect(page.getByText('COR-TEST-1', { exact: true })).toBeVisible()
  const localReceipt = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((key) => key.includes('.correction.'))!
    return JSON.parse(localStorage.getItem(key)!)
  })
  expect(Object.keys(localReceipt).sort()).toEqual(['createdAt', 'id', 'issue', 'providerName'])
})

test('촬영한 프레임만 첨부하고 카메라를 종료한다', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas')
      canvas.width = 160
      canvas.height = 120
      const ctx = canvas.getContext('2d')!
      const stream = canvas.captureStream(10)
      const tick = setInterval(() => ctx.fillRect(0, 0, 160, 120), 80)
      stream.getTracks()[0].addEventListener('ended', () => clearInterval(tick), { once: true })
      return stream
    }
  })
  await openForm(page)
  await page.getByRole('button', { name: '카메라 열기' }).click()
  const capture = page.getByRole('button', { name: '촬영하기' })
  await expect(capture).toBeEnabled()
  const track = await page
    .locator('video')
    .evaluateHandle((video) => (video.srcObject as MediaStream).getVideoTracks()[0])
  await capture.click()
  await expect(page.getByAltText('접수할 업체 안내문 사진')).toBeVisible()
  expect(await track.evaluate((track) => track.readyState)).toBe('ended')
  await page.getByRole('button', { name: '사진 빼기' }).click()
  await expect(page.getByAltText('접수할 업체 안내문 사진')).toHaveCount(0)
  await page.getByRole('button', { name: '카메라 열기' }).click()
  await expect(capture).toBeEnabled()
  const nextTrack = await page
    .locator('video')
    .evaluateHandle((video) => (video.srcObject as MediaStream).getVideoTracks()[0])
  await page.getByRole('main').getByRole('button', { name: '홈으로' }).click()
  expect(await nextTrack.evaluate((track) => track.readyState)).toBe('ended')
})

test('접수 서버가 없는 Pages에서도 사진을 미리보고 실제 전송은 비활성화한다', async ({
  page,
  baseURL,
}) => {
  const site = 'https://gilmok-fixture.github.io'
  await page.route(site + '/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const local = await page.request.get(new URL(path, baseURL).href)
    await route.fulfill({ response: local })
  })
  await openForm(page, site + '/#/report')
  await expect(page.getByLabel('시범 업체')).toBeEnabled()
  await expect(page.getByRole('button', { name: '카메라 열기' })).toBeEnabled()
  const png = await page.evaluate(() => document.createElement('canvas').toDataURL().split(',')[1])
  await page.getByLabel('안내문 사진 파일').setInputFiles({
    name: 'notice.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  })
  await expect(page.getByAltText('접수할 업체 안내문 사진')).toBeVisible()
  await expect(page.getByRole('button', { name: '정정 요청 접수' })).toBeDisabled()
  await expect(page.getByRole('status')).toContainText('접수 서버')
})
