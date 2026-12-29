---
required_docs:
  - AGENTS.md
  - CONTRIBUTING.md
  - docs/migration/README.md
  - docs/migration/model-routing.md
  - docs/migration/phases/P3.md
  - docs/migration/reports/P2.md
  - docs/architecture/overview.md
  - docs/architecture/testing-conventions.md
  - docs/architecture/fsd-conventions.md
  - docs/architecture/dependency-rules.md
---

# P3-04-base · 디자인 토큰과 날짜 선택 기반

## 계획

- 기준 9419def의 styles/tokens.ts와 utils/datePicker.ts 및 주간·모바일 시간표 사용처를 확인한다.
- 기존 경계에서 토큰의 styled-components 서버 렌더링과 날짜 선택 지원·미지원·예외·SSR 동작을 먼저 검증한다.
- 토큰을 Shared config, 날짜 선택을 Shared lib에 옮긴다. 기존 경로는 명시적으로 재수출하고 다른 호출처는 유지한다.
- 동일한 검사와 타입·린트·서식·FSD·Steiger로 확인한다.

## 참조와 적용

기준 9419def의 required_docs 문서를 적용했다. AGENTS와 CONTRIBUTING의 변경 검사·검증 기록, P3의 시간표 선행 분리, P2 보고서의 기존 경계, 아키텍처 개요와 FSD·의존성 규칙의 Shared 공개 경로, 테스트 규칙의 SSR 및 경계값 검사를 적용한다. 모델 정책에 따른 실제 모델·추론 로그는 독립적으로 확인할 수 없다.

## 결과

원본과 이관 후 각각 2파일 3건이 단일 worker에서 통과했다. Node 환경에서 styled-components의 서버 CSS와 토큰 참조 동일성, 날짜 선택기의 수신 객체·미지원·예외·기존 경로 동일성을 확인했다. 초기 이관 후 검사에서 모듈 네임스페이스 전체 비교가 테스트 런타임의 추가 속성 때문에 실패해 각 공개 값의 동일성을 검사하도록 수정했다.

타입 검사, 대상 ESLint·Prettier, FSD 경계 검사와 Steiger가 통과했다. 실제 브라우저 날짜 선택기와 화면 비교, 전체 빌드는 이 작업에서 실행하지 않았다.
