# React 품질 대시보드

이 패키지는 서비스와 별도로 빌드합니다. 파일에 저장된 측정 결과를 렌더링하며 직접 분석하거나 이력을 갱신하지 않습니다.

## 로컬 검증

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npx playwright test
npm run dev
```

개발 서버는 http://127.0.0.1:4178 에서 열립니다. 이미 설치된 Chrome을 사용할 때는 환경 변수 `PLAYWRIGHT_CHROME=1`을 설정할 수 있습니다. 브라우저 테스트는 로컬 주소 이외의 요청을 차단합니다.

`dashboard/public/data/`는 검증 전용입니다. 기록된 검증 결과와 UI 확인용 합성 이력 120개가 들어 있습니다. 개발 서버에서 `?demo=1`로 합성 이력을 확인할 수 있습니다. 회귀 검사 항목은 [HTML과 React 비교표](docs/html-react-parity.md)에 정리했습니다.

## 게시

`npm run build`는 `dist/`를 비우고 HTML과 자산만 출력합니다. 게시 파이프라인은 빌드 후 검증된 공식 이력만 `dist/data/`에 추가해야 합니다. 개발용 `public`을 복사하지 마세요. `npm run preview`로 게시 파일을 확인할 수 있습니다.

- `data/index.json`은 `schemaVersion: 1`, `mode: "analysis"`와 브랜치별 보고서 목록을 가집니다. 형식은 `dashboard/src/model.ts`의 `Manifest`입니다.
- 각 항목의 `file`은 `data/` 아래의 상대 JSON 경로입니다. 브랜치별 커밋과 보고서 ID는 중복될 수 없습니다. 보고서의 `analysis.branch`와 `analysis.commit`은 해당 브랜치 이름과 40자리 커밋 SHA에 일치해야 합니다.
- 게시 전 원문과 민감한 내용을 제거하세요. 공개 보고서의 `files` 항목은 `{path, lines}`입니다. 마지막 개행은 빈 줄로 추가하지 않습니다. 원문을 열면 보고서에 등록된 TS/TSX 파일만 공개 Frontend 저장소의 해당 커밋에서 불러옵니다. 줄 수가 다르거나 요청이 실패하면 다시 시도할 수 있습니다.
- 브라우저의 형식 검사는 이미 게시된 정보의 유출을 막지 못합니다. 배포 전에 원본 데이터와 게시 산출물의 차이를 검사해야 합니다.
- 도구 실패는 `not_measured`, 적용 대상 없음은 `not_applicable`로 나타냅니다. 두 경우 모두 값은 `null`이고 사유를 표시합니다. 측정된 0과 구분합니다.

## 이력 데이터와 검사

- 로컬 뷰어에서 npm run typecheck:tests로 브라우저 검사의 타입도 검사한다. 루트와 뷰어 잠금 의존성을 설치하면 npm run audit:viewer로 Hooks·복잡도·정적 import 순환·Prettier·10줄 단위 반복 구간을 확인할 수 있다. 반복 구간은 중복률과 다르며 서로 겹칠 수 있다. 이 자체 진단은 보고용이다.
- 정식 측정은 기존 품질 CI의 analyzer/audit.cjs에서 31개 키의 입력, 산식과 근거를 검증한다. 커버리지 공급자와 단위별 ID는 같은 위치에 여러 개가 있을 수 있다. 위치를 알 수 없는 단위도 분모와 미실행 수에 포함한다.
- 정책 원천은 dashboard/src/metrics.json 및 analyzer/metric-policy.cjs다. 목표·경고 구간은 당시 스냅샷에서 읽는다. 현재 목표 전환은 표시만 바꾼다. 측정 알고리즘을 수정할 때는 지표 수식과 관련 설정 식별값도 검토한다. 과거 #236~238의 동일 정책은 scripts/original-policy.json에 고정했다. 새 정책을 여기 덮어쓰지 않는다.
- 공식 기준선은 최초 dev 보고서다. 비교 기본값은 직전 PR이며 개인 기준선은 브라우저에만 저장한다. 로그인·교실 이미지 기준과 개인 비교점은 별개다. 분석 정보에서 기능 테스트와 화면 캡처·비교 여부, FE·BE 커밋과 이미지 지문을 확인한다. 수집 이전 이력은 미확인으로 남긴다.
- 정식 보고서에는 원문을 복사하지 않는다. 원문은 해당 SHA와 등록 경로에서 가져온다. 신규 파일은 개행을 LF로 통일한 뒤 SHA-256까지 확인한다. 이전 자료에는 줄 수 검사를 적용한다.

## 갱신과 복구

기본 브랜치의 Publish quality history 작업이 대상 병합 직후, 병합 PR의 수정 이벤트 수신 시, 매일 19시 UTC(한국 시간 다음 날 04시 예정)에 정보를 대조한다. PR 번호와 병합 커밋은 고정한다. 편집 이벤트가 누락될 수 있으므로 정기 대조와 workflow_dispatch를 유지한다. 사용자 브라우저는 게시 색인만 조회한다. 라벨·마일스톤·기존 제목과 issue-번호로 기준선을 검색할 수 있다.

- history-sync.cjs는 최근 병합과 저장 이력의 차이를 찾고 마지막 성공값을 보존한다. 정기·수동 실행은 해당 dev 병합과 실행 ID가 일치하는 검증 산출물만 복원한다. 만료·실패 시 누락 표시를 확인하고 원래 실행의 SHA와 격리 환경을 검토한다. 임의의 최신 결과나 데모 자료로 빈 구간을 채우지 않는다.
- 같은 이름으로 다시 만든 브랜치는 회차별로 구분한다. scope-continuity.cjs는 인접 커밋에서 유일하게 대응하는 이동만 연결한다. 복사·분할·통합·수정 등 불명확한 사례는 후보만 기록한다. 분석 경로와 원문 좌표는 바꾸지 않는다.
- 제목만 갱신할 때는 측정이나 운영 배포를 실행하지 않는다. 무변경 시 Git 기록을 생략한다. 게시만 실패했으면 dev에서 workflow_dispatch의 republish 옵션으로 재게시한다. 재시도 전 원본 이력과 data/history-revision.txt를 비교한다.
- 장애가 생기면 마지막 정상 뷰어와 **호환되는 게시 사본**을 함께 재배포한다. 원본 quality-history 브랜치를 강제 재작성하거나 최초 기준선·PNG를 교체하지 않는다.

## 게시 산출물

저장소 루트에서 뷰어 빌드 후 임시 dist/data로 공식 index.json과 branches만 복사한다. 해당 사본에만 다음 순서로 적용한다.

1. node tools/quality/scripts/scope-continuity.cjs tools/quality/viewer/dist/data
2. node tools/quality/viewer/scripts/prepare-history.mjs tools/quality/viewer/dist/data --compact

packed=1에서는 색인의 file과 summaryFile에 .gz를 붙여 읽는다. coverageBlocks의 공급자별 지문으로 units-공급자-지문.json.gz를 찾는다. 동일한 커버리지 본문은 한 번만 저장한다. 기본 화면은 최신 본문과 비교점, 최근 구간 요약을 사용하고 추가 근거는 선택할 때 받는다. 압축 해제에는 브라우저의 DecompressionStream이 필요하다. 기존 비압축 JSON도 계속 지원한다. 최신 본문이 실패하면 최근 두 이전 시점까지 시도하고 전환 사실을 알린다.

게시 전에 정적 자산을 포함한 전체 디렉터리 크기를 확인한다. 700MB부터 보관소 분리와 장기 자료 접근성을 검토한다. Pages의 1GB 한도를 넘기는 배포를 시도하거나 이전 이력을 자동 삭제하지 않는다.
