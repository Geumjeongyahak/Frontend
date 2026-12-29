# Architecture Inspector 수집 규칙

## 범위

Phase 2에서는 수집 규칙을 정한다. Phase 3에서 관리자 시간표 복사 모달과 교원·모바일 주간 시간표를 가상 데이터로 촬영하고 연결을 검증한다. 현재 화면 영역 매핑과 공개 캡처는 아직 검증되지 않았다. 설계 근거는 [계획서 5.4·8.5절과 부록 B](https://chatgpt.com/space/page_8ecb700acba4819180dd75c7dd2c4af3)다.

## 수집과 검증

1. 격리된 합성 데이터와 권한, URL, 화면 상태, 뷰포트, 브라우저와 시간대를 고정한다. 같은 Playwright 실행에서 화면 준비를 확인한 뒤 PNG와 DOM locator의 boundingBox를 함께 수집한다. locator가 유일하고 보이는지 확인한다.
2. 실행 ID, Git SHA, URL과 화면 상태, 뷰포트·배율, 스크롤 위치, 영역 좌표와 크기, PNG SHA-256을 기록한다. 뷰포트 좌표와 전체 페이지 캡처 좌표를 혼용하지 않는다. 스크롤·레이아웃 변경 시 다시 측정한다.
3. 영역마다 실제 렌더 경로와 선언 위치를 소스에서 확인한다. 추적 파일의 존재, 선언 범위, 해당 SHA의 GitHub 파일·라인 링크를 대조한다. 파일 이동은 [이관 지도](../migration/migration-map.json)의 실제 경로와 구분한다.
4. 클릭 영역을 Layer·Slice·Segment와 연결하고 업무 ID, [검증 시나리오](../migration/verification-matrix.json), [API](../migration/api-map.json), [상태](../migration/state-map.json), 의존 관계와 업무 흐름도에 연결한다. 기존 경로는 기존 코드로 표시하고 아직 없는 목표 구조를 현재 구조로 표시하지 않는다.
5. 영역 중첩, 여러 선언 후보, 화면·소스 SHA 불일치 또는 근거 부족은 미확인으로 표시한다. 과거 PNG의 모양이나 정적 import만으로 DOM의 소유 컴포넌트를 확정하지 않는다. 대표 영역은 실제 화면과 선언을 함께 대조한다.

## 파일럿 대상

| 화면                       | 확인할 경로                                                                                                                                                                                                          |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 관리자 수업 관리·복사 모달 | `app/admin/page.tsx` → `components/admin/AdminDashboardPage.tsx` → `components/admin/lesson-management/AdminLessonManagementSection.tsx` → `AdminLessonScheduleTables.tsx`, 복사 대상 선택은 `lessonScheduleCopy.ts` |
| 교원 주간 시간표           | `app/staff/class-management/weekly-schedule/page.tsx` → `components/staff/class-management/weekly-schedule/WeeklySchedulePageClient.tsx` → `weeklyScheduleState.ts`                                                  |
| 모바일 시간표              | `app/(public)/schedule/page.tsx` → `pwa/components/MobileWeeklySchedulePage.tsx`                                                                                                                                     |

이 경로는 조사 시작점이다. 영역별 매핑과 이관 후 실제 위치는 측정 커밋에서 다시 확인한다. [기존 시간표 측정](../migration/tasks/P0-06-schedule.md)은 화면 준비, PNG 해시와 Git SHA를 기록하지만 DOM 영역의 선언 위치까지 증명하지 않는다.

## 공개와 이력

공개 전 학생·교원 정보, 연락처, 결제 내역, 토큰·쿠키·환경 변수·실제 API 응답이 없는지 이미지와 매핑을 검토한다. 인증 상태 파일과 원시 응답은 게시하지 않는다. 검사 전용 메타데이터를 운영 빌드에 포함하지 않는다.

화면과 매핑은 같은 측정 SHA를 사용한다. PR 미리보기는 PR head와 검사 SHA를 구분해 표시하고 공식 이력에 합치지 않는다. 공식 이력은 실제 병합 SHA에 대응하는 검증 자료만 연결한다. 자료가 없거나 공개 검토가 끝나지 않으면 해당 상태를 표시한다.
