---
required_docs:
  - AGENTS.md
  - CONTRIBUTING.md
  - docs/migration/README.md
  - docs/migration/model-routing.md
  - docs/migration/phases/P0.md
  - docs/architecture/overview.md
  - docs/architecture/testing-conventions.md
  - docs/architecture/fsd-conventions.md
  - docs/architecture/dependency-rules.md
---

# P0-05 · 교직원 화면의 초기 상태

#252, #258 이후 격리 관리자 계정으로 교직원 라우트의 초기 화면과 잘못된 ID를 브라우저로 확인한다. tools/quality/browser/staff.pw.ts에서 화면 및 API의 원본 상태를 점검한다. 서비스 변경과 실제 업무 데이터 쓰기는 제외한다.

## 검증 결과와 한계

2cfbfc6에서 P0 지침과 라우트 목록을 대조했다. Node 22.22.0, 관리자와 초기 합성 분반, BE dc1f480에서 `npx playwright test staff.pw.ts --config=tools/quality/browser/playwright.config.ts`로 27개 경로의 단일 흐름을 실행했다. 16.3초에 통과했고 인증 외 변경 요청은 없었다. 최초 검사에서 브라우저 시계만 고정하자 주간 시간표의 서버 날짜와 달라 React 418이 발생했다. 시계 강제 지정 대신 월별 일정은 date 조건을, 주간 시간표는 날짜 입력과 다음 주 버튼을 사용해 12월 19일과 26일을 확인했다.

- R39에서 문자 ID를 넣으면 원본은 NaN 경로를 조회해 400을 받고 오류를 표시한다. R48·51·54·55는 상세 정보가 비어 있거나 기본 문구가 표시됐다. 잘못된 ID를 처리하는 UX 개선은 별도 범위다.
- R37·38·43은 격리 데이터에 해당 채널이 없어 안내 문구를 확인했다. 정상 글과 첨부·권한 검증은 남아 있다.
- R47과 R59 외 목록과 입력 폼은 초기 표시를 확인했다. 저장·검색·다른 계정의 권한 검사는 포함하지 않았다.

총괄 직접 수행. 실제 모델·사용량 확인 불가, 전환 없음.
