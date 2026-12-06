import { useState } from 'react'
import {
  ChevronRight,
  FileText,
  ShieldCheck,
  UserRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { Actions, Page, type ScreenProps } from './accountLayout'
import { Authentication } from './EmailAuthentication'
import { Subscription, Trial } from './Subscription'
import './account.css'

function MenuButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: LucideIcon
  label: string
  onClick: () => void
}) {
  return (
    <button className="ac-menu-button" onClick={onClick}>
      <Icon size={20} aria-hidden="true" />
      <span>{label}</span>
      <ChevronRight aria-hidden="true" size={18} />
    </button>
  )
}

function Overview({ go, account }: ScreenProps) {
  return (
    <Page icon={UserRound} title="내 계정">
      {account.user ? (
        <>
          <div className="ac-profile">
            <span className="ac-avatar">
              <UserRound size={23} />
            </span>
            <div>
              <strong>{account.user.email}</strong>
              <small>
                {account.status === 'trial'
                  ? '체험 중'
                  : account.status === 'paid'
                    ? '유료 이용 중'
                    : '일반 회원'}
              </small>
            </div>
          </div>
          <div className="ac-menu">
            <MenuButton icon={FileText} label="내 제보 보기" onClick={() => go('reports')} />
            <MenuButton icon={Wallet} label="내 구독 관리" onClick={() => go('subscription')} />
            <MenuButton icon={ShieldCheck} label="개인정보 문의" onClick={() => go('privacy')} />
          </div>
          <Actions>
            <button
              className="secondary-button"
              onClick={() => {
                account.logout()
                go('home')
              }}
            >
              로그아웃
            </button>
            <button className="ac-link" onClick={() => go('delete-account')}>
              계정 탈퇴
            </button>
          </Actions>
        </>
      ) : (
        <>
          <div className="ac-summary">
            <strong>로그인하고 내역을 확인하세요</strong>
            <p>내 제보와 구독 정보를 한곳에서 관리할 수 있어요.</p>
          </div>
          <Actions>
            <button className="primary-button" onClick={() => go('login')}>
              로그인
            </button>
            <button className="secondary-button" onClick={() => go('signup')}>
              이메일로 가입하기
            </button>
          </Actions>
        </>
      )}
    </Page>
  )
}

function DeleteAccount(props: ScreenProps) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  return (
    <Page
      icon={ShieldCheck}
      title="계정을 탈퇴할까요?"
      description="이 브라우저에 저장한 이메일, 제보·문의 내역과 구독 정보를 삭제해요."
    >
      <div className="ac-summary">
        <strong>구독 이용과 결제 예약이 즉시 종료돼요</strong>
        <p>
          탈퇴하면 사진과 촬영 주소를 다시 열 수 없어요. 서버에 보관된 암호화 사본은 저장일부터 30일
          후 만료돼요.
        </p>
      </div>
      {error && (
        <p role="alert" className="ac-error">
          {error}
        </p>
      )}
      <Actions>
        <button
          className="ac-delete"
          disabled={deleting}
          onClick={async () => {
            setDeleting(true)
            const deleted = await props.account.deleteAccount()
            setDeleting(false)
            if (deleted) props.go('home')
            else
              setError(
                '계정 삭제를 완료하지 못했어요. 브라우저의 사이트 데이터 저장 권한을 확인한 뒤 다시 시도해 주세요.',
              )
          }}
        >
          계정 탈퇴 확정
        </button>
        <button className="secondary-button" onClick={props.back}>
          취소
        </button>
      </Actions>
    </Page>
  )
}

export default function AccountScreens(props: ScreenProps) {
  if (props.screen === 'login' || props.screen === 'signup')
    return <Authentication key={props.screen} {...props} />
  if (props.screen === 'account' || !props.account.user) return <Overview {...props} />
  if (props.screen === 'trial') return <Trial {...props} />
  if (props.screen === 'subscription') return <Subscription key={props.account.status} {...props} />
  if (props.screen === 'delete-account') return <DeleteAccount {...props} />
  return <Overview {...props} />
}
