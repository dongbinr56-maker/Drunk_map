import { expect, test, type Page } from '@playwright/test'

const startTime = Date.parse('2027-01-24T19:00:00+09:00')
const trialEnd = startTime + 168 * 60 * 60 * 1000
const address = 'tester@example.com'

function action(page: Page, name: string) {
  return page.getByRole('main').getByRole('button', { name, exact: true })
}

async function verifyEmail(page: Page) {
  await action(page, '인증 메일 받기').click()
  const code = page.getByRole('textbox', { name: '인증번호', exact: true })
  await expect(code).toBeFocused()
  await code.fill(await page.getByText(/^\d{6}$/).innerText())
  await action(page, '인증 완료').click()
}

async function signupFromRegion(page: Page) {
  await page.goto('/#/region')
  await action(page, '가입하고 체험하기').click()
  await page.getByLabel('이메일 주소', { exact: true }).fill(address)
  await page.getByRole('checkbox').check()
  await verifyEmail(page)
  await expect(page.getByRole('heading', { name: '7일 무료 체험', exact: true })).toBeVisible()
}

async function openTrialSubscription(page: Page) {
  await page.clock.setFixedTime(startTime)
  await signupFromRegion(page)
  await action(page, '테스트 결제수단 등록').click()
  await action(page, '테스트 카드 등록').click()
  await action(page, '무료 체험 시작').click()
  await expect(page.getByRole('main').getByText('체험 중', { exact: true })).toBeVisible()
  await page.goto('/#/subscription')
}

async function reopenAt(page: Page, time: number) {
  await page.clock.setFixedTime(time)
  await page.reload()
}

test('선택한 지역은 가입 후 체험을 건너뛰고 새로고침해도 유지된다', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /관심 지역 변경/ }).click()
  await page.getByRole('radio', { name: '부산광역시' }).check()
  await page.getByRole('button', { name: '선택 완료' }).click()
  await action(page, '부산광역시 조회하기').click()
  await action(page, '가입하고 체험하기').click()
  const email = page.getByLabel('이메일 주소', { exact: true })
  await email.fill(address)
  await page.getByRole('checkbox').check()
  await action(page, '인증 메일 받기').click()
  await action(page, '이메일 주소 수정').click()
  await expect(email).toBeFocused()
  await expect(email).toHaveValue(address)
  await page.getByRole('checkbox').check()
  await verifyEmail(page)
  await action(page, '다음에 할게요').click()
  await page.reload()
  await expect(page.getByRole('heading', { name: '부산광역시' })).toBeVisible()
  await expect(action(page, '7일 체험 신청')).toBeVisible()
  await page.goto('/#/subscription')
  await expect(
    page.getByRole('definition', { name: '' }).filter({ hasText: '예약 없음' }),
  ).toBeVisible()
})

test('유료 전환 예약을 취소하면 168시간 경계에서 결제 없이 일반 회원이 된다', async ({ page }) => {
  await openTrialSubscription(page)
  await action(page, '유료 전환 안내').click()
  await action(page, '체험만 이용').click()
  await expect(page.getByRole('definition').filter({ hasText: '예약 없음' })).toBeVisible()
  await action(page, '유료 전환 안내').click()
  await action(page, '유료 전환에 동의').click()
  await action(page, '유료 전환 취소').click()
  await action(page, '전환 취소 확정').click()
  await reopenAt(page, trialEnd - 1)
  await expect(page.getByRole('main').getByText('체험 중', { exact: true })).toBeVisible()
  await reopenAt(page, trialEnd)
  await expect(page.getByRole('main').getByText('일반 회원', { exact: true })).toBeVisible()
  await expect(page.getByRole('definition').filter({ hasText: '예약 없음' })).toBeVisible()
  const plan = await page.evaluate(
    () => JSON.parse(localStorage.getItem('gilmok.accounts.v1')!).users[0].plan,
  )
  expect(plan.firstChargeAt).toBeNull()
  expect(plan.consent).toBeNull()
})

test('동의한 체험만 유료로 전환하고 해지 후에도 결제한 기간을 유지한다', async ({ page }) => {
  await openTrialSubscription(page)
  await action(page, '유료 전환 안내').click()
  await action(page, '유료 전환에 동의').click()
  await reopenAt(page, trialEnd)
  await expect(page.getByRole('main').getByText('유료 이용 중', { exact: true })).toBeVisible()
  await action(page, '정기결제 해지').click()
  await action(page, '현재 상태 유지').click()
  await action(page, '정기결제 해지').click()
  await action(page, '정기결제 해지 확정').click()
  await page.reload()
  await expect(page.getByRole('definition').filter({ hasText: '정기결제 중단' })).toBeVisible()
  await expect(page.getByRole('definition').filter({ hasText: '2월 28일' })).toBeVisible()
  await expect(page.getByRole('main').getByText('유료 이용 중', { exact: true })).toBeVisible()
})

