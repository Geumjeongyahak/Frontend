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

# P0-05 · 모바일 일지 검사의 비동기 상태

#259 통합 후 전체 검사에서 일지 제출 2건이 실패했다. pwa/components/MobileClassJournalWritePage.test.tsx에서 입력 준비 조건과 모의 요청의 격리를 점검한다. 동작 단언과 서비스 소스는 유지한다.

## 결과

12fd55d에서 전체 287개 중 2개 실패, 단독 3개 통과였다. 첫 생성 요청이 없었고 다음 검사는 홈 이동이 없었다. 기존 대기는 일반 문구와 입력 활성화만 확인해 학생별 출석 항목과 초기화 완료를 보장하지 않았다. 학생 선택 상자와 초기값, 진행 중인 조회 0건을 확인하고 React 업데이트를 act 안에서 처리했다. 실패 응답을 다음 검사로 넘기지 않게 초기화했다. 검증 대기 한도는 유지했다.

Node 22.22.0의 수정본에서 단독 3개와 `npm test -- --maxWorkers=2` 59개 파일 287개 통과(108.77초). 대상 ESLint와 타입 검사 통과. 총괄 직접 수행, 실제 모델·사용량 확인 불가, 전환 없음.
