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

# P0-05 · 게시글 첨부 회귀

계획서 [버전 286](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3)의 6.2, 6.2.2와 [검증 매트릭스](../verification-matrix.json)의 BOARD-ATTACHMENT-001을 참조했다.

## 범위

실제 게시글 수정 컴포넌트를 React DOM과 Vitest로 렌더링하고 MSW에 합성 게시글과 첨부 두 개를 제공한다. 첨부 제거 후 취소 링크를 확인하고 화면을 새로 마운트해 서버 응답에 첨부가 남는지 검증한다. 저장 시 초안 변경, 해당 첨부 연결 해제, 재게시 순서와 남은 첨부를 검사한다. 다른 작성자의 글에서 첨부 변경을 시도하면 쓰기 요청 전에 차단하는지도 검사한다. 예상하지 못한 쓰기는 MSW에서 차단하고 기록한다.

## 검증

- `npm run test -- --maxWorkers=2 components/staff/board/BoardCreatePageClient.attachment-regression.test.tsx components/staff/board/BoardCreatePageClient.attachments.test.tsx` 2개 파일, 5개 테스트 통과
- 신규 테스트 파일 ESLint 통과
- `tsc --noEmit --incremental false` 통과

취소 후 라우트 이동은 언마운트와 재마운트로 모사했다. 편집기는 기존 테스트와 같이 대체했다. 실제 브라우저 이동, 서버 권한 및 영속 저장은 확인하지 않았다. 매트릭스의 브라우저 수준 실행은 별도 격리 환경에서 필요하다.

## 모델 기록

정책 v1에 따라 Luna High를 요청한 제한된 테스트 작업이다. 실행 모델과 추론 수준의 독립적인 실행 로그는 확인하지 못했다. 상향 전환은 수행하지 않았다.
