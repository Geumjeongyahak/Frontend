# 의존성 규칙

## 방향

`App → Pages → Widgets → Features → Entities → Shared`

상위 계층은 모든 하위 계층을 참조할 수 있다. 하위에서 상위를 참조하거나 같은 계층의 서로 다른 Slice를 직접 참조하지 않는다. 같은 Slice의 Segment는 서로 참조할 수 있다. App과 Shared의 Segment 간 참조는 허용한다.

Entity 간 불가피한 참조는 제공 Entity의 `@x` 공개 API로 제한한다. 예를 들어 `entities/learning/lesson/@x/daily-schedule`은 해당 소비 Entity만 사용한다. 예외 사유와 제거 조건을 기록한다.

## 공개 API

- Slice의 `index.ts`에서 필요한 항목만 명시적으로 export한다. `export *`로 내부 전체를 공개하지 않는다.
- 외부에서는 Slice의 공개 경로를 사용하고 내부 파일로 직접 들어가지 않는다. Slice 내부에서는 상대 경로로 참조해 자기 `index.ts`를 거치는 순환을 피한다.
- App과 Shared는 Segment 또는 독립 단위별 공개 경로를 사용한다. 서버 전용 API는 필요하면 `index.server.ts`로 구분하고 `server-only` 등으로 경계를 검사한다.
- 같은 계층의 Slice 조합은 상위 계층에서 props와 콜백으로 연결한다. 데이터 갱신은 소유 모듈의 공개 Query Key를 사용하고 직접 참조할 수 없으면 상위 계층에서 연결한다.

## 현재 적용 범위

`tsconfig.json`에서 `@/*`는 저장소 루트를, `@fsd/*`는 `src/*`를 가리킨다. 루트 레이아웃은 `@fsd/_app/providers`에서 스타일 등록과 Query 제공자를 가져온다. 기존 경로에서 신규 코드로만 연결한다. `node scripts/migration/check-fsd.cjs`로 경계와 공개 경로를 검사한다.
