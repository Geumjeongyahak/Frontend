# 교원 출퇴근·학생 출석·수업일지

#392 기준 B04·B05·B06의 요청과 화면 상태 흐름이다. [상태 지도](../../migration/state-map.json), [이관 지도](../../migration/migration-map.json), [검증 목록](../../migration/verification-matrix.json)에 범위를 기록한다.

## 교원 홈과 퇴근

```mermaid
flowchart TD
  H["모바일 홈"] --> L["본인 수업 조회 후 오늘 첫 유효 수업 선택"]
  L --> D["분반과 날짜로 일정 조회"]
  D --> G{"출근 전인가?"}
  G -->|예| P["시작 30분 전부터 위치와 반경 확인"]
  P -->|통과| A["출근 저장 후 일정 재조회"]
  P -->|권한 거부 또는 범위 밖| R["요청 없이 초기화·안내"]
  G -->|아니요| C["퇴근 시 당일 일정 다시 조회"]
  C -->|이미 퇴근| S["추가 요청 없이 완료 표시"]
  C -->|일지 없음| M["작성 안내 후 취소 또는 작성 화면 이동"]
  C -->|일지 있음·미퇴근| O["퇴근 요청"]
  C -->|조회 실패| X["기존 일지가 캐시에 남으면 퇴근 요청 가능"]
```

[홈 훅](../../../src/_pages/public/home/model/mobile/useMobileHomeScreen.ts)은 세션과 팝업 콜백을 연결한다. [출퇴근 패널](../../../src/widgets/learning/teacher-attendance-panel/model/useTeacherAttendancePanel.ts)은 [위치 판정](../../../src/widgets/learning/teacher-attendance-panel/lib/attendanceLocation.ts), 출근 요청과 최신 일정 재조회 조건을 관리한다. [퇴근 Feature](../../../src/features/attendance/check-out-teacher/model/useCheckOut.ts)는 일정 ID로 퇴근을 요청하고 성공 시 패널이 일정을 재조회한다. [성공 표시](../../../src/features/attendance/check-out-teacher/model/attendanceSuccessFlag.ts)는 홈에서 한 번 소비한다.

[#366 결정](../../migration/tasks/P4-12.md)에 따라 최신 조회가 실패해도 이전 일정이 남으면 퇴근 요청이 나갈 수 있는 기존 결함을 유지한다. [P4-01](../../migration/tasks/P4-01.md)의 차단 기대는 예상 실패로 남아 있다. 실제 서버의 퇴근 완료를 입증한 결과는 아니다.

## 저장 단계와 복구

```mermaid
flowchart TD
  N["일지 내용·출석 입력"] --> J["일지 생성 또는 수정"]
  J --> A{"저장할 학생 출석이 있는가?"}
  A -->|예| B["학생 출석 저장"]
  A -->|아니요| K{"모바일 신규·미퇴근이며 응답에 숫자 ID가 있는가?"}
  B --> K
  K -->|예| T["퇴근 요청"]
  K -->|아니요| F["화면별 캐시 갱신"]
  T --> F
  J -->|실패| E["이후 요청과 완료 동작 중단"]
  B -->|실패| E
  T -->|실패| E
```

| 화면                                                                                                                                                                        | 요청과 성공 처리                                                                                                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [PC 작성](../../../src/_pages/staff/class-journal/ui/ClassJournalCreatePage.tsx) · [제출](../../../src/_pages/staff/class-journal/model/useJournalSubmission.ts)            | 일지 응답에 숫자 ID가 있을 때 출석을 저장한다. 퇴근 요청은 없다. 목록 무효화와 상세 캐시 설정 후 상세 또는 목록으로 이동한다.                                                                                                          |
| [PC 상세](../../../src/_pages/staff/class-journal/ui/ClassJournalDetailPage.tsx)                                                                                            | 조회 중인 ID로 일지 수정 후 출석을 저장한다. 상세·목록을 무효화한다. 삭제는 확인 후 요청하고 목록을 무효화한 뒤 이동한다.                                                                                                              |
| [모바일 작성](../../../src/_pages/mobile/class-journal/ui/MobileClassJournalWritePage.tsx) · [제출](../../../src/_pages/mobile/class-journal/model/useJournalSubmission.ts) | 기존 내용과 숫자 ID가 있으면 수정한다. 출석과 자동 퇴근은 직전 응답 ID를 사용한다. 기존 내용이 있거나 두 퇴근 표시 중 하나라도 참이면 자동 퇴근하지 않는다. 목록·상세·홈 일정 캐시를 무효화한 뒤 성공 표시를 예약하고 홈으로 이동한다. |

[일지 저장](../../../src/features/learning/write-class-journal/model/useSaveJournal.ts), [출석 변환](../../../src/features/attendance/record-student-attendance/model/buildAttendances.ts), [출석 저장](../../../src/features/attendance/record-student-attendance/model/useSaveAttendances.ts)은 [일일 일정 API](../../../src/entities/learning/daily-schedule/api/dailySchedule.api.ts)를 사용한다. 각 Page의 제출은 하나의 mutation 안에서 순서대로 요청한다. [목록 출력](../../../src/_pages/staff/class-journal/api/useJournalSheetLink.ts)은 별도 조회이며 교원에게 출력 버튼을 노출하지 않는다.

앞선 저장이 성공하고 후속 저장이 실패하면 입력은 유지되지만 재제출이 같은 일지를 다시 생성해 409로 중단될 수 있다. [P4-04](../../migration/tasks/P4-04.md)와 [P4-12](../../migration/tasks/P4-12.md)에 기록한 기존 결함을 유지한다.

## 검증 범위

[R16](../../migration/tasks/P4-39.md)은 미래 월요일 수업과 과거 출근 보정을 사용했다. 브라우저 시계는 수업 날짜로 고정하고 서버 시계는 실제 현재 시각을 사용한다. 일지·출석·퇴근 요청 순서와 저장 결과를 확인했으며 같은 날의 실시간 출퇴근까지 검증하지 않았다.

[R51·R53](../../migration/tasks/P4-38.md)은 교원 브라우저에서 실제 상세 뒤 문자·0 ID의 미표시와 변경 요청 0건, 목록 작성 링크와 출력 버튼 미표시를 확인했다. 관리자·매니저의 출력 조건과 링크 요청은 [PC 목록](../../../src/_pages/staff/class-journal/ui/ClassJournalListPage.tsx)의 Vitest에서 확인했다. 교원 브라우저 결과로 관리자 출력 동작을 입증하지 않는다.
