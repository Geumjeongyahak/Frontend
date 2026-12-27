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

게시 파일을 복사한 후 이 패키지에서 `node scripts/prepare-history.mjs dist/data`를 실행합니다. 이 명령은 게시용 색인에 비교 요약 경로를 추가합니다. 원본 이력 브랜치에서는 실행하지 마세요. 처음에는 선택한 브랜치의 최신 보고서와 과거 요약만 읽고, 이전 시점의 상세 자료는 해당 시점을 열 때 불러옵니다.
