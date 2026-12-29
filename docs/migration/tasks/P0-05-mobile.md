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

# P0-05 · 교원 모바일 일지 부분 저장

#252 및 #255의 격리 지침에 따라 tools/quality/browser/mobile.pw.ts에서 교원 계정으로 일지 제출 및 재시도를 확인한다. 출석 요청에만 실패 응답을 주고 그 외 저장과 조회는 격리 서버를 사용한다. 서비스는 변경하지 않는다.

## 원본 결함과 재현

- e18f87d 기준으로 P0 테스트 지침과 제출 순서를 확인했다. 390×844 Chromium에서 2099년 6월 8일로 시계를 고정하고 가상 교원을 배정했다. 관리자 보정 API로 출근을 준비했다. 일지 작성과 학생 결석 선택 후 첫 일지 요청은 200이었다. 출석 저장 요청에만 합성 500을 반환했다.
- JOURNAL-PARTIAL-001에서 오류와 입력은 남지만 이미 저장한 일지와 미저장 출석을 구분해 안내하지 않는다. 재제출하면 같은 일지를 다시 생성해 409로 끝난다. 출석 요청은 처음 한 번뿐이다. 완료 안내, 홈 이동, 퇴근 요청은 없고 재조회 결과도 바뀌지 않았다. 이 검사가 통과해도 업무 복구는 실패다. 업무 정책을 바꾸지 않고 이관 전 결함으로 분리한다.
- ATTENDANCE-CHECKOUT-001은 실패 주입을 해제하고 관리자 보정으로 퇴근 상태를 만든 후 새로고침한다. 기존 일지를 수정하고 출석을 결석으로 제출하면 일지와 출석 PATCH만 발생하고 홈으로 이동한다. 재조회로 수정 내용, 학생 결석, 기존 퇴근 상태를 확인했다.

## 실행

Node 22.22.0, 격리 BE dc1f480, 원본과 같은 서비스 빌드에서 `npx playwright test mobile.pw.ts --config=tools/quality/browser/playwright.config.ts` 통합 흐름 1개 통과. 실행마다 전용 DB를 초기화한다. 위치 기반 출퇴근은 제외한다. 총괄 직접 수행. 실제 모델과 사용량 확인 불가, 전환 없음.
