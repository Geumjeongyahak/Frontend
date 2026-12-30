"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ToastContainer, toast } from "react-toastify";
import styled from "styled-components";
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
import { colors, layout, radii, spacing, typography } from "@fsd/shared/config";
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

  return navigationEntry instanceof PerformanceNavigationTiming
    ? navigationEntry.type === "reload"
    : false;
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
  const [activeMenu, setActiveMenu] = useState<AdminMenu>("dashboard");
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
    setActiveMenu(menu);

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
    if (typeof window === "undefined" || !isReloadNavigation()) {
      return;
    }

    const storedMenu = window.sessionStorage.getItem(ADMIN_ACTIVE_MENU_STORAGE_KEY);

    if (isAdminMenu(storedMenu)) {
      setActiveMenu(storedMenu);
    }
  }, []);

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

const ConsoleShell = styled.div`
  display: flex;
  min-height: 100vh;
  background-color: #f4f6f5;

  @media (max-width: ${layout.breakpointTablet}) {
    flex-direction: column;
  }
`;

const TopLine = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  z-index: 5;
  width: 100%;
  height: 0.125rem;
  background-color: #17466b;
`;

const Sidebar = styled.aside`
  display: flex;
  flex-direction: column;
  width: 14rem;
  min-height: 100vh;
  padding: 1.5rem 0.875rem 2.25rem;
  background-color: ${colors.white};
  border-right: 1px solid ${colors.border};

  @media (min-width: 120rem) {
    width: 17.4375rem;
    padding: 2.25rem 1.5rem 3rem;
  }

  @media (max-width: ${layout.breakpointTablet}) {
    width: 100%;
    min-height: auto;
  }
`;

const Brand = styled.button`
  display: flex;
  align-items: center;
  gap: ${spacing.space8};
  margin-bottom: ${spacing.space24};
  border: 0;
  border-radius: 0.375rem;
  background: transparent;
  padding: 0;
  text-align: left;
  cursor: pointer;
  transition:
    transform 0.18s ease,
    opacity 0.18s ease;

  &:hover {
    opacity: 0.86;
    transform: translateX(0.125rem);
  }

  &:active {
    transform: translateX(0.125rem) scale(0.98);
  }

  @media (min-width: 120rem) {
    gap: ${spacing.space12};
    margin-bottom: ${spacing.space40};
  }
`;

const SidebarActionGroup = styled.div`
  display: grid;
  gap: ${spacing.space8};
  margin-top: ${spacing.space20};

  @media (min-width: 120rem) {
    gap: ${spacing.space12};
    margin-top: ${spacing.space32};
  }
`;

const BrandLogo = styled.img`
  width: 3rem;
  height: auto;

  @media (min-width: 120rem) {
    width: 4rem;
  }
`;

const BrandText = styled.div`
  min-width: 0;
`;

const BrandTitle = styled.p`
  margin: 0;
  color: #050505;
  font-size: ${typography.fontSize16};
  font-weight: 800;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize18};
  }
`;

const BrandDescription = styled.p`
  margin: ${spacing.space4} 0 0;
  color: #64706c;
  font-size: 0.6875rem;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize14};
  }
`;

const SidebarNav = styled.nav`
  display: grid;
  gap: ${spacing.space8};
`;

const SidebarItem = styled.button<{ $active: boolean }>`
  position: relative;
  min-height: 2.375rem;
  border: 0;
  padding: 0.625rem 0.75rem;
  border-radius: 0.375rem;
  background-color: ${({ $active }) => ($active ? colors.pointSoft : "transparent")};
  color: ${({ $active }) => ($active ? "#1d9a35" : "#1f2b28")};
  font-family: inherit;
  font-size: ${typography.fontSize13};
  font-weight: 800;
  line-height: ${typography.lineHeight130};
  text-align: left;
  cursor: pointer;
  transform: translateX(${({ $active }) => ($active ? "0.25rem" : "0")});
  transition:
    background-color 0.18s ease,
    color 0.18s ease,
    transform 0.18s ease,
    box-shadow 0.18s ease;

  &:hover {
    background-color: ${({ $active }) => ($active ? colors.pointSoft : "#f1f5f2")};
    transform: translateX(0.25rem);
  }

  &:active {
    transform: translateX(0.25rem) scale(0.98);
  }

  &::before {
    position: absolute;
    top: 50%;
    left: 0.25rem;
    width: 0.1875rem;
    height: 1.125rem;
    border-radius: ${radii.radius999};
    background-color: ${colors.point};
    content: "";
    opacity: ${({ $active }) => ($active ? 1 : 0)};
    transform: translateY(-50%);
    transition: opacity 0.18s ease;
  }

  @media (min-width: 120rem) {
    padding: 1rem;
    border-radius: 0.5rem;
    font-size: ${typography.fontSize16};
  }
`;

const LogoutButton = styled.button`
  min-height: 2.375rem;
  border: 1px solid ${colors.border};
  border-radius: 0.375rem;
  background-color: ${colors.white};
  color: #1f2b28;
  font-family: inherit;
  font-size: ${typography.fontSize13};
  font-weight: 800;
  line-height: ${typography.lineHeight130};
  cursor: pointer;
  transition:
    background-color 0.18s ease,
    transform 0.18s ease,
    opacity 0.18s ease;

  &:hover {
    background-color: #f1f5f2;
    transform: translateX(0.125rem);
  }

  &:active {
    transform: translateX(0.125rem) scale(0.98);
  }

  @media (min-width: 120rem) {
    min-height: 3rem;
    border-radius: 0.5rem;
    font-size: ${typography.fontSize16};
  }
`;

const Main = styled.main`
  flex: 1;
  min-width: 0;
  min-height: 100vh;
  background-color: #f4f6f5;
`;

const AdminContent = styled.div<{ $compact?: boolean }>`
  position: relative;
  display: grid;
  gap: ${({ $compact }) => ($compact ? spacing.space12 : spacing.space16)};
  width: 100%;
  max-width: ${layout.adminMaxWidth};
  margin: 0 auto;
  padding: ${({ $compact }) =>
    $compact
      ? `2.75rem ${spacing.space20} ${spacing.space20}`
      : `3.25rem ${spacing.space20} ${spacing.space32}`};

  @media (min-width: 120rem) {
    gap: ${({ $compact }) => ($compact ? spacing.space16 : spacing.space24)};
    max-width: ${layout.adminMaxWidthLarge};
    padding: ${({ $compact }) =>
      $compact
        ? `3.75rem ${spacing.space24} ${spacing.space20}`
        : `5.625rem ${spacing.space24} 4.125rem`};
  }
`;

const AccountText = styled.p`
  position: absolute;
  top: 1.5rem;
  right: ${spacing.space20};
  margin: 0;
  color: #64706c;
  font-size: ${typography.fontSize13};
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    top: 2.375rem;
    right: ${spacing.space24};
    font-size: ${typography.fontSize18};
  }
`;

const PageHeader = styled.header`
  display: grid;
  gap: ${spacing.space8};
`;

const Title = styled.h1`
  margin: 0;
  color: #050505;
  font-size: ${typography.fontSize24};
  font-weight: 900;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize32};
  }
`;

const Description = styled.p`
  margin: 0;
  color: #64706c;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize18};
  }
`;
