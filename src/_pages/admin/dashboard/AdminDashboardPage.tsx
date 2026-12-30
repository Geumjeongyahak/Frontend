"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ToastContainer, toast } from "react-toastify";
import {
  canAccessAdmin,
  useAuthSession as useUserAuthSession,
} from "@fsd/entities/organization/user";
import { getChannels, channelQueryKeys } from "@fsd/entities/content/channel";
import {
  getAbsenceRequests,
  absenceRequestQueryKeys,
} from "@fsd/entities/requests/absence-request";
import {
  getLessonExchangeRequests,
  lessonExchangeQueryKeys,
} from "@fsd/entities/requests/lesson-exchange";
import {
  getTeacherApplications,
  teacherApplicationQueryKeys,
} from "@fsd/entities/organization/teacher-application";
import { clearLocalSession, logout } from "@fsd/features/auth/sign-out";
import { AdminUsersSection, useAdminUserManagement } from "@fsd/widgets/admin/user-management";
import { AdminPurchasesSection, useAdminPurchases } from "@fsd/widgets/admin/purchase-management";
import { AdminChannelsSection, useAdminChannels } from "@fsd/widgets/admin/channel-management";
import {
  AdminClassroomsSection,
  useAdminClassroomManagement,
} from "@fsd/widgets/admin/classroom-management";
import {
  AdminDepartmentsSection,
  useAdminDepartmentManagement,
} from "@fsd/widgets/admin/department-management";
import { AdminPostsSection, useAdminPosts } from "@fsd/widgets/admin/post-management";
import { AdminAbsenceRequestsSection } from "@fsd/widgets/admin/absence-management";
import { AdminLessonExchangeSection } from "@fsd/widgets/admin/exchange-management";
import { AdminTeacherApplicationsSection } from "@fsd/widgets/admin/teacher-application-management";
import { AdminLessonScheduleTables } from "@fsd/widgets/admin/timetable-management";
import { StatePanel } from "@fsd/shared/ui/admin-controls";
import { LoadingSpinner } from "@fsd/shared/ui/loading-spinner";
import {
  ConsoleShell,
  TopLine,
  Sidebar,
  Brand,
  SidebarActionGroup,
  BrandLogo,
  BrandText,
  BrandTitle,
  BrandDescription,
  SidebarNav,
  SidebarItem,
  LogoutButton,
  Main,
  AdminContent,
  AccountText,
  PageHeader,
  Title,
  Description,
} from "./ui/AdminDashboardPage.styles";
import { AdminMainDashboardSection } from "./ui/AdminMainDashboardSection";
import {
  adminMenuDescriptions,
  isAdminMenu,
  navigationItems,
  type AdminMenu,
} from "./model/adminMenu";

const ADMIN_ACTIVE_MENU_STORAGE_KEY = "admin-active-menu";

function isReloadNavigation() {
  if (typeof window === "undefined") {
    return false;
  }

  const navigationEntries = window.performance.getEntriesByType("navigation");
  const navigationEntry = navigationEntries[0];

  return (
    typeof PerformanceNavigationTiming !== "undefined" &&
    navigationEntry instanceof PerformanceNavigationTiming &&
    navigationEntry.type === "reload"
  );
}

// React uses the server snapshot during hydration. Menu changes are owned by this mount.
function subscribeToAdminMenu() {
  return () => {};
}

function getRestoredAdminMenu(): AdminMenu {
  if (typeof window === "undefined" || !isReloadNavigation()) return "dashboard";

  try {
    const storedMenu = window.sessionStorage.getItem(ADMIN_ACTIVE_MENU_STORAGE_KEY);
    return isAdminMenu(storedMenu) ? storedMenu : "dashboard";
  } catch {
    return "dashboard";
  }
}

function getServerAdminMenu(): AdminMenu {
  return "dashboard";
}

function getTotalFromPage(contentLength: number, totalElements?: number) {
  return typeof totalElements === "number" ? totalElements : contentLength;
}

type AdminDashboardSession = Pick<
  ReturnType<typeof useUserAuthSession>,
  "status" | "user" | "signOut"
>;

const sessionActions = { clearLocalSession, logout };

export function AdminDashboardPage() {
  const session = useUserAuthSession(sessionActions);
  return <AdminDashboardContent session={session} />;
}

