---
required_docs:
  - docs/migration/phases/P0.md
  - docs/migration/tasks/P0-02-roles.md
  - docs/migration/reports/P0-01-browser.md
---

# P0-05 · 시간표 복사와 부분 저장

기준 ac7dc8e에서 P0 지침, 테스트 규칙, 계획서 v286의 4.8.1·6.2.2절을 적용했다. #249의 루프백 전용 요청과 격리 검사를 공유 모듈로 옮긴다. 실행할 때마다 [전용 스택](../reports/P0-01-browser.md)을 새로 준비한다. 테스트 종료 후 해당 스택을 내린다. 운영 서버와 서비스 구현은 변경하지 않는다.

## SCHEDULE-COPY-003

- 가상 학생의 테스트분반과 빈 시간표를 확인한다. 관리자 계정으로 2099년 3월 월요일의 교사 미배정 1·2교시를 생성한다. 1교시만 4월로 복사해 원본 두 건과 복사본 한 건을 조회한다.
- 2교시와 이미 복사된 1교시를 한 번에 요청한다. 409와 BIZ-05-003, 실패한 원본 ID를 확인한다. 대상 기간에 2교시가 추가되지 않았고 두 기간의 과목 목록이 요청 전과 일치해야 한다.
- 중간에 데이터를 초기화하지 않고 2교시만 재시도한다. 기존 3건을 유지하면서 2교시 한 건만 추가되는지 다시 조회한다.

## 결과와 한계

Windows, Node 22.22.0, BE dc1f480의 격리된 Spring Boot·PostgreSQL에서 `npx playwright test --config=tools/quality/browser/playwright.config.ts`로 4건을 실행했다. 모두 통과했다. 테스트 파일과 공유 모듈의 TypeScript strict 검사도 통과했다. 초기 데이터는 tmpfs 종료로 폐기했다. 교사 배정과 연동되는 수업 행, 화면에서 충돌을 표시하는 동작은 이 API 검사의 범위에서 제외한다.

baseline에 Luna High로 API 계약 조사를 요청했다. 총괄이 원본 컨트롤러와 기존 충돌 검사를 대조하고 구현·실행했다. 실제 실행 모델과 사용량은 확인 불가다. 전환 없음. PR에 CI 결과와 리뷰를 기록한다.

#252와 #253 병합 뒤 d39fb9b에서 SCHEDULE-COPY-003과 호출 경로를 다시 대조했다. 테스트 도구 작업 당시의 로컬 빌드는 f91ea9b와 동일한 서비스 소스를 사용했다.
