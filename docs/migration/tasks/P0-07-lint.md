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

# P0-07 · 검사 스크립트의 린트 차이 정리

#252·253·256의 scripts/migration 아래 경로·API·지도 검사 및 테스트 6개를 대상으로 한다. 12fd55d 통합 검사에서 원본보다 오류가 23개 늘었다. Node CommonJS 진입부에 한해 기존 #273의 규칙 적용 방식을 사용하고 module을 가리는 지역 변수 이름을 수정한다. 서비스 린트 설정과 기존 오류는 변경하지 않는다.

## 결과

e417950에서 검사 스크립트 6개의 CommonJS 로딩 문장에 한정해 no-require-imports 예외를 두었다. 모듈 탐색의 지역 변수는 apiModule로 바꿨다. 서비스와 전체 ESLint 설정은 유지했다. Node 22.22.0의 검사 스크립트 테스트 18개와 scripts/migration 대상 ESLint를 통과했다. npm run lint는 원본과 같은 오류 18개, 경고 25개로 실패했다. 신규 스크립트 오류는 없다. 총괄 직접 수행, 실제 모델 및 사용량 미확인, 전환 없음.
