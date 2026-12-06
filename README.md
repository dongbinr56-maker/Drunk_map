# 길목

길목은 관심 지역의 지도를 살펴보고, 익명 제보의 접수 상태를 확인하고, 귀가할 때 대리운전 업체에 연결할 수 있는 **모바일 웹 프론트엔드 베타**입니다. 첫 방문자는 가입 없이 홈과 기본 지도를 이용할 수 있습니다. 모바일에서는 하단 탭으로, 데스크톱에서는 사이드바로 이동합니다.

**팀 공유용 베타** · [길목 열기](https://dongbinr56-maker.github.io/Drunk_map/)

## 로컬 실행

Node.js 20.19 이상의 20.x 또는 22.12 이상과 npm을 사용합니다. 프로젝트 루트에서 실행합니다.

```sh
npm ci
npm run dev
```

터미널에 표시되는 주소를 엽니다. 기본 주소는 `http://localhost:5173`입니다. 지도, 글꼴, 일러스트를 앱에 포함해 개발 서버를 실행하는 데 API 키나 환경변수가 필요하지 않습니다.

| 명령 | 용도 |
| --- | --- |
| `npm run dev` | 변경 사항을 바로 확인하는 Vite 개발 서버 |
| `npm run typecheck` | 애플리케이션 TypeScript 타입 검사 |
| `npm run build` | 타입 검사 후 배포용 정적 파일을 `dist/`에 생성 |
| `npm run preview` | 빌드한 파일을 로컬에서 확인 |
| `npm run test:e2e` | 별도 로컬 서버에서 Playwright 시나리오 검증 |

브라우저 테스트를 처음 실행할 때는 `npx playwright install chromium`으로 Chromium을 설치합니다. 이미 설치된 Google Chrome을 사용하려면 macOS 또는 Linux에서 `PLAYWRIGHT_CHANNEL=chrome npm run test:e2e`를 실행합니다. 배포할 때는 `dist/`의 내용을 정적 호스팅의 루트에 올립니다. 화면 주소는 `/#/region` 같은 해시 경로를 사용하므로 하위 화면 새로고침을 위한 서버 라우팅 설정이 필요하지 않습니다.

## GitHub Pages 배포

`main` 브랜치에 푸시하면 GitHub Actions가 타입 검사와 프로덕션 빌드를 실행하고 `dist/`를 게시합니다. 배포 결과는 저장소의 **Actions → Deploy beta to GitHub Pages**에서 확인합니다. [배포 기록](https://github.com/dongbinr56-maker/Drunk_map/actions/workflows/pages.yml)

로컬에서 같은 배포 경로를 재현하려면 아래 명령을 실행한 뒤 `http://localhost:4173/Drunk_map/`을 엽니다.

```sh
npm run build -- --base=/Drunk_map/
npm run preview -- --base=/Drunk_map/
```

## 베타 둘러보기

| 기능 | 확인할 수 있는 동작 |
| --- | --- |
| 홈과 지역 선택 | 기본 지역은 서울입니다. 선택창에서 지역을 확정하면 지도와 대리운전 목록에 반영합니다. 창을 닫으면 이전 선택을 유지합니다. |
| 지도와 지역 조회 | 서울·부산·인천·대구·대전·광주·울산·세종의 도심 지도를 이동·확대·축소할 수 있습니다. 체험 회원과 구독 회원은 지역 상세에서 주요 장소를 선택해 지도에서 확인합니다. |
| 가입과 로그인 | 예시 이메일로 가입하고 화면에 표시된 6자리 테스트 인증번호를 입력합니다. 주소 수정과 재발급을 지원합니다. 보호된 화면에서 시작한 로그인은 완료 후 원래 작업으로 복귀합니다. |
| 체험과 구독 | 테스트 카드를 등록하고 체험을 시작한 시각부터 168시간을 계산합니다. 유료 전환에는 별도 동의가 필요합니다. 내 구독에서 전환 예약 취소, 정기결제 해지, 승인 거절과 재시도를 확인할 수 있습니다. |
| 제보와 문의 | 제보 안내에서 공개 범위를 확인합니다. 내 제보에서 접수 예시를 생성하고 관련 접수번호로 개인정보 삭제·환불 문의 초안을 작성할 수 있습니다. 예시와 초안은 해당 베타 계정에 귀속됩니다. |
| 길찾기와 대리운전 | 길찾기를 열면 선택 지역의 업체를 먼저 보여줍니다. 전화 버튼은 기기의 전화 처리기로 연결되며, 번호를 복사할 수도 있습니다. 목록을 닫으면 목적지를 입력·복사하거나 목록을 다시 열 수 있습니다. |
| 내 계정 | 로그인 세션을 복원하고 내 제보·구독·문의에 접근합니다. 로그아웃하면 보호 화면에 다시 인증이 필요합니다. 탈퇴를 확정하면 해당 계정과 연결된 기기 내 기록을 삭제합니다. |

**한 번에 확인하는 방법** — 홈에서 부산을 선택하고 **부산광역시 조회하기 → 가입하고 체험하기**로 진입합니다. 예시 이메일과 테스트 인증번호로 가입한 다음 테스트 카드로 체험을 시작하면 부산 상세 지도로 돌아옵니다. **내 구독**에서 체험 종료 일시와 다음 결제 예약 여부를 확인할 수 있습니다.

## 프로젝트 구조

| 디렉토리 | 용도 |
| --- | --- |
| `.github/workflows/` | GitHub Pages 빌드 및 배포 자동화 |
| `docs/` | 제품 요구사항, 이용 흐름, 검수 기준, 미결정 사항. 기준 문서는 [PRD](docs/PRD.md)입니다. |
| `public/` | 정적 호스팅에서 그대로 제공할 리소스와 브랜드 아이콘 |
| `public/fonts/` | 앱과 함께 배포하는 Pretendard 가변 글꼴과 OFL 라이선스 |
| `public/images/` | 홈 배너용 WebP 일러스트 |
| `public/map/` | 도심별 지리 참조 WebP 배경지도, 원본 데이터 출처 및 라이선스 |
| `src/` | React 진입점과 프론트엔드 소스 |
| `src/app/` | 화면 라우팅, 브라우저 뒤로가기, 로그인 복귀 목적지, 접근 제어, 지역 선택 상태 |
| `src/components/` | 데스크톱 사이드바, 모바일 헤더·하단 탭 등 여러 화면이 공유하는 셸 |
| `src/features/` | 기능 단위의 화면, 상호작용, 데이터 처리 모듈 |
| `src/features/home/` | 서비스 홈, 지도 카드, 빠른 메뉴, 이용 가이드 |
| `src/features/region/` | 지역 선택기, 미리보기·회원 상세, Leaflet 지도, 도시별 경계·중심·지명 |
| `src/features/account/` | 가입·인증, 세션, 7일 체험과 구독 상태 계산, 취소·해지·탈퇴 |
| `src/features/reports/` | 익명 제보 안내, 계정별 접수 예시, 문의 초안과 기기 저장 처리 |
| `src/features/drivers/` | 시범 업체 연락처·출처, 전화 연결, 목적지 입력·복사 |
| `src/styles/` | 공통 색상·타이포그래피·버튼·패널, 반응형 셸 스타일. 기능 전용 스타일은 각 기능 디렉토리에 둡니다. |
| `tests/` | 가입 후 지역 복귀, 체험과 구독, 보호 화면 접근, 대리운전 목록 등 사용자 경로의 회귀 테스트 |
| `dist/` | 프로덕션 빌드로 생성되는 배포 결과물 |
| `test-results/` | 테스트 러너가 생성하는 실행 결과 |

## 데이터와 운영 연동

**브라우저 베타 계정**은 같은 브라우저·오리진의 로컬 저장소를 사용합니다. 예시 이메일을 쓸 수 있고 테스트 인증번호의 유효시간은 10분, 로그인 세션은 30일입니다. 이 방식은 화면 검증용이므로 공용 기기에는 실제 개인정보를 입력하지 마세요. 실제 서비스의 본인 확인과 권한 검증은 서버에서 처리해야 합니다.

**결제**는 테스트 카드와 월 4,900원의 예시 총액으로 시뮬레이션합니다. 메일 발송, 카드번호 수집, 실청구, 운영자에게 문의 전송은 연동 전입니다. 체험 시작과 유료 전환 동의를 분리했고, 전환을 예약하지 않은 체험은 만료 후 일반 회원으로 돌아갑니다. 서버 연동 시 구독 상태와 시각은 서버를 기준으로 계산하고, 결제대행사의 승인 결과와 중복 통지를 회차별로 처리해야 합니다.

**제보**는 PRD에서 화면화한 안내·본인 접수 내역 범위를 따릅니다. 접수 예시와 문의 초안은 서버로 전송되지 않습니다. 실시간 단속 위치 공개, 현장 사진·좌표 수집, 단속 회피 경로는 제공하지 않습니다. PRD의 12시간 초기화는 기산점과 삭제 대상이 미정이어서 기기 내 예시나 구독 기록에는 적용하지 않았습니다.

**지도**는 Leaflet 위에 지리 좌표가 지정된 OpenStreetMap 기반 도심 이미지를 표시합니다. 지도 핀은 선택 지역의 기준점 또는 선택한 장소를 가리킵니다. 기기 위치 권한은 요청하지 않습니다. 지도 범위를 확장할 때는 이미지와 함께 도시 경계, 중심 좌표, 지명을 갱신합니다. [지도 출처와 스냅샷 기준](public/map/NOTICE.md)

**대리운전 목록**은 서울에 공개 연락처 두 곳을 수록했습니다. 다른 시범 지역에서는 빈 목록과 지역 변경을 제공합니다. 정보 갱신 시 `src/features/drivers/providers.ts`의 업체명·지역·전화번호·공식 출처를 함께 변경합니다. 전화 버튼은 실제 번호로 연결되므로 UI 검수에서는 링크 대상만 확인해도 됩니다. [1577 대리운전](https://www.1577-1577.com/) · [스마트 오대리](https://odaeri.kr/guide/index.html)

정식 서비스 전 확정할 항목은 이메일 인증 제공자, 구독 실가격·환불 기준, 개인정보 문의 수신처와 처리 절차, 제보 보유·삭제 기준, 시범 지역과 업체 정보 갱신 책임자입니다.

## 디자인과 에셋

TossMock-share의 둥근 카드, 넉넉한 터치 영역, 정보 위계와 상태 표시 방식을 참고했습니다. 길목의 녹색 주요 버튼과 짙은 남색 본문, 한국어 글꼴을 공통으로 사용합니다. [글꼴 라이선스](public/fonts/LICENSE.txt)

홈의 [지역 일러스트](public/images/region-hero.webp)는 내장 ImageGen으로 생성해 WebP로 최적화했습니다.

<details>
<summary>일러스트 생성 프롬프트</summary>

Use case: stylized-concept. Production web banner spot illustration for a premium Korean mobility app. Landscape aspect about 3:2. A beautifully rendered small physical isometric city-map diorama, viewed slightly from above at 35 degrees on three-quarter angle. One prominent shiny vibrant jade-green 3D map location pin (round hole visible), upright hovering over a stacked rounded ivory square city map tile with soft bevel edges, off-white crossing roads, pale sage blocks and a small winding translucent aqua river, 3 tiny rounded mint trees with stems, a few miniature white buildings. A short dotted green curved path between pin and a circular small point. Iconic and immediately legible, sophisticated Toss-style tactile 3D object rendering, soft studio ambient occlusion, diffuse shadows, gentle morning light from top left, airy highlights. Single unified compact composition, complete object comfortably fits within frame with margin, no clipping. Transparent background around object and soft contact shadows. No typography, no labels, no text, no logos, no watermarks.

</details>
