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

# P0-05 · 시간표 복사 200개 한도

#254와 #255의 경계값 및 격리 검사에 따라 tools/quality/browser/limit.pw.ts에서 합성 분반·과목·복사 응답으로 실제 화면의 요청 수와 선택 ID, 갱신 및 모달을 확인한다. 서비스와 저장 데이터는 변경하지 않는다.

## 결과

a89b792에서 P0 지침을 적용하고 Node 22.22.0과 BE dc1f480의 관리자 로그인을 사용했다. `npx playwright test limit.pw.ts --config=tools/quality/browser/playwright.config.ts`에서 2건이 13.9초에 통과했다.

14개 분반에 월~금 1~3교시를 배치했다. 200건은 2099년 4월과 과목 ID 1~200을 한 번 전송한 뒤 목록을 다시 조회하고 창이 닫혔다. 201건은 전송하지 않고 한도와 대상 수를 알리며 복사 창을 유지했다. 분반·과목 목록과 복사 응답은 합성 데이터다. 서버의 대량 저장 결과는 검증하지 않았다. 총괄 직접 수행, 실제 모델 및 사용량 확인 불가, 전환 없음.
