# 프로젝트 개발 지침

## 작업 시작

- 기존 업무는 관련 화면과 호출부, 공개 API, 영향받는 시나리오를 먼저 확인한다. 신규 업무는 Pages-first로 시작한다.
- 설계 기준은 [아키텍처 개요](docs/architecture/overview.md), [FSD 규칙](docs/architecture/fsd-conventions.md), [의존성 규칙](docs/architecture/dependency-rules.md), [테스트 규칙](docs/architecture/testing-conventions.md)을 따른다.
- FSD 이관 작업은 [이관 안내](docs/migration/README.md)와 안내가 지정하는 단계·작업별 지침을 확인한다. 브랜치, 재개, 공존 및 모델 라우팅은 이관 문서에서 관리한다.
- PR과 리뷰 절차는 [CONTRIBUTING.md](CONTRIBUTING.md)를 따른다.

## 실행과 검증

- `npm ci`로 잠금 파일의 의존성을 설치한다. Node 버전은 `.nvmrc`를 따른다.
- 개발은 `npm run dev`, 빌드는 `npm run build`, 빌드 실행은 `npm run start`를 사용한다.
- 검증은 `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`를 사용한다. 반복 테스트는 `npm run test:watch`로 실행한다.
- 변경 관련 테스트를 먼저 실행하고 결과와 미실행 사유를 PR에 기록한다. 기존 위반도 구분해 기록한다.

## 경로와 기술

- 실제 URL은 `app/(public)`, `app/admin`, `app/staff`에서 관리한다. 루트 `app/`과 계획된 FSD App 계층은 구분한다.
- 기존 `@/`는 루트, `@fsd/`는 `src/`로 연결한다. FSD 목표 경로는 `src/_app`, `src/_pages`, `src/widgets`, `src/features`, `src/entities`, `src/shared`다. 현재 코드는 기존 경로에도 있으므로 실제 파일과 설정을 확인하고 이관한다.
- 상위 계층에서 하위 계층의 공개 API를 사용한다. 서로 다른 같은 계층 Slice의 직접 참조와 외부의 내부 파일 참조를 피한다. Entity의 제한된 `@x` 예외는 의존성 문서를 따른다.
- Next.js 16 관련 변경 전 설치된 `node_modules/next/dist/docs/`의 해당 문서를 확인한다. 서버·클라이언트 경계와 기존 URL, 권한, 캐시 및 화면 동작을 유지한다.
- styled-components 설정은 현재 `src/_app/providers/StyledComponentsRegistry.tsx`, 디자인 토큰은 `src/shared/config/designTokens.ts`를 확인한다. 파일 이동 시 참조 문서도 갱신한다.
- Vitest·MSW 초기화는 `test/setup.ts`와 `mocks/`를 확인한다. 관련 테스트의 setup 사용 여부와 기존 초기화 방식을 유지한다.
