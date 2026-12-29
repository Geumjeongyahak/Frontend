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

# P0-06 · 시간표 성능 측정

계획서 [버전 286](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3)의 6.5를 참조한다. 홈, 관리자 수업 관리, 교원 주간 시간표, 모바일 시간표의 기준 측정을 위한 로컬 전용 진입점이다.

## 실행

기존 [격리 브라우저 검사](../../../tools/quality/browser/isolated-api.ts)의 검증과 로그인, [공개 화면 측정](../../../tools/quality/verification/public.pw.ts)의 측정 방식을 사용한다. 격리 스택과 동일 소스의 운영용 standalone 빌드를 기존 절차로 준비한 뒤 저장소 루트에서 실행한다.

```sh
npx playwright test --config tools/quality/verification/schedule-perf.config.ts
```

3000은 프런트엔드, 18080은 격리 API 게이트웨이다. 스택 검증 후 합성 관리자 로그인과 격리 DB의 임시 교원 계정 생성·로그인을 수행한다. 시간표 업무 데이터는 변경하지 않는다. 기존 격리 스택이 없거나 검증에 실패하면 실행하지 않는다. 공식 CI 설정은 변경하지 않는다.

## 측정 조건

Chromium, 한국어, 서울 시간대, 기기 배율 1과 모션 감소를 사용한다. 교원 주간 시간표는 서버 날짜와 일치하도록 브라우저 현재 시각을 사용하고 실행일을 서울 기준으로 기록한다. 다른 화면은 고정 시각을 사용한다. 데스크톱은 1440×960, 모바일은 390×844다. 각 화면에서 새 브라우저 컨텍스트의 최초 진입과 동일 컨텍스트의 재방문을 세 번 측정한다. 캐시를 유지하기 위해 요청 라우팅은 사용하지 않는다. 요청은 프런트엔드와 격리 API의 루프백 주소만 프록시 우회하도록 설정하고, 그 밖의 주소는 사용하지 않는 로컬 프록시 포트로 차단한다. WebSocket과 서비스 워커도 차단한다.

화면 준비 문구의 표시, 폰트 준비, 네트워크 유휴 후 측정을 종료한다. 홈은 로그인 폼 표시와 공지 로딩 문구의 종료도 확인한다. 문구 표시까지의 시간과 브라우저 load 이벤트 시간, 리소스 요청 수, 전송량, 클라이언트 JS 인코딩 크기, 가로 넘침과 PNG SHA-256을 기록한다. 관리자 화면은 메뉴 선택부터 시간표 표시까지 준비 시간에 포함한다. 실행별 UUID 아래 `.quality-results/schedule-perf/<실행ID>/<화면>/`에 PNG, 개별 JSON, 중앙값을 포함한 metrics.json을 저장한다. 기존 표본 파일은 덮어쓰지 않는다.

## 검증 상태와 한계

기존 격리 실행에서 교원 화면은 고정 브라우저 시각과 서버 날짜가 달랐을 때 6회 모두 React #418이 발생했다. 교원 화면의 브라우저 시각을 현재 시각으로 변경한 후 4개 화면 검사가 통과했다. 원인으로 시각 불일치가 의심되며 React 내부 원인을 직접 증명한 결과는 아니다.

실행 `7dcf241a-9ef8-4db0-aac7-4211af67ce5e`의 홈 cold-1과 cold-2는 동일했다. cold-1과 cold-3은 전체 1,382,400픽셀 중 33픽셀에서 차이가 났다. 차이는 x=151–158, y=171–382의 로그인 입력과 Google 버튼 왼쪽 테두리에 있었고 RGB 채널 차이는 각각 1이었다. 테두리 렌더링 차이로 추정되며 원인은 확정하지 않았다. 픽셀 허용치는 설정하지 않았으며 PNG 해시 일치 판정은 미해결이다. 이후 실행 결과와 시간 지표는 각 실행의 metrics.json에서 확인한다.

브라우저 리소스 타이밍은 교차 출처의 전송량을 제한할 수 있다. 따라서 0바이트가 실제 전송 없음만을 뜻하지 않는다. PNG 해시는 이미지 차이의 위치나 원인을 설명하지 않는다. 준비 조건 보강 후 [4개 경로 24회 측정](../reports/P0-06-schedule.json)이 35.4초에 끝났다. 원본과 서비스 코드가 같은 bc9daf8에서 검사 파일을 복사해 실행했다. 시간표는 각 6회 동일했고 홈은 2가지 해시가 남았다. 기존 이미지는 변경하지 않았다. 정책 v1에 따라 Luna High가 구현·정적 검사를 담당하고 총괄이 실행·검토했다. 실제 실행 모델과 사용량은 미확인이다.
