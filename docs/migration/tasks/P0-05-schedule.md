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

# P0-05 · 시간표 복사 회귀

계획서 [버전 286](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3)의 6.2, 6.2.2와 부록 A의 B02를 적용한다. 선행 P0-04의 라우트 조사와 연결한다. 서비스 기준은 `f91ea9b9aba255fe2451c38a3dacd2e613d5daca`이다.

## 범위

`AdminLessonScheduleTables.test.tsx`의 기존 테스트를 유지하고 복사 제한, 날짜 검증, 일반 실패와 재시도를 추가한다. 실제 화면의 분반·요일·교시를 통해 복사 대상을 구성한다. 200개 성공은 요청 ID와 기간, 캐시 무효화 및 재조회를 확인한다. 201개와 잘못된 날짜는 요청이 발생하지 않는지 확인한다. 일반 실패 뒤에는 입력을 유지하고 재시도 성공 후 캐시 갱신과 월 이동을 확인한다. 기존 409 충돌 테스트는 유지한다.

## 검증과 남은 항목

API 함수는 모의 처리한다. 실제 서버의 원자적 저장, 충돌 시 대상 기간 추가 0건, 재시도 후 DB 중복 여부와 브라우저 화면은 이 테스트로 확인할 수 없다. 격리 환경에서 동일 초기 데이터로 확인할 항목으로 남긴다. 서비스 코드와 API 계약은 변경하지 않는다.

- `npm run test -- --maxWorkers=2 components/admin/lesson-management/AdminLessonScheduleTables.test.tsx`에서 9개 테스트가 통과했다.
- `npm run typecheck`, 변경 파일의 ESLint와 Prettier 검사도 통과했다.

이 작업은 P0-05 전체 완료 판정이 아니다.

기준 d39fb9b의 P0 지침과 #252의 SCHEDULE-COPY-003·004를 대조했다. baseline에 Luna High 테스트 구현을 요청했다. 실제 실행 모델과 사용량은 확인 불가다. 상향 전환 없음.
