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

# P0-07 · 동작 결함 탐지

계획서 [버전 286](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3)의 대시보드 Phase 27 중 API 누락, 중복 저장, 권한 처리, 모달 상태 전이를 확인했다. 작업은 `48a8012` 이후 통합 체크아웃의 별도 worktree에서 수행했다.

## 기준과 방법

`npm test -- --maxWorkers=2 components/staff/board/BoardCreatePageClient.attachment-regression.test.tsx components/admin/lesson-management/AdminLessonScheduleTables.test.tsx`에서 변경 전 2개 파일, 12개 테스트가 통과했다. 서비스 파일의 원본 바이트를 보관하고 한 번에 한 조건만 변경했다. 각 실행의 종료 후 `finally`에서 원본 바이트를 복원했다. HTTP는 기존 MSW 또는 함수 모의 처리로 격리했다.

각 결함은 `node node_modules/vitest/vitest.mjs run --environment jsdom --pool threads --maxWorkers=2 <테스트 파일> -t <테스트 이름>`으로 실행했다.

## 탐지 결과

| 주입 조건                                                                       | 대상 테스트                                                   | 실제 결과                                       |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------- |
| 게시글 초안 저장 뒤 `detachRemovedAttachments` 호출 제거                        | `detaches only the removed file on save and republishes`      | 종료 1, 삭제 호출이 없는 요청 순서로 단언 실패  |
| 게시글 `publishPost`를 연속 두 번 호출                                          | 같은 테스트                                                   | 종료 1, 중복 PUBLISH로 요청 순서 단언 실패      |
| `assertAttachmentChangeAllowed`의 `isAuthor`를 항상 `true`로 전달               | `does not submit attachment changes to another author's post` | 종료 1, 타인 첨부 변경 차단 문구 단언 실패      |
| 시간표 상세 모달에서 이전 버튼의 `setSettingsModal("settings")`를 `null`로 변경 | `returns from either detail dialog to the settings menu`      | 종료 1, 설정 메뉴 대화상자 개수 0으로 단언 실패 |

네 조건 모두 해당 테스트에서 탐지했다. 복원 후 위 기준 명령을 다시 실행해 2개 파일, 12개 테스트가 통과했다. 복원 직후 Git 상태에 서비스 변경이 없음을 확인했다.

## 범위와 한계

모달 검사는 이전 버튼의 상태 전이를 확인한다. 모든 입력 초기화나 실제 브라우저 포커스 복원을 확인한 결과는 아니다. 실제 서버 저장, 운영 권한, 브라우저 화면은 검증하지 않았다. 다른 오류 유형과 P0-07 전체 완료 판정은 별도다.

## 모델 실행 기록

정책상 구현·테스트 요청은 GPT-6 Luna High, 문서 작성은 GPT-6 Luna Medium이다. 실제 실행 모델과 추론 수준, 사용량은 별도 실행 로그에서 확인할 수 없다. 모델 전환 요청은 없으며 정책 준수 여부는 확인 불가다.
