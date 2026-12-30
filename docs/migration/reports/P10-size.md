# Phase 10 구현 파일 검토

통합본 [828d02ba](https://github.com/Geumjeongyahak/Frontend/commit/828d02ba)의 `app`과 `src`에서 테스트를 제외한 구현 파일 606개를 검토했다. 스타일을 포함하고 마지막 빈 줄을 제외했다. 500줄 초과 49개 중 800줄 초과는 11개였고 1,000줄 이상은 없었다.

800줄을 넘는 파일은 이미 분리한 책임과 추가 분리 대상을 구분했다. 댓글, 관리자 셸과 채널, 모바일 제안과 시간표는 각각 P10-35~37에서 후속 확인한다. 나머지 파일은 아래 표의 업무나 화면 단위로 함께 변경되는 부분을 유지한다. 스타일 파일은 담당 화면의 레이아웃과 입력 규칙을 기준으로 검토했다. 최종 통합 수치는 Phase 10 보고서에서 다시 집계한다.

| 파일 | 줄 수 | 책임과 검토 결과 |
| --- | ---: | --- |
| [MobileExchangeProposalsPage.tsx](../../../src/_pages/mobile/exchange-proposals/ui/MobileExchangeProposalsPage.tsx) | 979 | 제안 조회와 작성·수정·삭제·수락이 같은 선택 상태를 사용한다. 672행 이후 표시 스타일을 분리하고 변경 성공 시 캐시 갱신과 입력 초기화 순서를 유지한다. |
| [MobileWeeklySchedulePage.tsx](../../../src/_pages/mobile/weekly-schedule/ui/MobileWeeklySchedulePage.tsx) | 977 | 주차 이동과 선택 셀은 같은 화면에서 관리한다. 모바일 교시 표현은 PC와 다르므로 그대로 두고 495행 이후 스타일을 분리한다. |
| [AdminLessonScheduleTables.tsx](../../../src/widgets/admin/timetable-management/ui/AdminLessonScheduleTables.tsx) | 941 | 표 표시·스타일·표시 상수를 분리했다. 일부 교시만 생성됐을 때 재시도에 필요한 생성 ID가 저장·복사 과정에서 공유되므로 변경 순서와 복구 상태는 함께 유지한다. |
| [ClassJournalCreatePage.tsx](../../../src/_pages/staff/class-journal/ui/ClassJournalCreatePage.tsx) | 912 | 제출 훅을 useJournalSubmission으로 분리했다. 학생 출석·기존 일지·수업 정보를 하나의 폼으로 초기화한다. 부분 저장 동작을 유지하기 위해 초기화와 제출 조건을 같은 화면에서 관리한다. |
| [MobileClassRequestsPage.tsx](../../../src/_pages/mobile/class-requests/ui/MobileClassRequestsPage.tsx) | 891 | 작성 UI는 ClassRequestComposer, 요청 처리는 Feature로 분리했다. 목록 필터·페이지와 선택 상태는 작성 후 복귀 위치를 함께 결정하므로 유지한다. |
| [AdminClassroomsSection.tsx](../../../src/widgets/admin/classroom-management/ui/AdminClassroomsSection.tsx) | 872 | 입력 필드와 스타일을 분리했다. 분반 선택이 학생의 등록·수정·소속 해제 대상과 모달을 결정하므로 선택 상태를 같은 Widget이 소유한다. |
| [AdminDashboardPage.tsx](../../../src/_pages/admin/dashboard/AdminDashboardPage.tsx) | 854 | 메뉴별 권한과 조회 활성화 조건은 Page가 계산한다. 578행 이후 셸·사이드바 스타일을 분리하고 초기 메뉴와 조회 시점은 보존한다. |
| [AdminChannelsSection.tsx](../../../src/widgets/admin/channel-management/ui/AdminChannelsSection.tsx) | 854 | 선택·편집·저장 상태는 목록에 유지한다. ChannelFields와 별도 표시 스타일은 같은 Widget 내부에서 분리한다. |
| [AdminPostsSection.tsx](../../../src/widgets/admin/post-management/ui/AdminPostsSection.tsx) | 827 | 작성 대화상자와 스타일을 분리했다. 게시판·자료실 분류와 목록 필터가 선택 가능한 글과 상세를 결정하므로 같은 Section에서 조합한다. |
| [useFinanceRequestDetailState.ts](../../../src/_pages/staff/purchase-request/model/useFinanceRequestDetailState.ts) | 809 | useProposal·usePurchaseReport와 영수증 처리를 분리했다. 선금 편집과 보고가 같은 품목·첨부 초안을 사용하므로 저장 실패 뒤에도 기존 값을 유지하도록 상태 수명을 공유한다. |
| [PostComments.tsx](../../../src/widgets/content/post-comments/ui/PostComments.tsx) | 805 | 댓글·답글이 공유하는 편집 초안과 요청 순서를 유지한다. 452행 이후 스타일과 독립 표시 규칙은 Widget 내부로 분리한다. |
| [SchoolHistoryPage.styles.ts](../../../src/_pages/public/school-history/ui/SchoolHistoryPage.styles.ts) | 773 | 연혁 타임라인과 편집 화면 전용 스타일 |
| [AdminTeacherApplicationsSection.tsx](../../../src/widgets/admin/teacher-application-management/ui/AdminTeacherApplicationsSection.tsx) | 752 | 교사 지원 목록·상세와 심사 결과 |
| [StaffCalendarPage.tsx](../../../src/_pages/staff/calendar/ui/StaffCalendarPage.tsx) | 742 | 월별 일정과 행사 편집. 날짜 변환과 편집 카드 분리 |
| [PrepaidProposalSections.tsx](../../../src/_pages/staff/purchase-request/ui/PrepaidProposalSections.tsx) | 741 | 선결제 제안 품목과 보고 영역 |
| [paymentRequests.styles.ts](../../../src/_pages/mobile/payment-requests/ui/paymentRequests.styles.ts) | 724 | 모바일 결제 목록과 보고 전용 스타일 |
| [FinanceRequestDetailPage.tsx](../../../src/_pages/staff/purchase-request/ui/FinanceRequestDetailPage.tsx) | 722 | 결제 상세와 권한별 편집·보고 구성 |
| [FinanceRequestCreatePageStyles.ts](../../../src/_pages/staff/purchase-request/ui/FinanceRequestCreatePageStyles.ts) | 711 | 결제 작성 폼 전용 스타일 |
| [AdminUsersSection.tsx](../../../src/widgets/admin/user-management/ui/AdminUsersSection.tsx) | 697 | 사용자 목록과 선택 계정 권한·삭제 |
| [ListPanel.tsx](../../../src/shared/ui/ListPanel.tsx) | 691 | 목록의 검색·표·쪽 이동을 제공하는 공용 UI |
| [DesktopMyPage.tsx](../../../src/_pages/account/my-page/ui/DesktopMyPage.tsx) | 689 | PC 프로필 편집·로그아웃·연결. 프로필 모델 공유 |
| [ExchangeProposalList.tsx](../../../src/_pages/staff/exchange-request/ui/ExchangeProposalList.tsx) | 679 | 제안 선택과 상세 표시 |
| [AdminPurchasesSection.tsx](../../../src/widgets/admin/purchase-management/ui/AdminPurchasesSection.tsx) | 660 | 구매 목록·품목과 확정 처리 |
| [AdminDepartmentsSection.tsx](../../../src/widgets/admin/department-management/ui/AdminDepartmentsSection.tsx) | 645 | 부서 목록·상세와 권한 관리 |
| [FinanceRequestDetailPageTableStyles.ts](../../../src/_pages/staff/purchase-request/ui/FinanceRequestDetailPageTableStyles.ts) | 639 | 품목 및 영수증 표 전용 스타일 |
| [SchoolDepartmentsPage.styles.ts](../../../src/_pages/public/school-departments/ui/SchoolDepartmentsPage.styles.ts) | 638 | 조직도와 부서 편집 전용 스타일 |
| [ArchiveDocumentFormPage.tsx](../../../src/_pages/archive/documents/ui/ArchiveDocumentFormPage.tsx) | 637 | 자료실 양식 작성과 인수인계 템플릿 초기화 |
| [calendar.styles.ts](../../../src/_pages/staff/calendar/ui/calendar.styles.ts) | 634 | 월별 달력과 일정 대화상자 전용 스타일 |
| [ClassJournalListPage.tsx](../../../src/_pages/staff/class-journal/ui/ClassJournalListPage.tsx) | 619 | 수업일지 검색과 페이지 이동 |
| [ClassJournalDetailPage.tsx](../../../src/_pages/staff/class-journal/ui/ClassJournalDetailPage.tsx) | 614 | 일지 상세와 편집 |
| [SchoolClassesPage.styles.ts](../../../src/_pages/public/school-classes/ui/SchoolClassesPage.styles.ts) | 612 | 분반 소개와 편집 전용 스타일 |
| [useFinanceRequestCreateState.ts](../../../src/_pages/staff/purchase-request/model/useFinanceRequestCreateState.ts) | 612 | 품의 작성 값·검증과 제출 상태 |
| [weeklySchedule.styles.ts](../../../src/_pages/staff/weekly-schedule/ui/weeklySchedule.styles.ts) | 597 | 주간 시간표와 교시 상세 전용 스타일 |
| [ExchangeRequestCreatePage.tsx](../../../src/_pages/staff/exchange-request/ui/ExchangeRequestCreatePage.tsx) | 581 | 교환 신청 작성과 제출 |
| [PrepaidCreateFields.tsx](../../../src/_pages/staff/purchase-request/ui/PrepaidCreateFields.tsx) | 574 | 선결제 작성 전용 입력 필드 |
| [parts.tsx](../../../src/shared/ui/admin-controls/parts.tsx) | 569 | 관리 화면 공용 표·폼·버튼 표시 |
| [AdminLessonScheduleStyles.ts](../../../src/widgets/admin/timetable-management/ui/AdminLessonScheduleStyles.ts) | 569 | 교시 표와 복사·색상 모달 전용 스타일 |
| [usePaymentRequests.ts](../../../src/_pages/mobile/payment-requests/model/usePaymentRequests.ts) | 567 | 모바일 결제 조회와 보고 상태 |
| [MobileClassJournalListPage.tsx](../../../src/_pages/mobile/class-journal/ui/MobileClassJournalListPage.tsx) | 562 | 모바일 일지 목록과 페이지 이동 |
| [MobileClassJournalWritePage.tsx](../../../src/_pages/mobile/class-journal/ui/MobileClassJournalWritePage.tsx) | 559 | 모바일 일지와 학생 출석 입력 |
| [FinanceRequestDetailPageFieldStyles.ts](../../../src/_pages/staff/purchase-request/ui/FinanceRequestDetailPageFieldStyles.ts) | 558 | 구매 상세 입력란 전용 스타일 |
| [classRequests.styles.ts](../../../src/_pages/mobile/class-requests/ui/classRequests.styles.ts) | 554 | 모바일 신청 폼과 상태 표시 전용 스타일 |
| [MobileMyPage.tsx](../../../src/_pages/account/my-page/ui/MobileMyPage.tsx) | 536 | 모바일 프로필 편집·연결과 뒤로 가기 |
| [BoardListPageClient.tsx](../../../src/_pages/staff/board/ui/BoardListPageClient.tsx) | 530 | 게시판 분류와 목록 탐색 |
| [TeacherApplyFormPage.tsx](../../../src/_pages/public/teacher-application/ui/TeacherApplyFormPage.tsx) | 529 | 지원서 입력과 제출 검증 |
| [EventListPageClient.tsx](../../../src/_pages/public/school-events/ui/EventListPageClient.tsx) | 507 | 행사 필터·목록과 쪽 이동 |
| [purchaseRequestDetail.ts](../../../src/_pages/staff/purchase-request/model/purchaseRequestDetail.ts) | 504 | 구매 상세 표시와 값 변환 |
| [MobilePaymentRequestsPage.tsx](../../../src/_pages/mobile/payment-requests/ui/MobilePaymentRequestsPage.tsx) | 503 | 모바일 결제 화면 조합 |
| [useExchangePostPage.ts](../../../src/_pages/staff/exchange-request/model/useExchangePostPage.ts) | 501 | 교환 신청 조회와 변경 상태 |
