# 길목

길목은 관심 지역의 지도를 살펴보고, 익명 제보의 접수 상태를 확인하고, 귀가할 때 대리운전 업체에 연결할 수 있는 **모바일 웹 프론트엔드 베타**입니다. 첫 방문자는 가입 없이 홈과 기본 지도를 이용할 수 있습니다. 모바일에서는 하단 탭으로, 데스크톱에서는 사이드바로 이동합니다.

**팀 공유용 베타** · [길목 열기](https://dongbinr56-maker.github.io/Drunk_map/)

**GPS·카메라 기능 및 Oracle 배포** · [로컬 검증부터 운영까지 단계별 절차](docs/OCI_BETA_SETUP.md)

다음 개발 단계와 Oracle Cloud 무료 서버 구성은 [서버 연동 개발 로드맵](docs/DEVELOPMENT_ROADMAP.md)에 정리했습니다.

## 로컬 실행

프론트와 접수 API를 함께 실행하려면 Node.js 24 이상과 npm을 사용합니다. 프로젝트 루트에서 실행합니다.

```sh
npm ci
npm run dev
```

터미널에 표시되는 주소를 엽니다. 기본 주소는 `http://localhost:5173`입니다. 다른 터미널에서 `npm run api`를 실행하면 실제 업체 정정 접수와 내 주변 업체 검색이 연결됩니다. 카카오 키 없이도 등록 업체의 거리 검색을 사용할 수 있습니다.

| 명령 | 용도 |
| --- | --- |
| `npm run dev` | 변경 사항을 바로 확인하는 Vite 개발 서버 |
| `npm run api` | 업체 검색·정정 접수 API 실행 (기본 포트 8787) |
| `npm run inbox` | 서버 운영자가 최근 비공개 접수번호와 내용을 확인 |
| `npm run test:api` | 접수·이미지 처리·업체 검색 서버 테스트 |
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
| 제보와 문의 | 등록 업체의 전화번호·영업 정보를 정정할 수 있습니다. API가 연결된 환경에서는 선택적으로 업체 안내문 사진을 첨부해 접수번호를 받습니다. 기존 접수 예시와 문의 초안은 기기 안에 저장됩니다. |
| 길찾기와 대리운전 | 길찾기에서 현재 위치 주변의 대리운전 업체를 거리순으로 조회하거나 직접 지역을 고릅니다. 전화 버튼은 기기의 전화 처리기로 연결되며, 번호를 복사할 수도 있습니다. 목록을 닫으면 목적지를 입력·복사하거나 목록을 다시 열 수 있습니다. |
| 내 계정 | 로그인 세션을 복원하고 내 제보·구독·문의에 접근합니다. 로그아웃하면 보호 화면에 다시 인증이 필요합니다. 탈퇴를 확정하면 해당 계정과 연결된 기기 내 기록을 삭제합니다. |

**한 번에 확인하는 방법** — 홈에서 부산을 선택하고 **부산광역시 조회하기 → 가입하고 체험하기**로 진입합니다. 예시 이메일과 테스트 인증번호로 가입한 다음 테스트 카드로 체험을 시작하면 부산 상세 지도로 돌아옵니다. **내 구독**에서 체험 종료 일시와 다음 결제 예약 여부를 확인할 수 있습니다.

## 프로젝트 구조

| 디렉토리 | 용도 |
| --- | --- |
| `.github/workflows/` | GitHub Pages 빌드 및 배포 자동화 |
| `docs/` | 제품 요구사항, 이용 흐름, 검수 기준, 미결정 사항. 기준 문서는 [PRD](docs/PRD.md)입니다. |
| `deploy/` | Oracle VM에 웹·API를 배포하는 Dockerfile과 Caddy HTTPS 설정 |
| `server/` | 카카오 로컬 연동, 비공개 업체 정정 API와 운영자 접수함 CLI |
| `shared/` | 프론트와 서버가 공유하는 시범 업체, 지리 자료, 출처 |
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

**업체 정정**은 등록된 서울 시범 업체 두 곳의 전화번호 오류·영업 종료를 대상으로 합니다. 카메라 사진은 선택 사항이고, 브라우저와 서버에서 메타데이터를 제거합니다. API가 연결되면 정정 내용과 사진을 SQLite에 저장하고 영수증 역할의 접수번호를 반환합니다. 사진과 정확한 GPS를 묶어 보관하거나 공개하지 않습니다. 로컬 계정 삭제는 기기의 접수내역을 지웁니다. 익명 서버 접수는 접수 시점부터 30일간 보관합니다.

**지도와 대리운전**은 8개 도시의 정적 지도, 직접 선택 지역의 시범 목록, GPS를 사용한 주변 업체 검색을 제공합니다. 카카오 키가 있는 서버는 키워드 API로 주변 업체를 조회합니다. 키가 없으면 서울 영등포·부산 서면의 등록 사업장 주소를 기준으로 반경 10km 안의 결과를 표시합니다. GitHub Pages 단독 모드에서는 같은 계산을 기기에서 수행합니다. [지도 출처](public/map/NOTICE.md) · [등록 업체·좌표 출처](shared/DRIVER_DATA.md)

정식 서비스 전 확정할 항목은 이메일 인증 제공자, 구독 실가격·환불 기준, 개인정보 문의 수신처와 처리 절차, 제보 보유·삭제 기준, 시범 지역과 업체 정보 갱신 책임자입니다.

## 디자인과 에셋

TossMock-share의 둥근 카드, 넉넉한 터치 영역, 정보 위계와 상태 표시 방식을 참고했습니다. 길목의 녹색 주요 버튼과 짙은 남색 본문, 한국어 글꼴을 공통으로 사용합니다. [글꼴 라이선스](public/fonts/LICENSE.txt)

홈의 [지역 일러스트](public/images/region-hero.webp)는 내장 ImageGen으로 생성해 WebP로 최적화했습니다.

<details>
<summary>일러스트 생성 프롬프트</summary>

Use case: stylized-concept. Production web banner spot illustration for a premium Korean mobility app. Landscape aspect about 3:2. A beautifully rendered small physical isometric city-map diorama, viewed slightly from above at 35 degrees on three-quarter angle. One prominent shiny vibrant jade-green 3D map location pin (round hole visible), upright hovering over a stacked rounded ivory square city map tile with soft bevel edges, off-white crossing roads, pale sage blocks and a small winding translucent aqua river, 3 tiny rounded mint trees with stems, a few miniature white buildings. A short dotted green curved path between pin and a circular small point. Iconic and immediately legible, sophisticated Toss-style tactile 3D object rendering, soft studio ambient occlusion, diffuse shadows, gentle morning light from top left, airy highlights. Single unified compact composition, complete object comfortably fits within frame with margin, no clipping. Transparent background around object and soft contact shadows. No typography, no labels, no text, no logos, no watermarks.

</details>
