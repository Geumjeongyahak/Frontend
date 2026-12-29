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

# P0-05 · 일지 저장 후 출석 실패와 재시도

#255의 격리 검사와 #252의 JOURNAL-PARTIAL-001을 따른다. tools/quality/browser/journal.pw.ts에서 가상 과목과 담당자를 배정한 뒤 일지 저장, 잘못된 출석 요청, 일지 재요청 후 재조회를 비교한다. 서비스와 배포 설정은 유지한다.

## 검증 결과

e18f87d에서 P0 지침과 일지 API 계약을 대조했다. Node 22.22.0 및 격리된 BE dc1f480에서 `npx playwright test journal.pw.ts --config=tools/quality/browser/playwright.config.ts` 1건이 통과했다. 교사로 배정된 관리자와 합성 분반, 2099년 5월 4일 수업을 사용했다. 최초 일지 저장은 200, 빈 출석 목록 요청은 400, 같은 일지 재생성은 409였다. 두 실패 직후 다시 읽은 수업·일지·출석 정보는 최초 저장 직후와 같았다. 별도 초기화 없이 반복 실행할 수 없으므로 매 실행 전 합성 DB를 새로 준비한다.

#259에서 확인한 동일 생성 요청 반복과 대조하면 출석 재시도에 도달하지 못할 위험이 있다. 관리자 권한의 실제 API와 모바일 모의 검사를 각각 실행한 결과다. 일반 교원 브라우저에서 복구 과정을 재현하거나 직접 DB 행 수를 센 결과는 아니다. 원본 동작은 유지했다. 총괄 직접 수행. 모델과 사용량은 확인 불가이며 전환은 없다.
