# GPS 업체 검색과 사진 정정 접수 시작하기

## 1. 서버 없이 휴대폰에서 확인하기

이 버전을 Pages에 배포한 뒤 [팀 베타](https://dongbinr56-maker.github.io/Drunk_map/)를 휴대폰 브라우저에서 열고 **길찾기 → 내 위치로 찾기**를 선택한다. 위치를 허용하면 현재 위치에서 반경 10km에 있는 등록 업체를 가까운 순서로 표시한다. 서버 미연결 모드에서는 좌표를 기기 안에서만 계산한다. 현재 사전 확인 업체는 서울 영등포와 부산 서면에 한 곳씩이다. 가까운 업체가 없으면 지역 목록이나 카카오맵 검색을 이용할 수 있다. 표시 거리는 사업장 주소까지의 직선거리다. [업체별 주소·좌표 출처](../shared/DRIVER_DATA.md)

**제보하기 → 베타 가입 또는 로그인 → 시범 업체 선택 → 카메라 열기**에서 업체 안내문을 촬영하고 미리본다. 카메라를 거부해도 사진 파일 선택과 사진 없는 정정을 지원한다. 이미 권한을 차단한 경우 브라우저의 해당 사이트 설정에서 변경할 수 있다. 서버 미연결 화면에서는 접수 버튼이 비활성화되고 사진은 기기 안에서만 처리된다. GPS와 카메라는 각 기능을 사용할 때 별도로 요청한다.

## 2. 내 컴퓨터에서 실제 저장까지 확인하기

API까지 실행할 때는 Node.js 24 이상을 사용한다. 프로젝트 루트의 첫 번째 터미널에서 실행한다.

```sh
npm ci
npm run api
```

두 번째 터미널에서 `npm run dev`를 실행하고 출력된 localhost 주소로 접속한다. Vite가 `/api` 요청을 기본 `127.0.0.1:8787`로 전달한다. 카카오 키 없이도 등록 업체 거리 검색과 실제 정정 접수가 동작한다. 다른 기기에서 카메라·GPS를 확인할 때는 HTTPS 주소를 사용한다.

업체 전화번호 오류 또는 영업 종료를 골라 **정정 요청 접수**를 누른다. 서버가 저장한 뒤 `GM-`으로 시작하는 접수번호가 표시된다. 세 번째 터미널에서 확인한다.

```sh
npm run inbox
npm run test:api
```

서버는 정정 내용과 선택적 JPEG를 비공개 SQLite에 저장한다. 운영자는 서버에서만 접수함을 읽는다. 계정 이메일과 사용자 GPS를 정정 기록에 넣지 않는다. 사진은 브라우저와 서버 양쪽에서 다시 인코딩한다. 처리 담당자는 제보를 원출처와 대조한 후 업체 정보를 갱신한다. 공개 목록에는 접수 내용이 자동 반영되지 않는다.

## 3. 카카오 로컬 API 준비하기

1. 카카오디벨로퍼스에서 사용할 앱을 선택하거나 생성한다. 앱의 **카카오맵 → 사용 설정**을 켜고 무료 쿼터 적용 여부를 확인한다. 유료 한도는 운영 예산이 정해졌을 때 별도로 설정한다. [카카오맵 설정과 무료 쿼터](https://developers.kakao.com/docs/ko/kakaomap/common)
2. 앱의 **REST API 키**를 준비한다. 로컬에서 시험하려면 최초 한 번 `cp -n .env.example .env`를 실행하고 `.env`의 `KAKAO_REST_API_KEY`에 입력한다. 키를 브라우저용 변수나 공개 저장소에 올리지 않는다. 허용 IP를 제한한 키는 요청을 보내는 서버의 공인 IP를 등록한다. [REST API 설정](https://developers.kakao.com/docs/ko/rest-api/getting-started)
3. API를 재시작하고 **내 위치로 찾기**를 누른다. 결과에 **카카오 장소 검색**이 표시되면 실연동이다. 키를 비우면 **길목 등록 업체**가 표시된다. 카카오 오류나 쿼터 초과는 검색 실패로 표시된다. 서버는 약 0.001도 단위의 좌표로 대리운전 업체를 검색하고, 응답의 거리·주소·공개 전화번호·업체 링크를 사용한다. [키워드 장소 검색 명세](https://developers.kakao.com/docs/ko/local/dev-guide#search-by-keyword)

## 4. Oracle VM과 도메인 준비하기

1. OCI 콘솔에서 홈 리전과 잔여 Always Free 자원을 확인한다. Ubuntu ARM64와 `VM.Standard.A1.Flex`의 1 OCPU·6GB 메모리·50GB 부트 볼륨은 소규모 팀 검증용 시작안이다. 생성 화면의 무료 대상과 예상 비용을 확인한다. 재고는 리전과 시점에 따라 달라질 수 있다. [Oracle 무료 자원](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm)
2. 인터넷 게이트웨이·기본 경로가 있는 VCN 공용 서브넷에 VM을 만들고 공인 IP와 본인 SSH 공개키를 연결한다. OCI 보안 규칙과 VM 방화벽에서 웹용 TCP 80·443을 열고, SSH 22는 관리자 접속 대역에 한정한다. API 8787은 컨테이너 내부에서만 사용한다. [Oracle 인스턴스 생성 가이드](https://docs.oracle.com/en-us/iaas/Content/Compute/tutorials/first-linux-instance/overview.htm)
3. 보유 도메인의 베타용 호스트명에 VM 공인 IPv4를 가리키는 DNS A 레코드를 만든다. Ubuntu VM에 SSH로 접속한 뒤 Git, Docker Engine, Docker Compose 플러그인을 설치한다. `sudo docker compose version`으로 확인한다. [Ubuntu용 Docker 설치](https://docs.docker.com/engine/install/ubuntu/)

## 5. 웹과 API를 같은 HTTPS 주소로 배포하기

VM에서 이 변경이 포함된 프로젝트를 열고 아래 순서대로 진행한다. 최초 배포라면 프로젝트를 복제한다.

```sh
git clone https://github.com/dongbinr56-maker/Drunk_map.git
cd Drunk_map
cp -n .env.example .env
chmod 600 .env
```

`.env`의 `SITE_HOST`에 실제 호스트명을 넣는다. 예를 들어 `beta.example.org`처럼 프로토콜과 경로 없이 쓴다. 카카오 실검색을 사용할 때는 `KAKAO_REST_API_KEY`도 설정한다. 같은 호스트에서 웹과 API를 함께 쓸 때는 `VITE_API_BASE_URL`과 `ALLOWED_ORIGINS`를 비워 둔다.

```sh
sudo docker compose config --quiet
sudo docker compose up -d --build
sudo docker compose ps
```

실제 도메인의 `https://<호스트명>/api/health`에서 `{"ok":true}`를 확인한다. Caddy가 인증서를 발급·갱신하며 정적 웹과 `/api/`를 같은 도메인으로 제공한다. 발급이 지연되면 DNS, 80·443의 외부 접근, `sudo docker compose logs web`을 확인한다. [Caddy HTTPS 요구사항](https://caddyserver.com/docs/automatic-https)

## 6. 기존 GitHub Pages 주소에도 실제 API 연결하기

OCI 주소에서만 서비스하면 이 단계는 건너뛴다. 기존 팀 공유 링크를 계속 사용할 경우 다음 두 설정을 함께 적용한다.

1. VM의 `.env`에 `ALLOWED_ORIGINS=https://dongbinr56-maker.github.io`를 지정하고 `sudo docker compose up -d api`를 실행한다. 웹 출처에는 `/Drunk_map/` 경로를 붙이지 않는다.
2. GitHub 저장소 **Settings → Secrets and variables → Actions → Variables**에서 공개 변수 `VITE_API_BASE_URL`을 `https://<호스트명>/api`로 설정한다. 이 값은 브라우저에 보이는 API 주소다. 카카오 키는 VM의 `.env`에만 둔다.
3. **Actions → Deploy beta to GitHub Pages → Run workflow**로 다시 빌드한다. Pages에서 사진 없는 정정 1건을 제출하고 OCI의 `sudo docker compose exec api npm run inbox`에 같은 접수번호가 찍히는지 확인한다.

## 7. 운영 전 검수하기

- iOS Safari와 Android Chrome에서 위치 허용·거부, 지역 선택, 근처 결과가 없는 경우를 확인한다. 카카오 키가 설정된 환경에서는 알려진 업체 근처에서 목록의 출처·전화번호·지도 링크를 대조한다.
- 업체 안내문을 촬영·미리보기·취소한 뒤 카메라가 꺼지는지 확인한다. 서버로 전송한 사진을 확인할 때는 `sudo docker compose exec api npm run inbox -- <접수번호> /tmp/notice.jpg`처럼 새 파일을 지정한다. 내보낸 사진은 운영자의 관리 대상이므로 확인 후 삭제한다.
- 서버 내부의 `inbox` 볼륨은 컨테이너 재시작 이후에도 유지된다. 접수 기록은 30일 기준으로 API 시작 시와 실행 중에 정리한다. 실제 이용자를 받기 전 운영 담당자와 삭제 요청을 받을 연락처를 정하고, 보관기간에 맞춰 VM 밖에 비공개 백업과 복원을 검증한다.
- 베타 계정은 기기 내부 모의 인증이다. 서버 정정 접수는 계정 식별자 없는 비공개 접수로 동작하며, 기기에는 접수번호·업체·유형·접수시각 요약을 보관한다. 운영 서버의 사용자 인증, 기기 간 접수내역 복원, 실제 결제는 후속 개발 항목이다.
