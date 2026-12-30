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

# P0-05 · 세션 갱신 재시도 회귀

계획서 [버전 286](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3)의 6.2, 6.2.2와 [검증 목록](../verification-matrix.json)의 SESSION-RETRY-001을 적용한다. 서비스 기준은 `f91ea9b9aba255fe2451c38a3dacd2e613d5daca`이다.

## 범위와 결과

- `components/apply/TeacherApplyIntroPage.session.test.tsx`에서 실제 보호 화면 두 개와 인증 훅, Axios 인터셉터를 사용하고 MSW로 응답을 제어한다.
- 만료 토큰으로 동시에 조회하면 갱신 한 번을 공유하고 새 토큰으로 재시도한다. 토큰 변경 이벤트도 각 화면의 세션 조회를 다시 실행한다.
- 갱신 중 토큰을 삭제하거나 갱신이 401로 실패하면 보호 화면이 표시되지 않고 로그인 경로로 이동한다. 이전 토큰이 복원되지 않으며 조회 재시도가 발생하지 않는지 확인한다.
- 서비스 코드는 변경하지 않았다.

## 검증과 한계

- `npm test -- --maxWorkers=2 components/apply/TeacherApplyIntroPage.session.test.tsx`에서 3개 통과했다. 첫 실행에서 토큰 변경 이벤트에 따른 추가 조회를 누락한 기대값을 수정했다.
- 실제 브라우저 이동과 서버 인증은 미검증이다. 라우터 이동 호출과 모의 HTTP 요청을 확인했다. 브라우저 검증은 격리 환경에서 수행해야 한다.
- 이 작업은 P0-05 전체 완료 판정이 아니다.

## 모델 실행 기록

- 정책상 테스트 작성 요청은 GPT-6 Luna High, 문서 작성은 GPT-6 Luna Medium이다.
- 실제 실행 모델과 추론 수준, 사용량은 별도 실행 로그에서 확인할 수 없다. 모델 전환 요청과 재시도는 없으며 정책 준수 여부는 확인 불가다.
