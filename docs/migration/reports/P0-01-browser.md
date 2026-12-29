# 격리 브라우저 검증

## 재현 조건

- FE 빌드 시작 시점 8d5f80c, BE dc1f48003764a26f3fe2ac5cbca865990228073d, Node 22.22.0, Java 21, PostgreSQL 16, Chromium 145.0.7632.6을 사용했다. 빌드 도중 문서 서식만 수정됐다. 서비스 소스는 f91ea9b와 동일하다.
- 백엔드의 `scripts/browser-e2e/compose.yml`은 DB를 tmpfs에 두고 API와 DB는 내부 네트워크만 사용한다. 게이트웨이만 127.0.0.1:18080에 공개한다. `scripts/browser-e2e/smoke.py`로 합성 학생을 관리자가 조회할 수 있고 게스트는 403을 받는지 확인한다.
- 프론트엔드 `.github/workflows/browser.yml`과 같은 `CI=true`, `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:18080`, `NEXT_PUBLIC_DEPLOY_TARGET=CI`, `NEXT_TELEMETRY_DISABLED=1`을 설정한다. 일반 검증 빌드의 포트 8080을 재사용하지 않는다.

## 재실행

1. 포트 3000과 18080 및 Docker Compose 프로젝트 gjlearn-browser가 비어 있는지 확인한다. 기존 사용자가 있으면 작업을 보류한다. 전용 BE checkout에서 Git Bash로 `bash scripts/browser-e2e.sh up`을 실행한다. 승인한 로컬 서버, DB와 초기 데이터가 일치할 때만 계속한다.
2. FE에서 위 환경으로 `npm ci`, `npm run build`를 실행한다. public과 .next/static의 내용을 각각 .next/standalone/public과 .next/standalone/.next/static으로 복사한다. `npx playwright install chromium --only-shell`로 잠금 버전의 브라우저를 준비한다.
3. `QUALITY_FE_COMMIT`, `QUALITY_BE_COMMIT`에 실제 SHA를 넣고 `npx playwright test --config=tools/quality/browser/playwright.config.ts`를 실행한다. 별도 기준을 검증하지 않는 캡처에서는 COMPARE_BASELINE을 설정하지 않는다. `.quality-results/browser`의 결과와 이미지를 회차별로 분리한다.
4. 이 실행에서 만든 스택만 BE에서 `bash scripts/browser-e2e.sh down`으로 종료한다. 새 초기 데이터는 다시 up으로 생성한다. 실패 후 재시도 동작을 검증할 때는 중간에 초기화하지 않는다.

## 반복 측정

Windows, 1440×960, ko-KR, Asia/Seoul, DPR 1에서 게스트 명단 접근 거부와 관리자 로그인·분반 명단 조회가 두 차례 모두 통과했다. 각 회차는 19.2초, 7.1초였다. 두 PNG를 디코딩해 비교한 결과 로그인은 동일했고 분반은 1,382,400픽셀 중 26픽셀(약 0.00188%)이 달랐다. 로컬 캡처 간 차이이며 공식 기준선 비교는 미실행이다. 서비스 워커는 차단했고 실제 PWA와 타 역할의 저장·재시도·외부 연동은 이 결과로 검증되지 않는다.
