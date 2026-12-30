# 시간표 업무 흐름

기준 [1a73a11](https://github.com/Geumjeongyahak/Frontend/commit/1a73a11ba8edb05d53a9ffbbd0882220bfe77a0d)에서 확인한 B01 과목과 B02 시간표의 흐름이다. 경로는 이 커밋의 구현을 가리킨다. [이관 지도](../../migration/migration-map.json)에서 실제 경로를 확인한다.

## 조회와 표시

```mermaid
flowchart TD
  A["관리자 수업 관리"] --> B["분반·과목·배정 가능 교원 조회"]
  T["교원 주간 시간표"] --> W["인증 후 분반·과목·주간 수업 조회"]
  M["모바일 시간표"] --> W
  W --> D["날짜와 분반별 과목 선택"]
  B --> C["선택한 달의 칸별 과목 선택"]
  D --> E["수업 상태와 담당 교원 표시"]
  C --> F["관리자 편집 또는 복사"]
  E --> G["셀 상세 열기·닫기"]
  W --> H["조회 실패 시 안내"]
```

교원·모바일은 인증 상태에서 조회를 활성화한다. 주를 이동하면 날짜 범위와 수업 Query Key가 바뀐다. `getSubjectsForCell`은 분반·요일·기간 겹침을 필터링하고 교시 오름차순, 시작일 내림차순으로 정렬한다. `getPeriodSubject`는 해당 교시의 첫 항목을 선택한다. 주간 화면은 수업의 교환·결강·출퇴근 정보를 겹쳐 표시한다. 출결 표시는 담당 교원과 시작 시각 조건을 확인한다. [선택 함수][select]와 [주간 상태][weekly-state]를 참고한다.

| 화면   | 조회와 상태                                                                                                                    | 차이                                                                                                                                                                                     |
| ------ | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 관리자 | `classroomQueryKeys.admin.classrooms()`, `subjectQueryKeys.admin.subjects()`, `userQueryKeys.admin.activeAssignableTeachers()` | [관리자 편집][admin]은 월 기준으로 칸을 만들고 과목·교시·교원 편집과 복사를 제공한다. B01의 [과목 목록·등록][subject-create] 및 [상세 편집][subject-detail]도 같은 과목 캐시를 사용한다. |
| 교원   | `classroomQueryKeys.list()`, `subjectQueryKeys.admin.subjects()`, `lessonQueryKeys.weekly(from, to)`                           | [교원 화면][teacher]은 주 이동과 셀 상세를 제공한다. 닫을 때 선택 셀을 초기화한다.                                                                                                       |
| 모바일 | 교원과 같은 세 Query Key                                                                                                       | [모바일 화면][mobile]은 모바일 탐색·배치와 상세를 제공한다. 주 이동과 셀 선택은 화면 상태로 관리한다.                                                                                    |

## 관리자 저장과 복사

```mermaid
flowchart TD
  A["B01 과목 또는 B02 셀 편집"] --> B["입력 검증과 변경 항목 선택"]
  B --> C["과목 생성 또는 이름·일정·교원 변경"]
  C --> D{"저장 결과"}
  D -->|성공| E["과목 캐시 무효화·재조회"]
  E --> F["편집 종료"]
  D -->|부분 실패| G["과목 재조회·생성 ID 반영·오류 표시"]
  G --> B
  H["복사 모달에서 대상 기간·ID 고정"] --> I["기간·200개 한도 검증"]
  I --> J["과목 일괄 복사 요청"]
  J -->|성공| K["과목 재조회·대상 월 이동·모달 닫기"]
  J -->|실패| L["오류·충돌 내역 표시·입력 유지"]
  L --> I
```

B01 [상세 편집][subject-detail]은 이름과 일정 변경을 각각 저장하고 성공 시 `admin.subjects()`를 무효화한다. B02 [셀 저장][admin]은 교시별 변경만 순서대로 보낸다. 일부 요청이 실패하면 앞서 생성한 ID를 폼에 반영하고 과목을 재조회해 재시도 때 중복 생성을 피한다. 초기화는 해당 과목들을 개별 삭제하고 성공·실패 모두 재조회한다.

[복사 대상 선택][copy]은 표시한 칸의 교시별 첫 과목 ID를 고른다. 복사 모달을 열 때 원본 ID를 고정한다. 기간 누락·역전이나 200개 초과는 요청 전에 거부한다. 복사 성공은 과목 캐시를 무효화하고 대상 월로 이동한다. 실패는 모달에 오류를 남기고 409 응답의 실패 항목을 표시한다. 서버 일괄 복사의 충돌 시 저장 결과는 아래 격리 검증 근거를 참고한다.

| 요청                | 엔드포인트                                                          |
| ------------------- | ------------------------------------------------------------------- |
| 분반·교원 목록      | `GET /api/v1/classrooms`, `GET /api/v1/users`                       |
| 과목 조회·등록      | `GET`·`POST /api/v1/subjects`                                       |
| 이름·일정·교원 변경 | `PATCH /api/v1/subjects/{subjectId}`, `…/schedule`, `…/teacher`     |
| 과목 삭제·복사      | `DELETE /api/v1/subjects/{subjectId}`, `POST /api/v1/subjects/copy` |
| 주간 수업 조회      | `GET /api/v1/lessons`에 `from`·`to` 전달                            |

요청 구현은 [과목 API][subject-api]와 [수업 API][lesson-api], 과목 키 정의는 [Query Key][keys]에 있다. 분반과 수업 키는 [분반 키][classroom-keys]와 [수업 키][lesson-keys]에 있다. 조회 오류와 변경 오류는 화면별로 처리한다. 주간 화면은 기본 조회와 수업 조회 실패 안내를 표시한다. 관리자 셀 저장 실패는 재조회 후 폼 오류를 표시하며, 복사 실패는 대상 기간을 유지한다.

## 검증 근거

| 근거                                                        | 확인 범위                                                           |
| ----------------------------------------------------------- | ------------------------------------------------------------------- |
| [셀 저장 테스트][cell-test], [복사 대상 테스트][copy-test]  | 변경 항목 선택, 기존 필드 유지와 복사 대상 선택을 검사하는 코드     |
| [관리자 화면 테스트][admin-test]                            | 복사 충돌·일반 실패 후 재시도, 200·201개 경계와 캐시 갱신 검사 코드 |
| [주간 상태 테스트][weekly-test]                             | 날짜 범위, 교환·결강·출퇴근 표시 우선순위 검사 코드                 |
| [격리 복사 결과](../../migration/tasks/P0-05-copy-api.md)   | 충돌 시 부분 저장 방지와 재조회에 대한 과거 실행 결과               |
| [복사 한도 결과](../../migration/tasks/P0-05-copy-limit.md) | 합성 응답으로 200·201개 화면 경계를 확인한 과거 실행 결과           |

위 테스트 파일의 존재는 이 문서 작성 시 전체 테스트를 실행했다는 뜻이 아니다. 실제 데이터와 공개 화면의 영역 연결은 [Inspector 규칙](../inspector.md)에 따라 후속 검증한다.

[select]: https://github.com/Geumjeongyahak/Frontend/blob/1a73a11ba8edb05d53a9ffbbd0882220bfe77a0d/src/entities/learning/subject/model/selectSubjects.ts#L3
[weekly-state]: https://github.com/Geumjeongyahak/Frontend/blob/1a73a11ba8edb05d53a9ffbbd0882220bfe77a0d/src/widgets/learning/weekly-schedule/model/weeklyScheduleState.ts#L136
[admin]: https://github.com/Geumjeongyahak/Frontend/blob/1a73a11ba8edb05d53a9ffbbd0882220bfe77a0d/src/widgets/admin/timetable-management/ui/AdminLessonScheduleTables.tsx#L310
[teacher]: https://github.com/Geumjeongyahak/Frontend/blob/1a73a11ba8edb05d53a9ffbbd0882220bfe77a0d/src/_pages/staff/weekly-schedule/ui/WeeklySchedulePage.tsx#L246
[mobile]: https://github.com/Geumjeongyahak/Frontend/blob/1a73a11ba8edb05d53a9ffbbd0882220bfe77a0d/src/_pages/mobile/weekly-schedule/ui/MobileWeeklySchedulePage.tsx#L260
[subject-create]: https://github.com/Geumjeongyahak/Frontend/blob/1a73a11ba8edb05d53a9ffbbd0882220bfe77a0d/components/admin/subjects/create/AdminSubjectCreateForm.tsx#L138
[subject-detail]: https://github.com/Geumjeongyahak/Frontend/blob/1a73a11ba8edb05d53a9ffbbd0882220bfe77a0d/components/admin/subjects/detail/useAdminSubjectDetail.ts#L38
[copy]: https://github.com/Geumjeongyahak/Frontend/blob/1a73a11ba8edb05d53a9ffbbd0882220bfe77a0d/src/widgets/admin/timetable-management/lib/selectCopySubjects.ts#L9
[subject-api]: https://github.com/Geumjeongyahak/Frontend/blob/1a73a11ba8edb05d53a9ffbbd0882220bfe77a0d/src/entities/learning/subject/api/subject.api.ts#L17
[lesson-api]: https://github.com/Geumjeongyahak/Frontend/blob/1a73a11ba8edb05d53a9ffbbd0882220bfe77a0d/src/entities/learning/lesson/api/lesson.api.ts#L4
[keys]: https://github.com/Geumjeongyahak/Frontend/blob/1a73a11ba8edb05d53a9ffbbd0882220bfe77a0d/src/entities/learning/subject/api/query-keys.ts#L1
[cell-test]: https://github.com/Geumjeongyahak/Frontend/blob/1a73a11ba8edb05d53a9ffbbd0882220bfe77a0d/components/admin/lesson-management/lessonScheduleCellSave.test.ts
[copy-test]: https://github.com/Geumjeongyahak/Frontend/blob/1a73a11ba8edb05d53a9ffbbd0882220bfe77a0d/components/admin/lesson-management/lessonScheduleCopy.test.ts
[admin-test]: https://github.com/Geumjeongyahak/Frontend/blob/1a73a11ba8edb05d53a9ffbbd0882220bfe77a0d/components/admin/lesson-management/AdminLessonScheduleTables.test.tsx
[weekly-test]: https://github.com/Geumjeongyahak/Frontend/blob/1a73a11ba8edb05d53a9ffbbd0882220bfe77a0d/components/staff/class-management/weekly-schedule/weeklyScheduleState.test.ts
[classroom-keys]: https://github.com/Geumjeongyahak/Frontend/blob/1a73a11ba8edb05d53a9ffbbd0882220bfe77a0d/src/entities/organization/classroom/api/classroom.queryKeys.ts#L1
[lesson-keys]: https://github.com/Geumjeongyahak/Frontend/blob/1a73a11ba8edb05d53a9ffbbd0882220bfe77a0d/src/entities/learning/lesson/api/lesson.queryKeys.ts#L1
