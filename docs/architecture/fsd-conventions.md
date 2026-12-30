# FSD 배치 규칙

## Slice와 Segment

- Slice는 화면 또는 업무 단위다. 관련 Slice는 그룹 폴더에 묶을 수 있다. 그룹 자체에는 공통 코드나 `index.ts`를 두지 않는다.
- 필요한 Segment만 만든다. UI와 스타일은 `ui`, 상태와 업무 규칙은 `model`, 요청과 DTO는 `api`, 보조 함수는 `lib`, 설정은 `config`에 둔다. 훅도 책임에 따라 배치한다.
- App과 Shared는 Slice 없이 Segment로 구성할 수 있다. 필요하면 `providers`처럼 역할을 나타내는 이름을 사용한다.
- 화면 전용 코드는 Page에서 시작한다. 독립적인 복합 영역은 Widget, 여러 화면에서 쓰는 행동은 Feature, 공통 업무 데이터와 규칙은 Entity로 분리한다. 실제 책임과 변경 이유를 확인한다.

## Next.js와 상태

- 루트 `app/`은 URL을 유지하고 라우트 매개변수만 필요하면 Pages의 공개 API를 직접 연결한다. FSD 내부에서 루트 `app/`을 가져오지 않는다.
- Layout, loading, error, not-found, Route Handler와 metadata의 기존 동작을 유지한다.
- Page와 Layout은 서버 컴포넌트에서 시작한다. 상태, 이벤트, 브라우저 API가 필요한 경계에만 `use client`를 둔다. 인증과 캐시 계약을 확인한 뒤 서버 조회 여부를 결정한다.
- 서버 데이터는 TanStack Query, 폼은 소유 Page 또는 Feature에서 관리한다. 기존 React Hook Form 사용과 상태 초기화 시점을 보존한다. 공유 상태는 소유 범위와 생성·초기화 시점을 먼저 정한다.
- Zustand 도입과 상태 이전은 실제 적용 시 별도로 검증한다. 기존 저장소와 URL 복원 동작을 유지한다.

공개 경로와 참조 방향은 [의존성 규칙](dependency-rules.md)을 따른다.

## 세션과 화면 연결

여러 계층의 의존성을 조합해야 할 때는 `src/_app/routes/<업무명>/index.tsx`에서 화면에 필요한 값이나 콜백을 전달한다. 단순 재노출 파일은 만들지 않는다. App 내부의 세션과 내비게이션은 상대 경로로 가져오고, 다른 계층은 공개 API로 참조한다.

- [주간 시간표](../../src/_app/routes/weekly-schedule/index.tsx)는 세션에서 읽은 상태만 Page의 `authStatus`로 전달한다.
- [분반 소개](../../src/_app/routes/classes/index.tsx)는 로그인 상태와 역할을 확인해 `isAdmin`을 전달한다. 화면 표시 조건과 서버의 접근 권한 검사는 별개다.
- [세션 구성](../../src/_app/session/index.ts)은 인증 초기화와 로그아웃 동작을 연결한다. Page가 App의 세션 훅을 역으로 가져오거나 동일한 화면에서 세션 조회를 중복으로 시작하지 않도록 한다.
