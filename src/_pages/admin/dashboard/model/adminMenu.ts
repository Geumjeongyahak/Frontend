export type AdminMenu =
  | "dashboard"
  | "users"
  | "channels"
  | "posts"
  | "departments"
  | "classrooms"
  | "lessons"
  | "purchases"
  | "teacherApplications"
  | "absenceRequests"
  | "lessonExchange";

export const navigationItems: { key: AdminMenu; label: string }[] = [
  { key: "dashboard", label: "대시보드" },
  { key: "users", label: "사용자 관리" },
  { key: "departments", label: "부서 관리" },
  { key: "classrooms", label: "분반 관리" },
  { key: "lessons", label: "수업 관리" },
  { key: "channels", label: "채널 관리" },
  { key: "posts", label: "게시글 관리" },
  { key: "lessonExchange", label: "수업 교환 요청 관리" },
  { key: "absenceRequests", label: "수업 결강 요청 관리" },
  { key: "purchases", label: "결제 요청 관리" },
  { key: "teacherApplications", label: "교사 신청 관리" },
];

export function isAdminMenu(value: string | null): value is AdminMenu {
  return Boolean(value && navigationItems.some((item) => item.key === value));
}

export const adminMenuDescriptions: Record<AdminMenu, string> = {
  dashboard: "전체 운영 현황과 대기 중인 요청을 확인하고, 주요 관리 메뉴로 이동할 수 있습니다.",
  users:
    "사이트에 가입된 계정 목록을 조회하고, 계정별 상세 정보와 권한을 수정하거나 계정을 생성/삭제할 수 있습니다.",
  departments:
    "사이트에 등록된 부서 목록과 상세 정보를 조회하고, 부서를 생성/수정/삭제할 수 있습니다.",
  classrooms:
    "사이트에 등록된 분반 목록과 상세 정보를 조회하고, 분반을 생성/수정/삭제할 수 있습니다.",
  lessons:
    "반별 시간표를 확인하고, 시간표의 각 칸을 선택하여 반별·요일별 수업 정보를 관리할 수 있습니다.",
  channels:
    "게시물 분류를 위한 채널 목록을 조회하고, 채널별 상태를 관리하거나 채널을 생성/수정/삭제할 수 있습니다.",
  posts: "채널별 게시물 목록을 조회하고, 게시물을 생성/수정/삭제할 수 있습니다.",
  purchases:
    "물품 구매 요청 목록을 조회하고, 각 요청건에 대한 승인/반려 및 결제 확정 처리를 할 수 있습니다.",
  teacherApplications:
    "교사 신청 목록을 조회하고, 슬라이드 패널에서 지원서 상세 내용을 확인할 수 있습니다.",
  absenceRequests: "결강 요청 목록을 조회하고, 각 요청건에 대한 승인/반려 처리를 할 수 있습니다.",
  lessonExchange:
    "수업 교환 요청 목록을 조회하고, 각 요청건에 대한 승인/반려 처리를 할 수 있습니다.",
};
