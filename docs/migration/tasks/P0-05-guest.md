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

# P0-05 · 방문자 인증 회귀

계획서 [버전 286](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3)의 6.2, 6.2.2 및 [검증 매트릭스](../verification-matrix.json)의 A02-normal, A02-boundary를 참조했다. 작업 기준은 `12fd55d`이다.

## 범위

실제 로그인·비밀번호 변경 폼을 React DOM으로 렌더링한다. MSW의 합성 응답으로 허용된 관리자 복귀 경로와 외부 주소 차단, 로그인 실패 시 입력 유지와 토큰 미저장을 검사한다. 비밀번호 변경에서는 잘못된 코드 응답, 링크 누락 및 비밀번호 불일치 시 제출 제한을 검사한다. 외부 주소와 프로토콜 상대 주소는 홈으로 이동한다.

## 검증

- Node 22.22.0에서 `npm ci --prefer-offline --no-audit --no-fund` 성공
- `npm run test -- --maxWorkers=2 components/auth/LoginForm.guest.test.tsx` 6개 통과
- 신규 테스트 ESLint 통과
- `tsc --noEmit --incremental false` 통과

실제 인증 서버, Google 로그인, 메일 전송 및 브라우저 이동은 검증하지 않았다. 라우터 호출은 대체했고 테스트는 이메일 로그인과 비밀번호 변경의 일부 경계만 다룬다. 매트릭스 전체나 A06 교원 모집 검증은 완료하지 않았다. 서비스 코드와 의존성은 변경하지 않았다.

## 모델 기록

정책 v1에 따라 Luna High를 요청했다. 실제 실행 모델과 추론 수준의 독립적인 실행 로그는 확인하지 못했다. 상향 전환은 수행하지 않았다.
