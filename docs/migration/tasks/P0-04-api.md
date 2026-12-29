---
required_docs:
  - docs/migration/phases/P0.md
  - docs/architecture/dependency-rules.md
  - docs/architecture/testing-conventions.md
---

# P0-04 · API와 상태 연결 조사

## 범위와 근거

[계획서](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3) 버전 286의 부록 A, 4.8절, 8.3절을 기준으로 업무 A01~F02를 조사했다. 서비스 기준은 `f91ea9b9aba255fe2451c38a3dacd2e613d5daca`이며 이 작업의 분기점은 `40972fb`다. 두 커밋 사이의 `api/`, `app/`, `components/`, `hooks/`, `lib/`, `pwa/` 변경은 없다.

- [API 지도](../api-map.json)의 `businesses`는 업무별 후보 함수와 모듈을 연결한다. `modules`에는 함수 선언 위치와 HTTP 메서드, 원문 경로 표현식이 있다. `via`는 같은 모듈의 보조 함수를 경유한다는 뜻이다.
- `callsites`는 직접 import한 함수를 호출하는 파일·행, 가장 가까운 함수 또는 콜백, 상위 조건과 해당 함수 안에서 발견한 상태·캐시 관련 호출 및 catch 위치를 기록한다. 같은 API를 여러 업무가 사용하므로 업무별 실제 경로는 별도 PR #252의 `docs/migration/verification-matrix.json`과 함께 대조한다.
- [상태 지도](../state-map.json)는 업무별 진입 조건, 성공·실패 처리, 초기화 기준과 대표 소스 근거를 정리한다. 확인이 필요한 항목은 그대로 표시했다.

## 검증 범위

`node scripts/migration/check-apis.cjs`와 `node --test scripts/migration/test-check-apis.cjs`로 35개 업무, API 선언·경로·호출부 및 상태 근거 누락을 검사한다. 소스의 관련 변경 시 `node scripts/migration/check-apis.cjs --generate`로 API 지도를 갱신한 후 `npx prettier --write docs/migration/api-map.json`을 실행하고 업무 범위와 상태 근거를 다시 검토한다.

정적 추출은 직접 import와 호출을 중심으로 한다. 콜백 전달, 간접 호출, 외부 조건과 실제 실행 순서, 서버 저장 결과는 전수 확인하지 못했다. 직접 호출을 찾지 못한 API도 삭제 대상에 포함하지 않는다. 화면별 권한, 오류·부분 성공 및 캐시 갱신은 후속 회귀 검증에서 실행으로 확인한다.

## 작업 기록

필수 참조 문서는 분기점의 [이관 안내](../README.md), [모델 정책](../model-routing.md), [P0](../phases/P0.md), [작업 지침](README.md), [의존성 규칙](../../architecture/dependency-rules.md), [테스트 규칙](../../architecture/testing-conventions.md), 루트 AGENTS와 기여 안내 및 아키텍처 문서다. 공유 API는 화면별 동작이 달라질 수 있으므로 소스 근거와 실행 확인을 분리했다.

조사·문서 작업에 Luna High를 요청했다. 실제 실행 모델과 추론 수준은 미확인이다. 상향 전환과 사용량은 확인된 근거가 없다.
