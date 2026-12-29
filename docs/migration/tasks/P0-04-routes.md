---
required_docs:
  - AGENTS.md
  - CONTRIBUTING.md
  - docs/migration/README.md
  - docs/migration/model-routing.md
  - docs/migration/phases/P0.md
  - docs/architecture/overview.md
  - docs/architecture/testing-conventions.md
  - docs/architecture/fsd-conventions.md
  - docs/architecture/dependency-rules.md
---

# P0-04 · 라우트 조사

계획서 [버전 286](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3)의 5.2, 6.1, 6.2, 6.6 및 부록 A를 참조했다. 서비스 기준은 `f91ea9b9aba255fe2451c38a3dacd2e613d5daca`, 라우트 조사 체크아웃은 `843a38c94fd75d18c7b253b1e6422f51c5b82573`이다.

## 범위와 근거

[검증 매트릭스](../verification-matrix.json)는 `app/**/page.tsx` 64개와 업무 A01~F02 35개를 연결한다. 경로 그룹, 동적 매개변수, 검색 조건, 정적 리다이렉트 4개와 자료실 페이지 번호 조건부 이동을 기록했다. 관리자 메뉴 11개는 단일 `/admin` 경로의 메뉴 키로 구분했다. F01은 사이드바를 사용하는 레이아웃과 화면, F02는 공통 헤더와 이동을 연결한다.

업무의 `sourceRefs`는 화면·API 조사 위치다. 함수와 HTTP 경로, 호출 조건과 순서는 P0-04-api에서 별도로 관리한다. `usageToConfirm`은 봉사시간, 출석 정정, 학생 출석 시트, 프로필 이미지, 거래처 수정·삭제·이력, 게시글 임시 저장, 푸시 해지의 실제 진입 여부를 남긴 목록이다. 기존 API를 삭제하거나 화면을 추가하지 않았다.

시나리오의 역할·초기 상태·입력·기대 결과와 필수 검사 수준은 검증 계획이다. 실행 결과는 모두 `NOT RUN`이며 권한별 접근, 저장 결과, 캐시 갱신, 실패 후 재시도 및 실제 화면은 확인하지 않았다. 격리된 합성 계정과 데이터가 준비되면 해당 수준에서 실행하고 커밋과 증거를 연결한다. `PASS`·`FAIL`에는 커밋과 증거, `N/A`에는 적용 제외 근거를 기록한다.

## 검사

- `node scripts/migration/check-routes.cjs`로 누락·잘못된 경로, 중복 ID, 업무·시나리오 연결, 소스 경로, 리다이렉트와 관리자 메뉴를 검사한다.
- `node --test scripts/migration/test-check-routes.cjs`로 정상 매핑과 누락·중복·잘못된 링크·실행 증거 검사를 확인한다.
- 서비스 코드와 배포 설정은 변경하지 않는다. 실행 검증과 API·상태 전이의 실제 결과 확인은 후속 P0-05 및 격리 환경 검증에 남긴다. 이 기록은 P0-04 전체 완료 판정이 아니다.

모델 정책 v1에 따라 baseline에 Luna High 조사를 요청했다. 총괄은 라우트 연결과 복사 경계를 확인하고 API 목록의 중복을 제거했다. 실제 실행 모델·추론 수준·사용량은 확인 불가이며 상향 전환은 없었다.
