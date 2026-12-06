import { useEffect, useState } from 'react'
import { Check, CheckCircle2, ChevronDown, CreditCard, Wallet } from 'lucide-react'
import { MONTHLY_PRICE, TRIAL_DURATION } from './useAccount'
import { Actions, Page, type ScreenProps } from './accountLayout'

const amount = MONTHLY_PRICE.toLocaleString('ko-KR') + '원'
const formatDate = (value: number) =>
  new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(value)

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="ac-detail">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

export function Trial({ account, go, region, afterTrial }: ScreenProps) {
  const [selected, setSelected] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [error, setError] = useState('')
  const [estimate, setEstimate] = useState(() => Date.now() + TRIAL_DURATION)
  useEffect(() => {
    const tick = () => setEstimate(Date.now() + TRIAL_DURATION)
    const timer = window.setInterval(tick, 1000)
    window.addEventListener('focus', tick)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', tick)
    }
  }, [])
  if (!account.canStartTrial) return <Subscription account={account} go={go} />
  return (
    <Page
      icon={Wallet}
      title="7일 무료 체험"
      description={region + ' 지역의 상세 기능을 7일 동안 이용해 보세요.'}
    >
      <div className="ac-plan-hero">
        <span>오늘 결제 금액</span>
        <strong>
          0<span>원</span>
        </strong>
      </div>
      <dl className="ac-details">
        <Detail label="체험 기간" value="시작한 시각부터 168시간" />
        <Detail label="예상 종료 일시" value={formatDate(estimate)} />
        <Detail label="유료 전환 시" value={'월 ' + amount + ' (예시)'} />
      </dl>
      <div className="ac-card-picker">
        <button
          className="ac-payment-button"
          aria-expanded={choosing}
          onClick={() => setChoosing(!choosing)}
        >
          <CreditCard aria-hidden="true" size={21} />
          <span>{selected ? '길목 테스트 카드' : '테스트 결제수단 등록'}</span>
          {selected ? <Check size={19} /> : <ChevronDown size={17} />}
        </button>
        {choosing && (
          <div className="ac-choice">
            <p>카드 번호 입력 없이 결제수단 등록을 체험해요.</p>
            <button
              onClick={() => {
                setSelected(true)
                setChoosing(false)
                setError('')
              }}
            >
              테스트 카드 등록
            </button>
            <button
              onClick={() => {
                setSelected(false)
                setChoosing(false)
                setError('결제수단 등록에 실패했어요. 테스트 카드를 다시 선택해 주세요.')
              }}
            >
              등록 실패 체험
            </button>
          </div>
        )}
      </div>
      {error && (
        <p className="ac-error" role="alert">
          {error}
        </p>
      )}
      <p className="ac-note">
        체험 중 별도로 유료 전환에 동의할 때만 첫 결제가 예약돼요. 내 구독에서 언제든 예약을 취소할
        수 있어요. 베타에서는 실제 청구가 없어요.
      </p>
      <Actions>
        <button
          className="primary-button"
          disabled={!selected}
          onClick={() => {
            account.startTrial()
            afterTrial()
          }}
        >
          무료 체험 시작
        </button>
        <button className="ac-link" onClick={afterTrial}>
          다음에 할게요
        </button>
      </Actions>
    </Page>
  )
}

type ManagementProps = Pick<ScreenProps, 'account' | 'go'>

