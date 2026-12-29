---
required_docs:
  - docs/migration/phases/P3.md
  - docs/architecture/inspector.md
  - docs/architecture/testing-conventions.md
  - docs/architecture/dependency-rules.md
  - docs/migration/tasks/P0-06-schedule.md
  - docs/migration/model-routing.md
---

# P3-03 · 시간표 검사 영역 수집

## 계획

기존 격리 시간표 검사와 동일한 루프백 환경에서 관리자 복사 모달, 교원·모바일 주간 화면을 수집한다. 기존 코드의 선언 위치와 업무 연결을 확인하고 영역별 유일한 locator, 좌표, 뷰포트 PNG 해시와 측정 SHA를 기록한다. 운영 소스와 기본 브라우저 검사 설정은 변경하지 않는다.

공개 검토 전에는 pending으로 남긴다. 근거가 불분명하거나 좌표가 화면 밖이면 임의 매핑을 만들지 않는다. 실제 격리 실행과 공개 검토는 별도로 수행한다.

## 실행

기존 [시간표 측정](P0-06-schedule.md)과 같은 격리 스택을 준비한다. 측정할 커밋에서 standalone 빌드를 완료하고 저장소 루트에서 실행한다.

```sh
node --test tools/quality/verification/test-inspector-capture.cjs
npx playwright test --config tools/quality/verification/inspector.config.ts
```

수집기는 격리 스택을 검증한 뒤 합성 교원 계정을 생성한다. 관리자 복사 버튼을 열 수 있도록 테스트 분반에 2099년 3월 과목이 없을 때만 합성 과목 하나를 생성한다. 복사 요청은 실행하지 않는다. 화면의 외부 요청과 API 쓰기는 차단 또는 오류로 기록한다.

데스크톱은 1440×960, 모바일은 390×844, 배율 1의 Chromium을 사용한다. 관리자와 모바일은 서울 기준 2099년 3월 15일로 시각을 고정한다. 교원은 서버 날짜와의 수화 차이를 피하도록 초기 렌더 후 날짜 입력으로 동일한 주를 선택하고 검증과목을 확인한다. 뷰포트 PNG와 영역 좌표를 같은 화면에서 수집하고 스크롤과 좌표가 바뀌면 중단한다.

`.quality-results/inspector/manifest.json`과 `images/`에 결과를 저장한다. 기존 manifest가 있으면 덮어쓰지 않는다. PNG와 매핑은 공개 검토 전까지 로컬에 보관한다. 검토 후 승인한 자료만 해당 SHA의 뷰어 빌드에 연결한다.

## 소스와 한계

- 관리자 모달은 `AdminLessonScheduleTables.tsx`의 복사 모달 렌더 범위, 교원은 `WeeklySchedulePageClient.tsx`의 주간 이동 영역, 모바일은 `MobileWeeklySchedulePage.tsx`의 다음 주 버튼을 연결한다. 세 영역은 기존 경로로 표시한다.
- 업무 B02의 시나리오·API·상태 ID와 소스 범위는 정적 검사로 확인한다. 업무 흐름도 파일은 현재 확인되지 않아 `flowPath`를 null로 남긴다.
- 소스 파일이 측정 SHA에서 변경되었으면 수집을 중단한다. standalone 빌드가 같은 커밋인지와 화면·매핑의 개인정보 유무는 실행자와 공개 검토자가 확인해야 한다.
- JSX 속성 앵커가 유일한 요소의 시작·종료 줄을 측정 소스에서 계산한다. 줄 이동은 반영하며 앵커가 없거나 중복되면 수집을 중단한다.
- API 논리 ID는 해당 업무의 API 지도에서 함수가 속한 유일한 모듈로 해석한다. 이관된 함수는 실제 모듈 경로를 manifest에 남기며 누락·중복은 중단한다.

## 실행 결과

#319의 서비스 빌드 e385ed4, 격리 백엔드 dc1f480에서 Chromium으로 실행했다. 최초 교원 화면의 날짜가 달라 날짜 선택 후 다시 촬영했다. 실행 88973afe-7762-4927-824e-d81f1121c909에서 관리자 복사 창 1005~1077행, 교원 주 이동 367~407행, 모바일 다음 주 버튼 431~437행을 확인했다. #320의 읽기 도구로 미승인 자료 비표시와 메모리 내 승인 모의 검사를 구분했다. 세 PNG와 소스·API 참조가 일치했다. 날짜를 제외한 실사용자 정보 없이 합성 데이터만 사용하고, 캡처 원본과 manifest는 로컬에 보관했다. PR 측정이라 공식 이력에 포함하지 않는다.
