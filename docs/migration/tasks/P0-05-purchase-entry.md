---
required_docs:
  - docs/migration/phases/P0.md
  - docs/architecture/testing-conventions.md
---

# P0-05 · 관리자 구매 요청 진입 회귀

## 범위

관리자 결제 요청 화면의 미사용 생성 상태를 정리하기 전 현재 제공되는 조작을 확인한다. 기존 `purchaseRetry.test.tsx`는 구매 완료 요청의 결제 확인과 재시도를 검사한다. `AdminDashboardPage.menu.test.tsx`와 `menu.pw.ts`는 사용자 관리 메뉴 상태를 검사한다. 대기 요청 승인·반려와 생성 버튼 부재는 별도 확인이 필요했다.

P0의 업무 회귀 기준과 테스트 규칙에 따라 실제 관리자 화면, Query 캐시, API 클라이언트와 MSW를 사용한다. 서비스 및 교원·모바일 생성 경로는 변경하지 않는다.

## 검증

`npm test -- components/admin/purchase-requests/purchaseEntry.test.tsx`에서 대기 요청 목록과 승인·반려 확인, 반려 사유, 처리 후 상태 갱신을 확인한다. 관리자 구매 목록에 생성 조작이 없으며 관리자 및 일반 구매 생성 POST가 발생하지 않는지 검사한다. 기존 요청의 승인·반려 PATCH만 모의 처리한다.

실제 서버 저장과 브라우저 이동은 미검증이다. 이 검사는 관리자 화면의 현재 진입 동작에 한정된다.

## 실행 기록

6bee9d9에서 임시 테이블 행 타입과 미설치 개발 의존성을 발견했다. 행을 HTMLTableRowElement로 한정하고 npm ci로 복구했다. 상태를 재조회한 목록과 요청 횟수를 대조한 최종 단독 검사 2건, 타입 검사, ESLint와 포맷 검사가 통과했다. #293과의 차이는 보고서뿐이다. Luna High에 원본 검사 작성을 요청하고 총괄이 상태 대조와 격리 복원 및 타입을 보완했다. 실제 모델 로그와 사용량은 미확인이다.
