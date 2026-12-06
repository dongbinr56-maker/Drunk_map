# 사전 확인 대리운전 업체 자료

2026년 12월 6일 업체 홈페이지에서 대표번호와 사업장 주소를 확인했다. 주소에 해당하는 건물의 OpenStreetMap 외곽선 꼭짓점 평균을 검색용 대표점으로 사용한다. 거리는 이용자와 사업장 사이의 대략적인 직선거리이며, 배차 가능 여부와 도착 시간은 업체에서 확인할 수 있다.

| 업체 | 전화 | 사업장 주소와 번호 출처 | 대표점 산출에 사용한 건물 |
| --- | --- | --- | --- |
| 1577 대리운전 | 1577-1577 | [케이드라이브 공식 홈페이지](https://www.1577-1577.com/) | [영등포구 국회대로 632 부지](https://www.openstreetmap.org/way/1453170939) |
| 트리콜 대리운전 | 1600-3333 | [트리콜 약도 및 연락처](https://www.threecall.com/about/contact) | [부산진구 서면로 32 부지](https://www.openstreetmap.org/way/244282781) |

대표점 데이터 © OpenStreetMap contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). 사전 확인 목록은 [driverCatalog.mjs](driverCatalog.mjs)에 있다. [OpenStreetMap 저작권 및 출처](https://www.openstreetmap.org/copyright)

서버에서 카카오 로컬을 사용하면 키워드 `대리운전`과 반경 10 km로 검색하고 좌표를 소수 셋째 자리로 반올림해 전송한다. 이 결과는 저장하지 않으며 각 장소 정보는 카카오맵에서 확인할 수 있다. [카카오 로컬 키워드 검색 API](https://developers.kakao.com/docs/ko/local/dev-guide#search-by-keyword)