export function Subscription({ account, go }: ManagementProps) {
  const [step, setStep] = useState<'overview' | 'consent' | 'cancel'>('overview')
  const [notice, setNotice] = useState('')
  const [declinedCard, setDeclinedCard] = useState(false)
  const { status, end } = account
  const trial = status === 'trial'
  const paid = status === 'paid'
  const reserved = trial && !!account.user?.plan?.consent
  const stopped = paid && !!account.user?.plan?.stopAt
  const endLabel = end ? formatDate(end) : ''
  const overview = () => setStep('overview')
  const showStep = (next: typeof step) => {
    setNotice('')
    setStep(next)
  }
  const paymentDate = trial && end ? endLabel : '동의하는 즉시'

  function confirmBilling() {
    const applied = account.agreeToBilling(trial ? 'trial' : 'member', declinedCard)
    if (applied && trial) setNotice('첫 결제 예약을 완료했어요.')
    if (applied && !trial && !declinedCard) setNotice('테스트 구독을 시작했어요.')
    overview()
  }

  function cancelBilling() {
    const applied = account.stopBilling(trial ? 'trial' : 'paid')
    if (applied) setNotice(trial ? '첫 결제 예약을 취소했어요.' : '다음 정기결제를 중단했어요.')
    overview()
  }

  if (step === 'consent' && !paid && !account.canStartTrial)
    return (
      <Page
        icon={CreditCard}
        title={trial ? '유료 전환을 예약할까요?' : '월 구독을 시작할까요?'}
        description="베타에서 결제 일정을 확인하고 테스트 결제를 체험해요."
      >
        <dl className="ac-details">
          <Detail label="첫 결제" value={paymentDate} />
          <Detail label="결제 금액" value={amount + ' (부가세 포함 예시)'} />
          <Detail
            label="결제수단"
            value={declinedCard ? '승인 거절 테스트 카드' : '길목 테스트 카드'}
          />
          <Detail label="결제 주기" value="해지 전까지 매월" />
        </dl>
        <label className="ac-method">
          테스트 결제수단 변경
          <select
            value={declinedCard ? 'decline' : 'success'}
            onChange={(event) => setDeclinedCard(event.target.value === 'decline')}
          >
            <option value="success">길목 테스트 카드</option>
            <option value="decline">승인 거절 테스트 카드</option>
          </select>
        </label>
        <p className="ac-note">
          {trial
            ? '체험 종료 전까지 내 구독에서 유료 전환을 취소할 수 있어요.'
            : '테스트 결제가 승인되면 한 달간 이용할 수 있어요.'}{' '}
          정기결제를 해지해도 이미 결제한 기간까지 이용할 수 있어요.
        </p>
        <Actions>
          <button className="primary-button" onClick={confirmBilling}>
            {trial ? '유료 전환에 동의' : amount + ' 테스트 구독에 동의'}
          </button>
          <button className="secondary-button" onClick={overview}>
            {trial ? '체험만 이용' : '닫기'}
          </button>
        </Actions>
      </Page>
    )
  if (step === 'cancel' && (reserved || (paid && !stopped)))
    return (
      <Page
        icon={Wallet}
        title={trial ? '전환 예약을 취소할까요?' : '정기결제를 해지할까요?'}
        description={endLabel + '까지 이용할 수 있어요.'}
      >
        <div className="ac-summary">
          <strong>{trial ? '첫 결제 예약 취소' : '다음 정기결제 중단'}</strong>
          <p>
            {trial
              ? '취소하면 첫 결제 없이 체험이 종료돼요.'
              : '이미 승인한 이용 기간이 끝나면 일반 회원으로 변경돼요.'}
          </p>
        </div>
        <Actions>
          <button className="primary-button" onClick={cancelBilling}>
            {trial ? '전환 취소 확정' : '정기결제 해지 확정'}
          </button>
          <button className="secondary-button" onClick={overview}>
            현재 상태 유지
          </button>
        </Actions>
      </Page>
    )

  const consentLabel = trial
    ? '유료 전환 안내'
    : account.paymentFailed
      ? '결제수단 변경·재시도'
      : '월 구독 신청'
  const stateLabel = trial ? '체험 중' : paid ? '유료 이용 중' : '일반 회원'
  return (
    <Page icon={Wallet} title="내 구독" description="이용 기간과 다음 결제 일정을 확인하세요.">
      <div className="ac-plan-hero">
        <span>현재 이용 상태</span>
        <strong className="ac-status">{stateLabel}</strong>
      </div>
      <dl className="ac-details">
        {endLabel && <Detail label={trial ? '체험 종료' : '이용 종료'} value={endLabel} />}
        <Detail
          label="다음 결제"
          value={
            reserved || (paid && !stopped) ? endLabel : stopped ? '정기결제 중단' : '예약 없음'
          }
        />
        {(paid || reserved) && (
          <>
            <Detail label="월 구독료" value={amount + ' (예시)'} />
            <Detail
              label="결제수단"
              value={account.user?.plan?.declined ? '승인 거절 테스트 카드' : '길목 테스트 카드'}
            />
          </>
        )}
      </dl>
      {account.paymentFailed && (
        <p className="ac-error" role="alert">
          테스트 카드 승인이 거절됐어요. 다른 테스트 결제수단을 선택해 다시 시도해 주세요.
        </p>
      )}
      {notice && (
        <p className="ac-success" role="status">
          <CheckCircle2 size={17} />
          {notice}
        </p>
      )}
      <Actions>
        {account.canStartTrial && (
          <button className="primary-button" onClick={() => go('trial')}>
            7일 무료 체험 신청
          </button>
        )}
        {!account.canStartTrial && !reserved && !paid && (
          <button
            className="primary-button"
            onClick={() => {
              setDeclinedCard(false)
              showStep('consent')
            }}
          >
            {consentLabel}
          </button>
        )}
        {(reserved || (paid && !stopped)) && (
          <button className="secondary-button" onClick={() => showStep('cancel')}>
            {trial ? '유료 전환 취소' : '정기결제 해지'}
          </button>
        )}
        <button className="ac-link" onClick={() => go('privacy')}>
          결제·환불 문의
        </button>
      </Actions>
    </Page>
  )
}
