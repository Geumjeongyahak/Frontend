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

# P0-06 · 관리자 화면 애니메이션 설정

#267 이후 전체 브라우저 도구 strict 검사에서 admin.pw.ts의 reducedMotion 설정이 Playwright의 옵션 타입과 일치하지 않았다. 기존 의도인 reduce를 contextOptions에 지정하고 실제 브라우저에서 적용 여부와 비교 결과를 확인한다. 기존 이미지와 허용 오차를 교체하지 않는다.

## 실행

b9e13e5에서 원본 P0 검사 규칙을 적용했다. Node 22.22.0, Playwright Chromium, 격리 BE dc1f480에서 관리자 로그인과 분반 명단, 방문자 권한 2건이 8.3초에 통과했다. 브라우저 matchMedia에서 동작 줄이기 설정을 확인했고 직전 동일 환경의 로그인과 분반 PNG 두 쌍의 SHA-256이 일치했다. 도구 전체 strict 타입 검사가 통과했다. 공식 기준 이미지를 변경하지 않았다. 총괄 직접 수행, 실제 모델과 사용량 미확인, 전환 없음.
