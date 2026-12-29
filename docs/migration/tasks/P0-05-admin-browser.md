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

# P0-05 · 관리자 사용자 목록의 상태

#249 및 #262 기준으로 tools/quality/browser/menu.pw.ts에서 격리 교원 12명을 생성한다. 검색·페이지·상세·수정·삭제 확인의 메뉴 전환 및 새로고침 결과와 변경 요청 부재를 검사한다. 서비스 구현은 변경하지 않는다.

## 결과

355fb08 기준에서 P0 검증 지침과 사용자 목록의 페이지 크기 11을 확인했다. Node 22.22.0, 격리 서버 dc1f480 및 원본과 동일한 서비스 빌드에서 `npx playwright test menu.pw.ts --config=tools/quality/browser/playwright.config.ts` 1건이 10.9초에 통과했다. 검색 결과 2페이지에서 수정과 삭제 확인을 각각 연 뒤 부서 관리 메뉴로 이동했다. 사용자 관리로 돌아오면 검색어와 2페이지, 목록 항목은 유지되고 상세와 대화상자는 닫혔다. 새로고침하면 사용자 관리가 열리고 검색어와 페이지는 초기화됐다. 화면의 사용자 변경 요청은 0건이었다.

Playwright로 부서 관리 버튼에 직접 포커스를 지정한 뒤 Enter로 전환했다. 대화상자에서 Tab만으로 해당 버튼에 접근할 수 있는지는 검증하지 않았다. 최초 계정 생성은 전용 DB에서만 수행하며 각 실행 전 초기화한다. 총괄 직접 수행, 모델과 사용량 확인 불가, 전환 없음.