export function AdminDashboardContent({ session }: { session: AdminDashboardSession }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { status, user, signOut } = session;
  const hasAdminAccess = canAccessAdmin(status, user?.role);
  const {
    selectedDepartmentId,
    setSelectedDepartmentId,
    departmentSearch,
    setDepartmentSearch,
    departmentForm,
    setDepartmentForm,
    isDepartmentEditing,
    setIsDepartmentEditing,
    isDepartmentCreateModalOpen,
    setIsDepartmentCreateModalOpen,
    isDepartmentDeleteConfirmOpen,
    setIsDepartmentDeleteConfirmOpen,
    permissionForm,
    setPermissionForm,
    permissionOptions,
    availableActions,
    canUseGlobalPermission,
    canUseTargetPermission,
    generatedPermissionCode,
    departmentsQuery,
    departmentDetailQuery,
    departments,
    filteredDepartments,
    selectDepartment,
    emptyDepartmentForm,
    resetDepartmentSelection,
    invalidateDepartmentMembershipQueries,
    createDepartmentMutation,
    updateDepartmentMutation,
    deleteDepartmentMutation,
    addDepartmentPermissionMutation,
    removeDepartmentPermissionMutation,
  } = useAdminDepartmentManagement({ enabled: hasAdminAccess, notifySuccess, notifyError });
  const {
    selectedClassroomId,
    setSelectedClassroomId,
    classroomSearch,
    setClassroomSearch,
    classroomForm,
    setClassroomForm,
    studentCreateForm,
    setStudentCreateForm,
    isClassroomEditing,
    setIsClassroomEditing,
    isClassroomCreateModalOpen,
    setIsClassroomCreateModalOpen,
    isClassroomDeleteConfirmOpen,
    setIsClassroomDeleteConfirmOpen,
    isStudentCreateModalOpen,
    setIsStudentCreateModalOpen,
    studentSearch,
    setStudentSearch,
    canRegisterStudent,
    canManageStudentMembership,
    classroomsQuery,
    classroomDetailQuery,
    classroomStudentsQuery,
    classrooms,
    filteredClassrooms,
    selectClassroom,
    resetClassroomSelection,
    emptyClassroomForm,
    emptyStudentCreateForm,
    createClassroomMutation,
    updateClassroomMutation,
    deleteClassroomMutation,
    createStudentMutation,
    addStudentMembership,
    removeStudentMembership,
    updateStudentMutation,
  } = useAdminClassroomManagement({ enabled: hasAdminAccess, user, notifySuccess, notifyError });
  const [selectedMenu, setSelectedMenu] = useState<AdminMenu>(getRestoredAdminMenu);
  const activeMenu = useSyncExternalStore(
    subscribeToAdminMenu,
    () => selectedMenu,
    getServerAdminMenu,
  );
  const purchases = useAdminPurchases({
    enabled: hasAdminAccess,
    invalidateDashboard: () => invalidateDashboard(),
    notifySuccess,
    notifyError,
  });

  function resetTransientPanels() {
    channelManagement.resetSelection();
    resetUserSelection();
    postManagement.closePostDetail();
    resetDepartmentSelection();
    purchases.resetSelection();
    resetClassroomSelection();
  }

  function handleActiveMenuChange(menu: AdminMenu) {
    if (activeMenu === "purchases" && menu !== "purchases") {
      purchases.resetVendorForm();
    }
    resetTransientPanels();
    setSelectedMenu(menu);

    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(ADMIN_ACTIVE_MENU_STORAGE_KEY, menu);
    }
  }

  useEffect(() => {
    if (status === "unauthenticated" || status === "error") {
      router.replace("/login?returnTo=/admin");
      return;
    }

    if (status === "authenticated" && !hasAdminAccess) {
      router.replace("/admin/access-denied");
    }
  }, [hasAdminAccess, router, status]);

  useEffect(() => {
    if (typeof window === "undefined" || !hasAdminAccess) {
      return;
    }

    const adminUrl = window.location.href;
    window.history.pushState({ __adminBackGuard: true }, "", adminUrl);

    function handlePopState() {
      window.location.replace("/admin");
    }

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [hasAdminAccess]);

  const pendingAbsenceRequestsQuery = useQuery({
    queryKey: [...absenceRequestQueryKeys.list(), "dashboard", "PENDING"],
    queryFn: () => getAbsenceRequests({ status: "PENDING", page: 0, size: 1 }),
    enabled: hasAdminAccess,
  });
  const pendingLessonExchangeRequestsQuery = useQuery({
    queryKey: [...lessonExchangeQueryKeys.list(), "dashboard", "PENDING"],
    queryFn: () => getLessonExchangeRequests({ status: "PENDING", page: 0, size: 1 }),
    enabled: hasAdminAccess,
  });
  const pendingTeacherApplicationsQuery = useQuery({
    queryKey: [...teacherApplicationQueryKeys.adminList({ status: "PENDING" }), "dashboard"],
    queryFn: () => getTeacherApplications({ status: "PENDING", page: 0, size: 1 }),
    enabled: hasAdminAccess,
  });
  const channelsQuery = useQuery({
    queryKey: channelQueryKeys.admin.list(),
    queryFn: () => getChannels(),
    enabled: hasAdminAccess,
  });
  const postManagement = useAdminPosts({
    hasAdminAccess,
    channels: channelsQuery.data,
    classrooms: classroomsQuery.data?.content,
    departments: departmentsQuery.data?.departments,
    notifySuccess,
    notifyError,
  });
  const channels = useMemo(() => channelsQuery.data ?? [], [channelsQuery.data]);
  const channelManagement = useAdminChannels({
    enabled: hasAdminAccess,
    channels,
    notifySuccess,
    notifyError,
  });
  const {
    selectedUserId,
    setSelectedUserId,
    isUserEditing,
    setIsUserEditing,
    isUserDeleteConfirmOpen,
    setIsUserDeleteConfirmOpen,
    resetUserSelection,
    userSearch,
    setUserSearch,
    userPage,
    setUserPage,
    userForm,
    setUserForm,
    isUserCreateModalOpen,
    setIsUserCreateModalOpen,
    usersQuery,
    userDetailQuery,
    userPermissionsQuery,
    users,
    filteredUsers,
    selectUser,
    emptyUserForm,
    createUserMutation,
    updateUserMutation,
    deleteUserMutation,
    addPermissionMutation,
    removePermissionMutation,
  } = useAdminUserManagement({
    enabled: hasAdminAccess,
    generatedPermissionCode,
    notifySuccess,
    notifyError,
    invalidateDepartmentMembershipQueries,
  });

  const stats = [
    { label: "사용자", value: getTotalFromPage(users.length, usersQuery.data?.totalElements) },
    { label: "부서", value: departments.length },
    {
      label: "분반",
      value: getTotalFromPage(classrooms.length, classroomsQuery.data?.totalElements),
    },
  ];
  const pendingPurchaseCount = getTotalFromPage(
    purchases.pendingPurchasesQuery.data?.content.length ?? 0,
    purchases.pendingPurchasesQuery.data?.totalElements,
  );
  const pendingAbsenceRequestCount = pendingAbsenceRequestsQuery.data?.totalElements ?? 0;
  const pendingLessonExchangeRequestCount =
    pendingLessonExchangeRequestsQuery.data?.totalElements ?? 0;
  const pendingTeacherApplicationCount = pendingTeacherApplicationsQuery.data?.totalElements ?? 0;
  const requestSummaries = [
    {
      label: "대기 중인 수업 교환 요청",
      count: pendingLessonExchangeRequestCount,
      description: `${pendingLessonExchangeRequestCount}건의 검토가 필요합니다.`,
      menu: "lessonExchange" as const,
    },
    {
      label: "대기 중인 결강 요청",
      count: pendingAbsenceRequestCount,
      description: `${pendingAbsenceRequestCount}건의 검토가 필요합니다.`,
      menu: "absenceRequests" as const,
    },
    {
      label: "대기 중인 결제 요청",
      count: pendingPurchaseCount,
      description: `${pendingPurchaseCount}건의 검토가 필요합니다.`,
      menu: "purchases" as const,
      onClick: () => purchases.setPurchaseStatus("PENDING"),
    },
    {
      label: "대기 중인 교사 신청",
      count: pendingTeacherApplicationCount,
      description: `${pendingTeacherApplicationCount}건의 검토가 필요합니다.`,
      menu: "teacherApplications" as const,
    },
  ];

  function notifySuccess(message: string) {
    toast.success(message);
  }

  function notifyError(message: string) {
    toast.error(message);
  }

  const invalidateDashboard = () => {
    queryClient.invalidateQueries({ queryKey: ["admin"] });
  };

  async function handleLogout() {
    await signOut();
    router.replace("/");
  }

  function handleGoHome() {
    router.replace("/");
  }

  function handleReloadAdmin() {
    if (typeof window === "undefined") {
      return;
    }

    window.location.replace("/admin");
  }

  if (!hasAdminAccess) {
    return (
      <Main>
        <AdminContent $compact>
          <StatePanel>
            <LoadingSpinner label="관리자 페이지로 이동 중입니다" />
          </StatePanel>
        </AdminContent>
      </Main>
    );
  }

  const currentTitle = navigationItems.find((item) => item.key === activeMenu)?.label ?? "대시보드";
  const currentDescription = adminMenuDescriptions[activeMenu];

  return (
    <ConsoleShell>
      <TopLine aria-hidden="true" />
      <Sidebar>
        <Brand type="button" onClick={handleReloadAdmin} aria-label="관리자 페이지 새로고침">
          <BrandLogo src="/logo.svg" alt="" aria-hidden="true" />
          <BrandText>
            <BrandTitle>관리자 콘솔</BrandTitle>
            <BrandDescription>금정열린배움터 운영</BrandDescription>
          </BrandText>
        </Brand>

        <SidebarNav aria-label="관리자 메뉴">
          {navigationItems.map((item) => (
            <SidebarItem
              key={item.key}
              type="button"
              $active={activeMenu === item.key}
              onClick={() => handleActiveMenuChange(item.key)}
            >
              {item.label}
            </SidebarItem>
          ))}
        </SidebarNav>

        <SidebarActionGroup>
          <LogoutButton type="button" onClick={handleGoHome}>
            홈으로
          </LogoutButton>
          <LogoutButton type="button" onClick={handleLogout}>
            로그아웃
          </LogoutButton>
        </SidebarActionGroup>
      </Sidebar>

      <Main>
        <AdminContent $compact>
          <AccountText>{user?.email}</AccountText>
          <PageHeader>
            <Title>{currentTitle}</Title>
            <Description>{currentDescription}</Description>
          </PageHeader>
          {activeMenu === "dashboard" ? (
            <AdminMainDashboardSection
              stats={stats}
              requestSummaries={requestSummaries}
              usersQuery={usersQuery}
              departmentsQuery={departmentsQuery}
              classroomsQuery={classroomsQuery}
              pendingPurchasesQuery={purchases.pendingPurchasesQuery}
              pendingAbsenceRequestsQuery={pendingAbsenceRequestsQuery}
              pendingLessonExchangeRequestsQuery={pendingLessonExchangeRequestsQuery}
              pendingTeacherApplicationsQuery={pendingTeacherApplicationsQuery}
              setActiveMenu={handleActiveMenuChange}
            />
          ) : null}
          {activeMenu === "users" ? (
            <AdminUsersSection
              filteredUsers={filteredUsers}
              departments={departments}
              classrooms={classrooms}
              selectedUserId={selectedUserId}
              isUserEditing={isUserEditing}
              isUserCreateModalOpen={isUserCreateModalOpen}
              isUserDeleteConfirmOpen={isUserDeleteConfirmOpen}
              userSearch={userSearch}
              userForm={userForm}
              permissionForm={permissionForm}
              permissionOptions={permissionOptions}
              availableActions={availableActions}
              canUseGlobalPermission={canUseGlobalPermission}
              canUseTargetPermission={canUseTargetPermission}
              usersQuery={usersQuery}
              currentPage={userPage}
              totalPages={Math.max(1, usersQuery.data?.totalPages ?? 1)}
              userDetailQuery={userDetailQuery}
              userPermissionsQuery={userPermissionsQuery}
              createUserMutation={createUserMutation}
              updateUserMutation={updateUserMutation}
              deleteUserMutation={deleteUserMutation}
              addPermissionMutation={addPermissionMutation}
              removePermissionMutation={removePermissionMutation}
              setSelectedUserId={setSelectedUserId}
              setIsUserEditing={setIsUserEditing}
              setIsUserCreateModalOpen={setIsUserCreateModalOpen}
              setIsUserDeleteConfirmOpen={setIsUserDeleteConfirmOpen}
              setUserSearch={setUserSearch}
              setUserForm={setUserForm}
              setPermissionForm={setPermissionForm}
              onPageChange={setUserPage}
              selectUser={selectUser}
              emptyUserForm={emptyUserForm}
            />
          ) : null}
          {activeMenu === "channels" ? (
            <AdminChannelsSection {...channelManagement} channelsQuery={channelsQuery} />
          ) : null}
          {activeMenu === "posts" ? (
            <AdminPostsSection
              {...postManagement}
              channels={channels}
              classrooms={classrooms}
              departments={departments}
            />
          ) : null}
          {activeMenu === "departments" ? (
            <AdminDepartmentsSection
              departments={filteredDepartments}
              selectedDepartmentId={selectedDepartmentId}
              isDepartmentEditing={isDepartmentEditing}
              isDepartmentCreateModalOpen={isDepartmentCreateModalOpen}
              isDepartmentDeleteConfirmOpen={isDepartmentDeleteConfirmOpen}
              departmentSearch={departmentSearch}
              departmentForm={departmentForm}
              permissionForm={permissionForm}
              permissionOptions={permissionOptions}
              availableActions={availableActions}
              departmentsQuery={departmentsQuery}
              departmentDetailQuery={departmentDetailQuery}
              createDepartmentMutation={createDepartmentMutation}
              updateDepartmentMutation={updateDepartmentMutation}
              deleteDepartmentMutation={deleteDepartmentMutation}
              addDepartmentPermissionMutation={addDepartmentPermissionMutation}
              removeDepartmentPermissionMutation={removeDepartmentPermissionMutation}
              setSelectedDepartmentId={setSelectedDepartmentId}
              setIsDepartmentEditing={setIsDepartmentEditing}
              setIsDepartmentCreateModalOpen={setIsDepartmentCreateModalOpen}
              setIsDepartmentDeleteConfirmOpen={setIsDepartmentDeleteConfirmOpen}
              setDepartmentSearch={setDepartmentSearch}
              setDepartmentForm={setDepartmentForm}
              setPermissionForm={setPermissionForm}
              selectDepartment={selectDepartment}
              emptyDepartmentForm={emptyDepartmentForm}
            />
          ) : null}
          {activeMenu === "classrooms" ? (
            <AdminClassroomsSection
              classrooms={filteredClassrooms}
              selectedClassroomId={selectedClassroomId}
              isClassroomEditing={isClassroomEditing}
              isClassroomCreateModalOpen={isClassroomCreateModalOpen}
              isClassroomDeleteConfirmOpen={isClassroomDeleteConfirmOpen}
              isStudentCreateModalOpen={isStudentCreateModalOpen}
              classroomSearch={classroomSearch}
              classroomForm={classroomForm}
              studentCreateForm={studentCreateForm}
              classroomsQuery={classroomsQuery}
              classroomDetailQuery={classroomDetailQuery}
              classroomStudentsQuery={classroomStudentsQuery}
              createClassroomMutation={createClassroomMutation}
              updateClassroomMutation={updateClassroomMutation}
              deleteClassroomMutation={deleteClassroomMutation}
              createStudentMutation={createStudentMutation}
              addStudentMembership={addStudentMembership}
              removeStudentMembership={removeStudentMembership}
              canRegisterStudent={canRegisterStudent}
              canManageStudentMembership={canManageStudentMembership}
              studentSearch={studentSearch}
              setStudentSearch={setStudentSearch}
              updateStudentMutation={updateStudentMutation}
              setSelectedClassroomId={setSelectedClassroomId}
              setIsClassroomEditing={setIsClassroomEditing}
              setIsClassroomCreateModalOpen={setIsClassroomCreateModalOpen}
              setIsClassroomDeleteConfirmOpen={setIsClassroomDeleteConfirmOpen}
              setIsStudentCreateModalOpen={setIsStudentCreateModalOpen}
              setClassroomSearch={setClassroomSearch}
              setClassroomForm={setClassroomForm}
              setStudentCreateForm={setStudentCreateForm}
              selectClassroom={selectClassroom}
              emptyClassroomForm={emptyClassroomForm}
              emptyStudentCreateForm={emptyStudentCreateForm}
            />
          ) : null}
          {activeMenu === "lessons" ? <AdminLessonScheduleTables /> : null}
          {activeMenu === "lessonExchange" ? <AdminLessonExchangeSection /> : null}
          {activeMenu === "absenceRequests" ? <AdminAbsenceRequestsSection /> : null}
          {activeMenu === "purchases" ? (
            <AdminPurchasesSection classrooms={classrooms} {...purchases} />
          ) : null}
          {activeMenu === "teacherApplications" ? <AdminTeacherApplicationsSection /> : null}
          <ToastContainer position="top-right" autoClose={2400} newestOnTop pauseOnHover />
        </AdminContent>
      </Main>
    </ConsoleShell>
  );
}
