---
required_docs:
  - docs/migration/phases/P0.md
  - docs/migration/tasks/P0-04-routes.md
  - docs/migration/tasks/P0-04-api.md
---

# P0-04 · 기존 구현과 목표 모듈

[계획서](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3) 버전 286의 4장·부록 A와 d39fb9b의 검증 매트릭스, 관리자 메뉴, 상태 지도에서 업무별 경로를 대조했다. 전체 소스 목록은 [원본 분석](P0-03.md)에 둔다.

[이관 지도](../migration-map.json)의 legacy는 원본 f91ea9b에서 확인할 대표 경로 112개다. 한 업무의 조사 범위를 보여 주며 파일 전체를 옮기라는 지시는 아니다. targets는 4장의 그룹 경로를 반영한 목표 모듈 82개다. 공통 모듈은 여러 업무에 연결된다. 신규 경로에 실제 파일이 생기면 actual에 파일을 기록하고 decisions에 task와 reason으로 이동·유지·분리·통합·삭제 사유 및 해당 함수명을 적는다. 일시 연결이 남으면 in_progress를 유지한다.

원본 커밋이 있는 체크아웃에서 `node scripts/migration/check-map.cjs`를 실행한다. 원본 경로는 Git 원본 트리, 구현 경로는 현재 추적 파일과 비교한다. `node --test scripts/migration/test-check-map.cjs`는 잘못된 원본과 근거 없는 완료 표시를 검사한다. 초기 상태는 35개 모두 planned다. 실행·화면 동일성은 별도 검증한다.

총괄이 #252·#253의 조사 근거를 통합했다. 모델 정책 v1 적용, 상향 없음. 실제 모델·추론 수준과 사용량 확인 불가. 검사 및 리뷰는 PR에 기록한다.
