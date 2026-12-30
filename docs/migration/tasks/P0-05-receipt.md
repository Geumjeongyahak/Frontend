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

# P0-05 · 품의서 영수증 교체 회귀

계획서 [버전 286](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3)의 6.2, 6.2.2와 [검증 목록](../verification-matrix.json)의 FINANCE-RECEIPT-001을 적용한다. 서비스 기준은 `f91ea9b9aba255fe2451c38a3dacd2e613d5daca`이다.

## 범위와 결과

- `components/staff/finance-management/FinanceRequestDetailPage.receipts.test.tsx`에서 작성자 권한으로 선금 품의서 화면을 열고 기존 영수증이 있는 상태에서 새 이미지 두 개를 선택해 저장한다.
- 두 번째 연결 실패 시 기존 영수증 삭제 호출 0건, 오류 표시, 수정 화면 유지와 상세 재조회를 확인한다.
- 성공 시 두 새 파일 연결 뒤에만 기존 영수증 삭제가 호출되는지 확인한다.
- API 함수와 라우터는 모의 처리한다. 서비스 코드와 API 계약은 변경하지 않았다.

## 검증과 한계

- `npm test -- --maxWorkers=2 components/staff/finance-management/FinanceRequestDetailPage.receipts.test.tsx`에서 2개 통과했다.
- `npm run typecheck`, 변경 테스트 파일의 `npx eslint`, `npx prettier --check`가 통과했다.
- 실제 업로드, 서버 저장과 DB 재조회, 브라우저 실행은 미검증이다. 첫 번째 새 파일 연결 후 두 번째 연결이 실패하면 새 파일이 일부 남을 수 있다. 서버 상태는 격리 환경에서 확인해야 한다.
- 이 작업은 P0-05 전체 완료 판정이 아니다.

## 모델 실행 기록

- 정책상 테스트 작성 요청은 GPT-6 Luna High, 문서 작성은 GPT-6 Luna Medium이다.
- 실제 실행 모델과 추론 수준, 사용량은 별도 실행 로그에서 확인할 수 없다. 모델 전환 요청과 재시도는 없으며 정책 준수 여부는 확인 불가다.
