import { ArrowUpRight, CreditCard, MapPinned, Megaphone, Navigation } from 'lucide-react'

const items = [
  {
    target: 'region',
    Icon: MapPinned,
    tone: 'jade',
    name: '관심 지역 고르기',
    detail:
      '홈 지도 오른쪽에서 지역을 선택하세요. 지역 조회에서 미리보기를 보고 체험을 신청할 수 있어요.',
  },
  {
    target: 'report',
    Icon: Megaphone,
    tone: 'amber',
    name: '제보와 접수 내역 확인',
    detail:
      '시범 업체의 잘못된 전화번호나 영업 종료를 알릴 수 있어요. 필요하면 업체 안내문을 촬영하고, 접수 후 내 제보에서 접수번호를 확인하세요.',
  },
  {
    target: 'drivers',
    Icon: Navigation,
    tone: 'blue',
    name: '대리운전 연결하기',
    detail:
      '길찾기에서 내 위치로 찾기를 누르면 주변 업체를 거리순으로 확인할 수 있어요. 위치 권한 없이 지역별 목록도 이용할 수 있어요.',
  },
  {
    target: 'subscription',
    Icon: CreditCard,
    tone: 'lilac',
    name: '체험과 구독 관리',
    detail:
      '7일 체험과 유료 전환은 따로 선택해요. 베타에서는 테스트 결제수단으로 구독 흐름을 경험할 수 있어요.',
  },
]
export default function Guide({ go }: { go: (screen: string) => void }) {
  return (
    <div className="flow-page">
      <h1 className="flow-title">길목 이용 가이드</h1>
      <p className="flow-description">궁금한 기능을 선택해 바로 이용해 보세요.</p>
      <div className="guide-list">
        {items.map(({ target, Icon, tone, name, detail }) => (
          <button key={target} className="guide-item panel" onClick={() => go(target)}>
            <span className={'quick-icon ' + tone}>
              <Icon size={23} />
            </span>
            <span>
              <strong>{name}</strong>
              <small>{detail}</small>
            </span>
            <ArrowUpRight size={18} />
          </button>
        ))}
      </div>
    </div>
  )
}
