# 금정열린배움터 프론트엔드

[아키텍처](docs/architecture/overview.md) · [기여 안내](CONTRIBUTING.md) · [소스 코드 관리 대시보드](https://geumjeongyahak.github.io/Frontend/) · [검증 보고서](docs/migration/reports/README.md)

## 개발 시작

[.nvmrc](.nvmrc)의 Node.js를 사용합니다. `npm ci`로 설치하고 `npm run dev`로 실행합니다. 변경한 화면부터 검사한 뒤 [전체 검증](docs/architecture/testing-conventions.md)을 진행합니다.

```sh
npm test
npm run typecheck
npm run lint
npm run format:check
node scripts/migration/check-fsd.cjs
npm run build
```

URL은 [app](app)에서 찾습니다. 화면 구성은 [Pages](src/_pages), 세션과 화면을 연결하는 코드는 [App](src/_app/routes)에 있습니다. [FSD 배치 규칙](docs/architecture/fsd-conventions.md)과 [의존성 규칙](docs/architecture/dependency-rules.md)에 따라 공개 경로를 사용합니다.

## 업무별 흐름

| 변경하려는 업무           | 흐름과 검증 근거                                                    |
| ------------------------- | ------------------------------------------------------------------- |
| 시간표·교시·과목          | [주간 시간표와 복사](docs/architecture/flows/timetable.md)          |
| 출퇴근·학생 출석·수업일지 | [저장 순서와 재시도](docs/architecture/flows/attendance-journal.md) |
| 수업 교환·결강            | [신청·제안·심사](docs/architecture/flows/lesson-requests.md)        |
| 결제·품의·영수증          | [구매와 증빙](docs/architecture/flows/purchasing.md)                |
| 게시판·자료실·교학회의    | [채널과 게시물](docs/architecture/flows/content.md)                 |
| 계정·조직·기관 정보       | [계정과 조직 관리](docs/architecture/flows/accounts.md)             |
| 홈·관리자·모바일          | [세션과 화면 연결](docs/architecture/flows/integration.md)          |

## 품질 대시보드와 PR 검증

[공식 대시보드](https://geumjeongyahak.github.io/Frontend/)에서 브랜치와 측정 커밋을 확인합니다. 분석 정보에서 **마이그레이션 검증 보기**를 열면 빌드 시점의 검사와 작업 기록을 볼 수 있습니다. [Inspector](docs/architecture/inspector.md)는 승인된 합성 화면에서 해당 측정 커밋의 소스 위치로 연결합니다. 배포된 뷰어는 dev 기준이므로 통합 브랜치의 새 기능은 병합과 게시 후 반영됩니다.

[PR 검증 미리보기](https://github.com/Geumjeongyahak/Frontend/actions/workflows/verify-frontend.yml?query=event%3Apull_request)에서 해당 PR의 실행 요약과 `frontend-verification-*` 산출물을 확인합니다. 검사 커밋은 실제 병합 커밋과 다를 수 있습니다. [공식 이력 수집](https://github.com/Geumjeongyahak/Frontend/actions/workflows/quality-history.yml)은 dev와 `migration/**`에 병합된 커밋을 기록합니다. 측정 누락은 0으로 계산하지 않습니다. [측정 기준](tools/quality/README.md)과 [검증·복구 절차](CONTRIBUTING.md)를 참고하세요.

로컬 개발 서버에서는 현재 체크아웃의 검증 기록과 데모 이력을 함께 표시합니다. 뷰어는 아래 명령으로 실행한 후 [로컬 미리보기](http://127.0.0.1:4178/)에서 확인합니다.

```sh
npm ci --prefix tools/quality/viewer
npm run dev --prefix tools/quality/viewer
```

[최종 이관 보고서](docs/migration/reports/P11.md) · [통합 회귀와 성능](docs/migration/reports/P10.md) · [업무별 검증표](docs/migration/verification-matrix.json)
