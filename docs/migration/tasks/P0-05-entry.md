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

# P0-05 · 진입 경로와 권한

#249와 #252의 격리 계정 및 라우트 기준을 적용한다. tools/quality/browser/entry.pw.ts에서 정적 리다이렉트, 로그인 실패와 재시도, GUEST의 관리자 접근 거부와 외부 복귀 주소 무시를 확인한다. 서비스와 배포 설정을 유지한다.

## 검증 결과

2116d04의 작업 트리에서 P0 테스트 지침을 적용했다. Node 22.22.0, BE dc1f480, 원본 서비스 빌드의 Chromium에서 `npx playwright test entry.pw.ts --config=tools/quality/browser/playwright.config.ts` 5건 통과. 첫 실행에서 returnTo의 슬래시 인코딩 차이로 1건이 실패해 URL의 검색 조건 값을 해석한 뒤 비교하도록 고쳤다. R14·58·63 목적지, R28 로그인 경로, 로그인 401 이후 200, R27 접근 거부와 홈 이동, A02 외부 주소 차단을 확인했다. Google 로그인과 인증 코드 검증은 제외한다.

총괄 직접 수행. 모델·사용량은 실행 로그로 확인할 수 없으며 전환하지 않았다.
