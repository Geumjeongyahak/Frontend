# 테스트 규칙

## 현재 실행 방법

- `npm test`는 Vitest를 jsdom 환경에서 실행한다. 특정 파일은 `npm test -- 경로`로 지정할 수 있다.
- `npm run test:watch`는 반복 실행, `npm run typecheck`는 Next 타입 생성과 TypeScript 검사에 사용한다.
- `npm run lint`와 `npm run format:check`로 정적 검사와 형식을 확인한다. `npm run test:coverage`는 별도 품질 설정으로 커버리지를 수집한다.
- 테스트 설정과 초기화는 `vitest.config.ts`, `test/setup.ts`, `mocks/server.ts`를 확인한다. MSW는 미처리 요청을 오류로 처리하고 테스트 사이 핸들러와 저장소를 초기화한다. 개별 테스트의 setup 연결 여부도 확인한다.

## 검증 범위

- 업무 규칙은 입력과 경계값, 오류를 테스트한다. UI는 사용자 행동, 권한, 상태 유지와 초기화를 확인한다.
- API는 요청 경로·인자·응답과 오류 처리, 캐시 갱신을 확인한다. 서버·클라이언트 경계를 이동할 때 기존 인증 및 갱신 조건을 대조한다.
- 이관 전후 같은 입력으로 화면, 요청과 저장 결과를 비교한다. 화면 이동과 반응형 차이도 확인한다.
- 실행 명령, 결과, 기준 커밋과 미검증 항목을 PR에 기록한다. 테스트 코드 확인과 실제 실행 결과를 구분한다. 검사 실패나 누락은 원인과 영향 범위를 남긴다.

## 마이그레이션 CI 보고

`verify-frontend.yml`은 기존 검증과 별도로 `node scripts/migration/ci-report.cjs`를 실행한다. 결과는 GitHub 단계 요약과 검증 산출물의 `.quality-results/migration/ci-report.json`에 기록한다. 보고 단계는 기존 게이트의 통과 조건을 변경하지 않는다.

- PR의 기준 SHA와 head SHA, 실제 checkout SHA를 구분한다. 누락된 값은 미확인으로 표시한다.
- FSD 허용·금지 예제와 기록·지도 검사 테스트, FSD·Steiger·기록·API·상태 지도·경로·테스트 검사를 실행한다. 검사 실패, 보고 누락, 미실행과 기록 경고를 구분한다. 기록 경고는 허용된 코드별 건수로 요약한다.
- PR 본문과 하위 명령의 원문은 요약에 게시하지 않는다. 모델 실행 증빙이 없는 경우 준수 여부를 미확인으로 남긴다.

로컬에서는 `npm ci --no-audit --no-fund`와 `npm ci --prefix tools/quality/analyzer --no-audit --no-fund` 후 `node --test scripts/migration/test-ci-report.cjs`로 보고기를 검사한다. 전체 보고는 위 명령으로 실행한다. PR 기록 검사를 실행하려면 `GITHUB_EVENT_NAME=pull_request`, `GITHUB_EVENT_PATH`에 PR 이벤트 JSON 경로, `MIGRATION_BASE_SHA`와 `MIGRATION_HEAD_SHA`에 각 커밋 SHA를 지정한다. 이벤트가 없으면 기록 검사는 미실행으로 표시한다.

브라우저 검증은 기존 `browser.yml`을 따른다. 잠금 의존성 설치 후 `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:18080`과 CI 빌드 설정으로 standalone을 빌드하고, 고정된 Backend 리비전의 `scripts/browser-e2e.sh up`으로 격리 API를 시작한다. Playwright Chromium 설치 후 `npx playwright test --config=tools/quality/browser/playwright.config.ts`를 실행하며, 종료 시 같은 Backend 작업 디렉터리에서 `bash scripts/browser-e2e.sh down`으로 정리한다. 실제 CI 설정과 리비전은 워크플로를 기준으로 확인한다.
