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

# P0-05 · 잘못된 상세 ID와 페이지 번호

#252의 경로별 시나리오를 기준으로 tools/quality/browser/boundaries.pw.ts에서 문자와 0을 전달한다. 상세 페이지 7개의 404 화면과 변경 요청 부재, 자료실 3개의 검색 조건 초기화를 확인한다. 서비스 구현과 데이터는 변경하지 않는다.

## 결과와 한계

0d7e301에서 P0 지침과 테스트 규칙, 시나리오 ID를 대조했다. Node 22.22.0, 격리 BE dc1f480 및 원본과 동일한 서비스 빌드에서 `npx playwright test boundaries.pw.ts --config=tools/quality/browser/playwright.config.ts` 20건이 통과했다. R10·22·30·33·36·44·60은 404 제목을 확인할 때까지 변경 요청이 없었으며 R32·35·38은 추가 검색어까지 제거됐다. 계정에 관계없이 처리되는 경로를 비로그인 상태에서 확인했다. 인증 후 데이터 표시, 나머지 동적 경로 5개 및 일반 경로 검증은 포함하지 않았다.

총괄이 직접 구현하고 테스트했다. 실제 모델과 사용량은 확인 불가이며 전환은 없었다.
