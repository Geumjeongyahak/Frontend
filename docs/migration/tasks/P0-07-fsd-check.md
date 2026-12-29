---
required_docs:
  - AGENTS.md
  - CONTRIBUTING.md
  - docs/migration/README.md
  - docs/migration/model-routing.md
  - docs/migration/phases/P0.md
  - docs/migration/phases/P2.md
  - docs/architecture/overview.md
  - docs/architecture/testing-conventions.md
  - docs/architecture/fsd-conventions.md
  - docs/architecture/dependency-rules.md
---

# P0-07 · FSD 의존성 검사 예제

계획서 [버전 286](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3)의 대시보드 Phase 25에 따라 목표 구조를 격리 예제로 확인한다. 실제 서비스 코드는 이관하지 않았다.

## 검사 범위

- `scripts/migration/check-fsd.cjs`는 TypeScript AST로 import, re-export, import 타입, 문자열 dynamic import와 require를 조사한다.
- `@fsd/`는 목표 `src/` 경로로, `@/`는 저장소 루트로 해석한다. 상대 경로도 검사한다.
- 상향 참조, 서로 다른 같은 계층 Slice 참조, FSD에서 기존 경로로의 역참조, 외부의 Slice 내부 참조와 공개 index의 와일드카드 export를 탐지한다.
- 타입 전용 참조에도 같은 방향과 공개 경로 규칙을 적용한다. Slice 내부는 상대 경로를 사용하고 자신의 공개 index를 거치지 않는다.
- Entity의 `@x` 참조는 제공 Slice와 소비 Slice가 일치하고 사유와 제거 조건이 기록된 예외에 한해 허용한다. `--exceptions <json-file>`에 `provider`, `consumer`, `reason`, `removalCondition`을 가진 배열을 전달한다. 경로는 `src/entities/...` Slice 경로다.

## 검증과 한계

- `node --test scripts/migration/test-check-fsd.cjs`로 메모리의 격리 파일 예제에서 허용·금지 방향, 공개 경로, 별칭, 타입 참조와 Entity 예외를 검증한다.
- `node scripts/migration/check-fsd.cjs`는 현재 체크아웃의 결과를 출력한다. 현재 목표 FSD 코드가 없으므로 실제 이관 코드의 준수 여부는 아직 확인하지 못했다.
- 문자열이 아닌 동적 import, 패키지 내부 경로, 임의 TypeScript 경로 별칭과 런타임 해석은 검사하지 않는다. Slice는 공개 index와 표준 Segment 이름으로 식별한다. 그룹 폴더 구조가 모호하면 수동 검토가 필요하다.
- 워크플로와 lint 차단 설정은 변경하지 않았다. Phase 2에서 실제 이관 코드와 함께 재검증해야 한다.

## 모델 실행 기록

정책상 구현·테스트 요청은 GPT-6 Luna High, 문서 작성은 GPT-6 Luna Medium이다. 실제 실행 모델과 추론 수준, 사용량은 별도 실행 로그에서 확인할 수 없다. 모델 전환 요청은 없으며 정책 준수 여부는 확인 불가다.
