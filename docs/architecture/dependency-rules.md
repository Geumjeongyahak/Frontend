# 의존성 규칙

## 방향

`App → Pages → Widgets → Features → Entities → Shared`

상위 계층은 모든 하위 계층을 참조할 수 있다. 하위에서 상위를 참조하거나 같은 계층의 서로 다른 Slice를 직접 참조하지 않는다. 같은 Slice의 Segment는 서로 참조할 수 있다. App과 Shared의 Segment 간 참조는 허용한다.

Entity 간 불가피한 참조는 제공 Entity의 `@x` 공개 API로 제한한다. 예를 들어 [게시물 DTO](../../src/entities/content/post/api/post.dto.ts)는 `@fsd/entities/content/channel/@x/content/post`에서 ChannelType만 가져온다. 예외 사유와 제거 조건을 기록한다.

## 공개 API

- Slice의 `index.ts`에서 필요한 항목만 명시적으로 export한다. `export *`로 내부 전체를 공개하지 않는다.
- 외부에서는 Slice의 공개 경로를 사용하고 내부 파일로 직접 들어가지 않는다. Slice 내부에서는 상대 경로로 참조해 자기 `index.ts`를 거치는 순환을 피한다.
- App과 Shared는 Segment 또는 독립 단위별 공개 경로를 사용한다. 서버 전용 API는 필요하면 `index.server.ts`로 구분하고 `server-only` 등으로 경계를 검사한다.
- 같은 계층의 Slice 조합은 상위 계층에서 props와 콜백으로 연결한다. 데이터 갱신은 소유 모듈의 공개 Query Key를 사용하고 직접 참조할 수 없으면 상위 계층에서 연결한다.

## 현재 적용 범위

`tsconfig.json`에서 `@/*`는 저장소 루트를, `@fsd/*`는 `src/*`를 가리킨다. 루트 레이아웃은 `@fsd/_app/providers`에서 스타일 등록과 Query 제공자를 가져온다. Next 진입점은 [화면 연결 기준](fsd-conventions.md#세션과-화면-연결)에 따라 Pages 또는 App의 공개 경로를 참조한다. `node scripts/migration/check-fsd.cjs`로 경계와 공개 경로를 검사한다.

경로를 제거할 때는 실제 화면 진입점과 함께 테스트의 모의 모듈, 동적 import, 브라우저 검증 도구와 모의 서버도 검색한다. 예를 들어 `git grep -n -F "components/apply/TeacherApplyIntroPage" -- app src test mocks tools`로 이전 경로 참조를 찾는다. 상대 경로와 조합한 문자열은 파일명으로도 확인한다. 문서의 과거 경로와 실행 코드의 참조를 구별한다.
