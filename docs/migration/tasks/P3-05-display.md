---
required_docs:
  - AGENTS.md
  - CONTRIBUTING.md
  - docs/migration/README.md
  - docs/migration/model-routing.md
  - docs/migration/phases/P3.md
  - docs/architecture/overview.md
  - docs/architecture/fsd-conventions.md
  - docs/architecture/dependency-rules.md
  - docs/architecture/testing-conventions.md
---

# P3-05-display · 과목 표시 규칙

교원·모바일 주간 시간표가 사용하는 과목 활성 필터, 기간·교사명 표시와 미배정 상수를 Subject Entity의 `lib`로 옮긴다. 공개 API를 명시하고 기존 관리자 경로는 재수출해 호출처를 유지한다. 요일·시간·배정일 표시와 관리자 전용 호출은 그대로 둔다. 신규 모듈은 기존 관리자 코드를 참조하지 않는다.

기존 경로를 사용하는 회귀 테스트로 활성 여부, 공백·미배정 이름과 누락된 날짜 표시를 고정한 뒤 새 공개 경로와 결과를 대조한다. 대상 테스트와 FSD 검사를 실행한다. API 요청, 화면과 캐시는 변경하지 않는다.

모델 배정은 [정책](../model-routing.md)의 Worker·Tester GPT-6 Luna High다. 실제 실행 모델·추론 수준은 확인 불가다.

## 검증 결과

기존 경로의 회귀 테스트 3개를 이동 전에 통과시켰다. 이동 후 공개 경로와 재수출 동일성을 포함한 표시·주간 선택·복사 테스트 23개와 FSD 검사(위반 0건), 변경 파일 ESLint·Prettier를 통과했다. 실제 화면 캡처와 서버 요청은 실행하지 않았다.
