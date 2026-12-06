import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ChevronDown, Mail } from 'lucide-react'
import { Actions, Page, type ScreenProps } from './accountLayout'

function createChallenge() {
  const [random] = crypto.getRandomValues(new Uint32Array(1))
  return { code: String(random % 1000000).padStart(6, '0'), until: Date.now() + 10 * 60 * 1000 }
}

export function Authentication({ screen, account, afterAuth, go }: ScreenProps) {
  const signup = screen === 'signup'
  const [email, setEmail] = useState('')
  const [challenge, setChallenge] = useState<ReturnType<typeof createChallenge> | null>(null)
  const [entered, setEntered] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const stepInput = useRef<HTMLInputElement>(null)
  const focusNextInput = useRef(false)
  useEffect(() => {
    if (focusNextInput.current) stepInput.current?.focus()
    focusNextInput.current = false
  }, [challenge])

  function issue() {
    focusNextInput.current = true
    setChallenge(createChallenge())
    setEntered('')
    setError('')
  }

  function verify(event: FormEvent) {
    event.preventDefault()
    if (!challenge || challenge.until < Date.now())
      return setError('인증번호 유효시간이 지났어요. 새 번호를 받아 주세요.')
    if (entered !== challenge.code) return setError('인증번호 6자리를 다시 확인해 주세요.')
    try {
      afterAuth(account.authenticate(email, signup ? 'signup' : 'login'))
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : '인증을 완료하지 못했어요. 다시 시도해 주세요.')
    }
  }

  if (challenge)
    return (
      <Page
        icon={Mail}
        title="이메일을 인증해 주세요"
        description={email + ' 계정으로 계속할게요.'}
      >
        <div className="ac-test-message">
          <span>테스트 인증 메일</span>
          <b>{challenge.code}</b>
          <p>베타에서는 인증번호를 이 화면에서 확인할 수 있어요. 유효시간은 10분이에요.</p>
        </div>
        <form onSubmit={verify} className="ac-form">
          <label className="ac-input-label" htmlFor="ac-code">
            인증번호
          </label>
          <input
            ref={stepInput}
            id="ac-code"
            className="ac-input"
            type="text"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            autoComplete="one-time-code"
            placeholder="숫자 6자리"
            value={entered}
            onChange={(e) => {
              setEntered(e.target.value.replace(/\D/g, ''))
              setError('')
            }}
            required
          />
          {error && (
            <p className="ac-error" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="ac-note" role="status">
              {notice}
            </p>
          )}
          <Actions>
            <button className="primary-button" type="submit">
              인증 완료
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={() => {
                issue()
                setNotice('새 인증번호를 발급했어요.')
              }}
            >
              인증번호 다시 받기
            </button>
            <button
              type="button"
              className="ac-link"
              onClick={() => {
                focusNextInput.current = true
                setChallenge(null)
                setError('')
                setNotice('')
              }}
            >
              이메일 주소 수정
            </button>
            {error && (
              <button
                type="button"
                className="ac-link"
                onClick={() => go(signup ? 'login' : 'signup')}
              >
                {signup ? '기존 계정 로그인' : '새 계정 가입'}
              </button>
            )}
          </Actions>
        </form>
      </Page>
    )

  return (
    <Page
      icon={Mail}
      title={signup ? '이메일로 가입하기' : '이메일로 로그인'}
      description={
        signup
          ? '길목에서 지역을 둘러보고 내 이용 내역을 관리하세요.'
          : '이 브라우저에서 가입한 이메일을 입력해 주세요.'
      }
    >
      <form
        className="ac-form"
        onSubmit={(event) => {
          event.preventDefault()
          issue()
        }}
      >
        <label className="ac-input-label" htmlFor="ac-email">
          이메일 주소
        </label>
        <input
          ref={stepInput}
          id="ac-email"
          className="ac-input"
          type="email"
          autoCapitalize="none"
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          maxLength={254}
        />
        <p className="ac-note">기기 안에서 동작하는 베타예요. 예시 이메일을 사용할 수 있어요.</p>
        {signup && (
          <div className="ac-agreement">
            <details>
              <summary>
                베타 이용약관 및 개인정보 안내 <ChevronDown size={16} />
              </summary>
              <p>
                길목은 선택한 지역 정보와 대리운전 안내를 제공해요. 이메일, 접수 내역, 구독 상태는
                이 브라우저에 보관하며, 계정 탈퇴 시 삭제해요. 다른 이용자에게 이메일을 공개하지
                않아요.
              </p>
              <p>
                베타의 인증 메일과 결제는 모의 절차예요. 카드 정보는 수집하지 않아요. 정식 서비스의
                결제수단 등록은 결제대행사를 통해 진행할 예정이에요.
              </p>
            </details>
            <label className="ac-check">
              <input type="checkbox" required /> 이용약관과 개인정보 안내에 동의해요
            </label>
          </div>
        )}
        <Actions>
          <button type="submit" className="primary-button">
            인증 메일 받기
          </button>
          <button type="button" className="ac-link" onClick={() => go(signup ? 'login' : 'signup')}>
            {signup ? '이미 가입했어요 · 로그인' : '처음 이용해요 · 회원가입'}
          </button>
        </Actions>
      </form>
    </Page>
  )
}
