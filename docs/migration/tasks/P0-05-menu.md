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

# P0-05 · 관리자 메뉴 상태 회귀

계획서 [버전 286](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3)의 6.2, 6.2.2 및 [검증 매트릭스](../verification-matrix.json)의 ADMIN-MENU-001을 참조했다. 작업 시작 커밋은 `0d7e3019573f4a82612991e74f416cb4bd030ee5`, 서비스 기준은 `f91ea9b9aba255fe2451c38a3dacd2e613d5daca`이다.

## 범위

실제 관리자 페이지를 React DOM으로 렌더링하고 합성 관리자 세션과 사용자 응답을 사용한다. 검색과 페이지 선택 후 부서 메뉴를 거쳐 돌아오면 검색과 페이지는 유지되고 선택 상세, 수정 상태, 삭제 확인은 사라지는지 각각 검사한다. 검색 변경 시 첫 페이지로 이동하고 메뉴 키만 세션 저장소에 기록되는지 확인한다. 새로고침 시 유효한 메뉴만 복원하고 잘못된 값은 대시보드로 돌아오는지도 확인한다.

기존 프로젝트에 Testing Library가 없어 의존성 추가 없이 기존 React DOM·Vitest·MSW 검사 방식을 사용했다. 서비스 코드, 매트릭스와 잠금 파일은 변경하지 않았다.

## 검증

- `npm ci --prefer-offline --no-audit --no-fund` 성공
- `npm run test -- --maxWorkers=2 components/admin/AdminDashboardPage.menu.test.tsx` 5개 통과
- `npx eslint components/admin/AdminDashboardPage.menu.test.tsx` 및 `npx tsc --noEmit --incremental false` 모두 통과

실제 브라우저 새로고침, 서버 권한 및 저장 결과는 확인하지 않았다. 새로고침 판정은 합성 navigation timing으로 확인했다. 매트릭스의 브라우저 수준 시나리오 실행은 별도 격리 환경에서 필요하다.

## 모델 기록

정책 v1의 제한된 테스트 작업으로 executor가 수행했다. Luna High로 요청했으며 에이전트 보고에는 GPT-6 Astra로 표시됐다. 요청과 다른 표시의 원인과 실제 추론 수준과 사용량은 실행 로그에서 확인하지 못했다. 상향 전환은 수행하지 않았다.
