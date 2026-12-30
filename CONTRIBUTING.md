# 기여 안내

## 작업 준비

[AGENTS.md](AGENTS.md)와 [아키텍처 개요](docs/architecture/overview.md)를 읽고 `.nvmrc`의 Node.js와 `npm ci`로 환경을 준비한다. 변경할 화면의 역할, 요청과 캐시, 실패 후 상태를 [업무별 흐름](README.md#업무별-흐름)에서 확인한다.

## PR 작성과 리뷰

- 제목에는 작업 내용과 해당하는 작업 ID를 적는다. [PR 양식](.github/pull_request_template.md)에 목적, 범위, 제외 사항, 이동·분리·통합·삭제 내역을 기록한다.
- 참조 문서와 적용 규칙, 검증 명령·결과·기준 커밋, 관련 품질 변화, 리뷰 결과와 남은 위험을 연결한다. 해당 없는 항목은 이유를 적는다.
- 화면 변경은 같은 입력과 권한으로 전후 동작을 비교한다. 화면 근거는 합성 데이터로 작성한다. 의존 방향, 공개 API, 권한과 상태 초기화, 오류 처리와 재시도 순서를 검토한다.
- 필수 리뷰와 보호 규칙을 지킨다. FSD 이관 PR의 작업 ID·모델 배정과 실행 기록, 통합 브랜치 절차는 [이관 안내](docs/migration/README.md)에 따른다.

## 검증과 복구

[테스트 규칙](docs/architecture/testing-conventions.md)에 따라 대상 회귀부터 검사하고 전체 테스트, 타입, 린트, 형식, 빌드를 확인한다. `node scripts/migration/check-fsd.cjs`와 `node scripts/migration/steiger-report.cjs`로 의존성과 공개 경로를 검사한다.

1. [PR 검사](.github/workflows/verify-frontend.yml)의 실행 요약과 산출물에서 대상 SHA와 실패·미실행·기록 누락을 구별한다. [브라우저](.github/workflows/browser.yml)와 [뷰어 검사](.github/workflows/verify-quality-dashboard.yml)는 각 워크플로의 적용 경로를 확인한다. 보고용 결과로 기존 필수 검사를 대체하지 않는다.
2. [공식 이력](.github/workflows/quality-history.yml)이 비면 실제 병합 SHA의 push 실행에서 browser, measure, record를 확인한다. 일시적인 실패는 해당 실행의 실패한 작업을 다시 실행하고 [이력 색인](https://github.com/Geumjeongyahak/Frontend/blob/quality-history/index.json)에서 PR 번호와 SHA를 대조한다. PR 검사 결과를 공식 측정으로 복사하지 않는다.
3. 이력에 기록됐는데 게시본이 오래된 경우 dev의 Pages 실행과 게시 버전을 확인한다. 예약 실행이 게시 차이를 점검한다. 권한이 있는 운영자가 필요 시 dev에서 republish로 재게시한다. [운영 서비스 배포](.github/workflows/deploy-frontend-prod.yml)는 dev push에서 시작하므로 병합 전에 운영 영향과 복구 계획을 검토한다.