test('승인 거절은 권한을 열지 않고 결제수단 변경 후 명시적으로 재시도할 수 있다', async ({
  page,
}) => {
  await openTrialSubscription(page)
  await action(page, '유료 전환 안내').click()
  await page.getByLabel('테스트 결제수단 변경').selectOption('decline')
  await action(page, '유료 전환에 동의').click()
  await reopenAt(page, trialEnd)
  await expect(page.getByRole('alert')).toContainText('승인이 거절')
  await expect(page.getByRole('main').getByText('일반 회원', { exact: true })).toBeVisible()
  await action(page, '결제수단 변경·재시도').click()
  await action(page, '4,900원 테스트 구독에 동의').click()
  await expect(page.getByRole('main').getByText('유료 이용 중', { exact: true })).toBeVisible()
})

test('로그아웃 후 방문 기록과 직접 주소에서 비공개 화면의 본문이 숨겨진다', async ({ page }) => {
  await signupFromRegion(page)
  await action(page, '다음에 할게요').click()
  await page.goto('/#/privacy')
  const draft = '내 계정 문의 테스트'
  await page.getByLabel('문의 내용').fill(draft)
  await action(page, '문의 초안 저장').click()
  await expect(page.getByRole('heading', { name: '문의 초안을 저장했어요' })).toBeVisible()
  await page.goto('/#/account')
  await action(page, '로그아웃').click()
  await page.goBack()
  await page.goBack()
  await expect(page.getByRole('heading', { name: '이메일로 로그인' })).toBeVisible()
  await expect(page.getByText(draft, { exact: true })).toHaveCount(0)
  await page.goto('/#/subscription')
  await expect(page.getByRole('heading', { name: '이메일로 로그인' })).toBeVisible()
  await page.goto('/#/privacy')
  await page.getByLabel('이메일 주소').fill(address)
  await verifyEmail(page)
  await page.locator('summary').click()
  await expect(page.getByText(draft, { exact: true })).toBeVisible()
})

test('저장소 오류로 탈퇴가 중단되면 다시 시도하고 개인 데이터까지 삭제한다', async ({ page }) => {
  await signupFromRegion(page)
  await action(page, '다음에 할게요').click()
  await page.goto('/#/privacy')
  await page.getByLabel('문의 내용').fill('기기 내 초안 지우기 테스트')
  await action(page, '문의 초안 저장').click()
  await expect(page.getByRole('heading', { name: '문의 초안을 저장했어요' })).toBeVisible()
  await page.goto('/#/account')
  await action(page, '계정 탈퇴').click()
  // Only the account-store write fails. The retry must also handle already-removed personal data.
  await page.evaluate(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'gilmok.accounts.v1') {
        Storage.prototype.setItem = original
        throw new DOMException('Storage unavailable', 'SecurityError')
      }
      original.call(this, key, value)
    }
  })
  await action(page, '계정 탈퇴 확정').click()
  await expect(page.getByRole('alert')).toContainText('계정 삭제를 완료하지 못했어요')
  await action(page, '계정 탈퇴 확정').click()
  await expect(page.getByRole('heading', { name: '서비스 홈' })).toBeVisible()
  const remaining = await page.evaluate(() => ({
    users: JSON.parse(localStorage.getItem('gilmok.accounts.v1')!).users,
    receipts: Object.keys(localStorage).filter((key) => key.startsWith('gilmok.report.v1.')),
  }))
  expect(remaining).toEqual({ users: [], receipts: [] })
})

test('길찾기는 업체 목록부터 열고 목록을 다시 열고 닫아도 목적지를 유지한다', async ({ page }) => {
  await page.goto('/')
  await page
    .getByRole('main')
    .getByRole('button', { name: /길찾기.*대리운전 연결/ })
    .click()
  await expect(page.getByRole('heading', { name: '대리운전 업체' })).toBeVisible()
  await expect(page.getByRole('link', { name: /전화하기/ }).first()).toHaveAttribute(
    'href',
    /^tel:/,
  )
  await action(page, '목록 닫기').click()
  await page.getByLabel('목적지', { exact: true }).fill('부산역')
  await action(page, '대리운전 다시 보기').click()
  await action(page, '지역 변경').click()
  await page.getByRole('radio', { name: '부산광역시' }).check()
  await page.getByRole('button', { name: '선택 완료' }).click()
  await expect(page.getByRole('heading', { name: '등록된 업체가 없어요' })).toBeVisible()
  await action(page, '목록 닫기').click()
  await expect(page.getByLabel('목적지', { exact: true })).toHaveValue('부산역')
})
