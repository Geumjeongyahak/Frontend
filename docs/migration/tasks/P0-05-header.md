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

# P0-05 · 이메일 인증 헤더 회귀

계획서 [버전 286](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3)의 6.2, 6.2.2 및 [검증 매트릭스](../verification-matrix.json)의 R03-route와 A02를 참조했다. 서비스 기준은 `b9e13e551bcde48c7ef0d93f17b8be64df1e7f00`이다.

## 검증 방법

`node tools/quality/verification/header-runtime.cjs build`로 현재 체크아웃의 Next standalone을 빌드한다. 서비스 파일 변경 여부와 환경 파일을 검사하고 합성 API 주소를 빌드에 지정한다. 이후 `npx playwright test --config tools/quality/verification/header.config.ts`를 실행한다. 서버는 127.0.0.1:3003에서만 실행하며 기존 CI의 검사 설정과 분리했다.

브라우저 요청은 로컬 사이트의 읽기 요청만 허용한다. 가입 요청은 지정된 주소와 메서드를 합성 응답으로 가로채며 그 외 요청과 WebSocket은 차단한다. 브라우저와 서버 프록시도 사용 불가능한 로컬 주소로 설정한다. 빌드 SHA와 ID는 로컬 `.quality-results/header/build.json`, 실행 결과는 같은 폴더의 `playwright.json`에 남는다.

## 기준 동작

390·768·769·1440px에서 인증 페이지 직접 진입과 새로고침을 확인했다. 768px까지 헤더가 숨겨지고 769px부터 표시된다. 일반 비밀번호 재설정 요청 화면에서는 헤더가 표시되며 메뉴를 열면 배경색이 초록색으로 바뀌고 닫으면 원래 색으로 돌아간다.

390·1440px에서 실제 가입 폼의 합성 제출로 인증 화면에 클라이언트 이동하고 브라우저 뒤로 가기와 로그인 화면의 비밀번호 링크로 일반 경로에 복귀했다. 모바일 생년월일은 네이티브 달력 대신 숨겨진 날짜 입력에 변경 이벤트를 전달했다.

## 한계

헤더 표시와 계산된 색상을 검사했다. 픽셀 이미지 비교, 실제 이메일 전송, 실제 계정 생성과 인증 완료는 검사하지 않았다. 인증 완료 링크의 외부 이동과 서비스 워커는 실행하지 않았다. 서비스 코드는 변경하지 않았으며 이 결과는 전체 P0-05 완료 판정이 아니다.

## 모델 기록

정책 v1에 따라 Luna High를 요청했다. 실제 모델과 추론 수준의 독립적인 실행 로그는 확인하지 못했다.
