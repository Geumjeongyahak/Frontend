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

# P0-07 · 테스트 삭제 탐지

계획서 [버전 286](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3)의 대시보드 Phase 27 중 테스트 삭제 탐지를 다룬다. 원본은 `f91ea9b9aba255fe2451c38a3dacd2e613d5daca`이다.

## 검사

`node scripts/migration/check-tests.cjs`는 Git 원본과 현재 추적·미추적 파일에서 테스트 경로와 정적 테스트 선언을 수집한다. 원본 파일이 사라지거나 같은 파일에서 테스트 이름·상위 묶음별 활성 선언 수가 줄면 실패한다. 초기화 파일과 실행 훅은 테스트 선언으로 세지 않는다. `skip`, `todo`, `fixme`, `only` 선언도 활성 테스트로 세지 않는다.

정당한 이동이나 삭제는 `docs/migration/test-migrations.json`에 기록할 수 있다. `files` 항목에는 `from`, `to`, `reason`, `evidence`가 필요하다. `cases` 항목에는 `path`, `name`, `reason`, `evidence`가 필요하다. `name`은 오류 메시지에 표시된 JSON 배열 문자열이다. 근거는 저장소 안에 존재하는 내용이 있는 Markdown 파일이어야 한다. 변경 사유와 대체 검증은 해당 문서에서 리뷰한다.

## 검증과 한계

- 원본 76개와 현재 79개 파일을 대조했다. `node scripts/migration/check-tests.cjs`가 통과했다.
- `node --test scripts/migration/test-check-tests.cjs`의 5개 테스트가 통과했다. 임시 디렉터리에 원본을 복사해 파일 삭제, 개별 테스트 비활성화, 이동과 근거 경로 누락·빈 파일·상위 경로, 사유 누락을 검증했다.
- 정적 선언을 검사한다. 매개변수 배열의 행 수, 실행 중 생성되는 테스트, 단언의 의미와 실행 결과는 증명하지 않는다. 원본 커밋이 로컬 Git 이력에 있어야 한다.
- 워크플로, 검증 목록, 서비스 코드는 변경하지 않았다. 이 작업은 P0-07 전체 판정이 아니다.

## 모델 실행 기록

- 정책상 구현·테스트 작성 요청은 GPT-6 Luna High, 문서 작성은 GPT-6 Luna Medium이다.
- 실제 실행 모델과 추론 수준, 사용량은 별도 실행 로그에서 확인할 수 없다. 모델 전환 요청은 없으며 정책 준수 여부는 확인 불가다.
