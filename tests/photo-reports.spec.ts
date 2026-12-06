import { expect, test, type Page } from '@playwright/test'
import sharp from 'sharp'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createApi } from '../server/index.mjs'

async function openForm(page: Page, url = '/#/report') {
  await page.addInitScript(() => {
    if (localStorage.getItem('gilmok.accounts.v1')) return
    const user = { id: 'demo-photo-owner', email: 'tester@example.com', plan: null }
    localStorage.setItem(
      'gilmok.accounts.v1',
      JSON.stringify({ users: [user], session: { id: user.id, expires: Date.now() + 3600000 } }),
    )
  })
  await page.goto(url)
  await expect(page.getByRole('heading', { name: '사진 제보', exact: true })).toBeVisible()
  await expect(page.getByRole('combobox')).toHaveCount(0)
}

async function makePhoto(withLocation = false) {
  const photo = sharp({ create: { width: 160, height: 120, channels: 3, background: 'blue' } })
  if (withLocation) {
    photo.withExif({
      IFD3: {
        GPSLatitudeRef: 'N',
        GPSLatitude: '37/1 33/1 59/1',
        GPSLongitudeRef: 'E',
        GPSLongitude: '126/1 58/1 41/1',
      },
    })
  }
  return { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: await photo.jpeg().toBuffer() }
}

test('촬영 위치 없는 사진은 주소 입력 후 암호화해 올리고 같은 내용으로 재시도한다', async ({
  page,
}) => {
  const requests: { requestId: string; ciphertext: string }[] = []
  const receipt = {
    receiptId: '4072ec8f-c2fc-4c5e-ad41-e4526a7d7733',
    createdAt: Date.now(),
    status: 'received',
  }
  const address = '서울특별시 중구 세종대로 110'
  let authorization = ''
  await page.route('**/api/photo-reports', async (route) => {
    requests.push(route.request().postDataJSON())
    authorization = route.request().headers().authorization
    if (requests.length === 1) {
      await route.fulfill({ status: 503, json: { message: '다시 시도해 주세요.' } })
    } else {
      await route.fulfill({ status: 201, json: receipt })
    }
  })
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('Denied', 'NotAllowedError'))
  })
  await openForm(page)
  await page.getByRole('button', { name: '카메라 열기' }).click()
  await expect(page.getByRole('alert')).toContainText('카메라')
  await page.getByLabel('사진 파일').setInputFiles(await makePhoto())
  await expect(page.getByAltText('선택한 사진')).toBeVisible()
  await expect(page.getByLabel('촬영 주소')).toHaveValue('')
  const submit = page.getByRole('button', { name: '사진 제보 올리기' })
  await expect(submit).toBeDisabled()
  await page.getByLabel('촬영 주소').fill(address)
  await submit.click()
  await expect(page.getByRole('alert')).toContainText('다시')
  await submit.click()
  await expect(page.getByText('사진 제보를 올렸어요')).toBeVisible()
  expect(requests).toHaveLength(2)
  expect(requests[0]).toEqual(requests[1])
  expect(Object.keys(requests[0]).sort()).toEqual(['ciphertext', 'requestId'])
  expect(authorization).toMatch(/^Bearer [A-Za-z0-9_-]{43}$/)
  expect(Buffer.from(requests[0].ciphertext, 'base64').toString()).not.toContain(address)
  await page.getByRole('main').getByRole('button', { name: '내 제보 보기' }).click()
  await page.reload()
  await expect(page.getByRole('figure')).toContainText(address)
  await expect(page.getByAltText('저장한 제보 사진')).toHaveAttribute(
    'src',
    /^data:image\/jpeg;base64,/,
  )
})

test('셔터를 누른 위치로 주소를 채우고 카메라를 종료한다', async ({ page, context }) => {
  let lookups = 0
  await context.setGeolocation({ latitude: 37.565, longitude: 126.976, accuracy: 8 })
  await context.grantPermissions(['geolocation'])
  await page.route('**/api/photo-address', async (route) => {
    lookups++
    expect(route.request().postDataJSON()).toEqual({ lat: 37.565, lng: 126.976 })
    await route.fulfill({ json: { address: '서울특별시 중구 덕수궁길 15' } })
  })
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas')
      canvas.width = 160
      canvas.height = 120
      const ctx = canvas.getContext('2d')!
      const stream = canvas.captureStream(10)
      const timer = setInterval(() => ctx.fillRect(0, 0, 160, 120), 80)
      stream.getTracks()[0].addEventListener('ended', () => clearInterval(timer), { once: true })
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
  expect(lookups).toBe(0)
  await capture.click()
  await expect(page.getByLabel('촬영 주소')).toHaveValue('서울특별시 중구 덕수궁길 15')
  expect(lookups).toBe(1)
  expect(await track.evaluate((current) => current.readyState)).toBe('ended')
  await page.getByRole('button', { name: '사진 빼기' }).click()
  await expect(page.getByAltText('선택한 사진')).toHaveCount(0)
  await expect(page.getByLabel('촬영 주소')).toHaveValue('')
  await expect(page.getByRole('button', { name: '사진 제보 올리기' })).toBeDisabled()
})

