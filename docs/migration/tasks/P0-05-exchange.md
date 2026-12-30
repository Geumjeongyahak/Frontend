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

# P0-05 · 교환 대상 선택 회귀

계획서 [버전 286](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3)의 6.2, 6.2.2와 [검증 목록](../verification-matrix.json)의 EXCHANGE-ACCEPT-001을 적용한다. 서비스 기준은 `f91ea9b9aba255fe2451c38a3dacd2e613d5daca`이다.

## 범위와 결과

- `app/staff/class-management/exchange-request/[postId]/accepted/page.test.tsx`에서 실제 승인 화면과 조회 훅, 제안 목록을 렌더링한다.
- 서로 다른 두 제안을 조회한 뒤 쿼리의 `proposalId`를 101에서 102로 변경해 선택한 내용만 표시되는지 확인한다.
- 없는 ID, 숫자가 아닌 값, 0, 음수, 소수와 쿼리 누락 시 두 제안이 모두 사라지고 빈 목록 안내가 표시되는지 확인한다.
- 제안 조회가 동일 신청 ID로 한 번 실행되는지 확인한다. 라우터와 API 함수는 모의 처리하며 서비스 코드는 변경하지 않았다.

## 검증과 한계

- `npm test -- --maxWorkers=2 'app/staff/class-management/exchange-request/[postId]/accepted/page.test.tsx'`에서 1개 통과했다.
- 실제 브라우저의 URL 이동, 서버 권한과 저장 결과는 미검증이다. 역할별 합성 계정과 초기 데이터를 복원한 격리 환경에서 확인해야 한다.
- 이 작업은 P0-05 전체 완료 판정이 아니다.

## 모델 실행 기록

- 정책상 테스트 작성 요청은 GPT-6 Luna High, 문서 작성은 GPT-6 Luna Medium이다.
- 실제 실행 모델과 추론 수준, 사용량은 별도 실행 로그에서 확인할 수 없다. 모델 전환 요청과 재시도는 없으며 정책 준수 여부는 확인 불가다.
