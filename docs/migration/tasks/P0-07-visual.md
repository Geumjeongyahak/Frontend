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

# P0-07 · 화면 오류 탐지 실험

#267의 비교기를 tools/quality/verification에서 공유하고 원본 로그인 화면의 브라우저 사본에서 버튼 삭제, 여백 변경, 모바일 가로 넘침, 기준 이미지 교체를 각각 검증한다. 서비스 소스와 실제 기준 이미지, 공식 이력은 변경하지 않는다.

## 검증 기록

7179f42 기준으로 P0 지침과 화면 비교 구현을 확인했다. API 주소가 루프백인 기존 standalone 빌드를 준비해 `npx playwright test --config=tools/quality/verification/controls.config.ts`를 실행했다. 외부 요청을 차단하고 390×844 Chromium에서 브라우저 DOM만 바꿨다. strict 타입 검사 후 재실행해 8.6초에 통과했다.

| 주입 항목        | 실제 탐지                                     |
| ---------------- | --------------------------------------------- |
| 로그인 버튼 삭제 | 버튼 0개, 54,199픽셀 차이                     |
| 여백 변경        | 버튼 위치 변경, 46,069픽셀 차이               |
| 가로 넘침        | 80px 초과, 3,120픽셀 차이                     |
| 이미지 교체      | 각 변경 사본을 최초 해시와 대조해 불일치 탐지 |

각 실험 후 원본을 다시 열어 픽셀 차이와 가로 넘침이 0이고 해시가 일치함을 확인했다. 기존 수집기에는 비교 기준 PNG와 기록된 해시의 대조가 없어 검사를 추가했다. 기준 PNG와 메타데이터를 동시에 교체하는 경우는 별도의 신뢰할 수 있는 기록이 필요하다. 이 실험은 승인된 기준을 갱신하지 않는다. 총괄 직접 수행, 모델·사용량 확인 불가, 전환 없음.
