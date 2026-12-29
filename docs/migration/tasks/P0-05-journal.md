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

# P0-05 · 일지 부분 저장과 퇴근 중복 회귀

계획서 [버전 286](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3)의 6.2, 6.2.2와 [검증 목록](../verification-matrix.json)의 JOURNAL-PARTIAL-001, ATTENDANCE-CHECKOUT-001을 기준으로 한다. 서비스 기준은 `f91ea9b9aba255fe2451c38a3dacd2e613d5daca`이며 작업 시작 통합 커밋은 `0d7e3019573f4a82612991e74f416cb4bd030ee5`이다.

## 범위와 결과

- `pwa/components/MobileClassJournalWritePage.test.tsx`에서 실제 모바일 화면을 렌더링하고 일지 입력과 제출·수정을 수행한다. API 함수와 라우터는 모의 처리한다.
- 출석 저장 실패 시 오류 표시, 입력 유지, 퇴근·홈 이동 미실행을 확인한다. 재시도 후 출석 저장과 퇴근, 성공 표시와 홈 이동을 확인한다.
- 이미 작성하고 퇴근한 일지의 수정은 수정 API를 사용하고 퇴근 요청을 보내지 않는다. 일지가 없어도 퇴근 상태가 참이면 퇴근 요청을 보내지 않는다.
- 현재 구현은 부분 실패 뒤 재시도할 때 일지 생성 요청을 다시 보낸다. 테스트는 이 현상을 기록한다. 중복 저장 여부와 서버의 멱등성은 확인하지 못했다. 서비스 코드 변경은 범위 밖이다.

## 검증과 한계

- `npm test -- --maxWorkers=2 pwa/components/MobileClassJournalWritePage.test.tsx`에서 3개 통과했다. 첫 실행은 수정 버튼 선택이 잘못되어 1개 실패했다. 버튼 선택을 수정한 뒤 재실행했다.
- `npm run typecheck`, 변경 테스트 파일의 `npx eslint`, `npx prettier --check`가 통과했다.
- 브라우저와 격리 서버·DB 검증은 미실행이다. 실제 부분 저장 상태, 재시도 시 중복 저장 여부와 서버 재조회 결과는 합성 계정과 초기 데이터를 복원한 환경에서 확인해야 한다. 검증 목록의 browser 상태는 유지한다.
- 이 작업은 P0-05 전체 완료 판정이 아니다.

## 모델 실행 기록

- 정책상 테스트 작성 요청은 GPT-6 Luna High, 문서 작성은 GPT-6 Luna Medium이다.
- 실제 실행 모델과 추론 수준은 이 작업에서 별도 실행 로그로 확인할 수 없다. 모델 전환 요청과 재시도는 없으며 사용량은 확인 불가다. 정책 준수 여부는 확인 불가다.