test('공유 Pages에서는 앨범 촬영 위치로 주소를 찾아 기기에만 보관한다', async ({
  page,
  context,
}) => {
  const site = 'https://gilmok-fixture.github.io'
  const external: string[] = []
  await context.setGeolocation({ latitude: 35.1796, longitude: 129.0756, accuracy: 8 })
  await context.grantPermissions(['geolocation'])
  await page.route(site + '/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.startsWith('/api/')) {
      external.push(path)
      return route.abort()
    }
    const asset = path === '/' ? 'index.html' : path.slice(1)
    await route.fulfill({ path: fileURLToPath(new URL('../dist/' + asset, import.meta.url)) })
  })
  await openForm(page, site + '/#/report')
  await page.getByLabel('사진 파일').setInputFiles(await makePhoto(true))
  await expect(page.getByLabel('촬영 주소')).toHaveValue(/서울.*중구/)
  const address = await page.getByLabel('촬영 주소').inputValue()
  await page.getByRole('button', { name: '이 브라우저에 저장' }).click()
  await expect(page.getByText('이 브라우저에 저장했어요')).toBeVisible()
  await page.getByRole('main').getByRole('button', { name: '내 제보 보기' }).click()
  await page.reload()
  await expect(page.getByRole('figure')).toContainText(address)
  expect(external).toEqual([])

  await page.evaluate(() => {
    const key = 'gilmok.accounts.v1'
    const account = JSON.parse(localStorage.getItem(key)!)
    const user = { id: 'different-user', email: 'other@example.com', plan: null }
    account.users.push(user)
    account.session.id = user.id
    localStorage.setItem(key, JSON.stringify(account))
  })
  await page.reload()
  await expect(page.getByRole('heading', { name: '아직 저장한 사진 제보가 없어요' })).toBeVisible()
  await expect(page.getByRole('figure')).toHaveCount(0)

  await page.evaluate(() => {
    const key = 'gilmok.accounts.v1'
    const account = JSON.parse(localStorage.getItem(key)!)
    account.session.id = 'demo-photo-owner'
    localStorage.setItem(key, JSON.stringify(account))
  })
  await page.reload()
  await expect(page.getByRole('figure')).toContainText(address)
  const photoDatabase = 'gilmok.photos.v1.demo-photo-owner'
  const databases = () =>
    page.evaluate(async () => (await indexedDB.databases()).map((db) => db.name))
  expect(await databases()).toContain(photoDatabase)
  await page.goto(site + '/#/delete-account')
  await page.getByRole('button', { name: '계정 탈퇴 확정' }).click()
  await expect(page.getByRole('heading', { name: '서비스 홈' })).toBeVisible()
  expect(await databases()).not.toContain(photoDatabase)
  await page.unrouteAll({ behavior: 'wait' })
})

test('서버에 저장된 직후 연결이 끊기면 새로고침 후 같은 제보를 복구한다', async ({ page }) => {
  const directory = await mkdtemp(join(tmpdir(), 'gilmok-photo-browser-'))
  const api = createApi({ directory, origins: ['http://127.0.0.1:4175'] })
  await new Promise<void>((resolve) => api.listen(0, '127.0.0.1', resolve))
  const apiBase = 'http://127.0.0.1:' + api.address().port
  const address = '서울특별시 중구 세종대로 110'
  let uploads = 0
  let recovered = 0
  try {
    await page.route('**/api/photo-reports**', async (route) => {
      const path = new URL(route.request().url()).pathname
      const reply = await route.fetch({ url: apiBase + path })
      if (route.request().method() === 'POST') {
        expect(reply.status()).toBe(201)
        uploads++
        await route.abort('connectionreset')
        return
      }
      expect(reply.status()).toBe(200)
      recovered++
      await route.fulfill({ response: reply })
    })
    await openForm(page)
    await page.getByLabel('사진 파일').setInputFiles(await makePhoto())
    await page.getByLabel('촬영 주소').fill(address)
    await page.getByRole('button', { name: '사진 제보 올리기' }).click()
    await expect(page.getByRole('alert')).toContainText('연결')
    await page.goto('/#/reports')
    await expect(page.getByRole('figure')).toContainText(address)
    await page.reload()
    await expect(page.getByRole('figure')).toHaveCount(1)
    expect({ uploads, recovered }).toEqual({ uploads: 1, recovered: 1 })
  } finally {
    await new Promise((resolve) => api.close(resolve))
    await rm(directory, { recursive: true, force: true })
  }
})
