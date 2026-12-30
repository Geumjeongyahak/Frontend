"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ToastContainer, toast } from "react-toastify";
import styled from "styled-components";
import { useAdminUserManagement } from "@fsd/widgets/admin/user-management";
import { canAccessAdmin, getAssignablePermissions } from "@fsd/entities/organization/user";
import { AdminPurchasesSection, useAdminPurchases } from "@fsd/widgets/admin/purchase-management";
import {
  AdminMainDashboardSection,
  adminMenuDescriptions,
  isAdminMenu,
  navigationItems,
} from "@fsd/_pages/admin/dashboard";
import { StatePanel } from "@/components/admin/AdminDashboardSectionParts";
import { AdminChannelsSection, useAdminChannels } from "@fsd/widgets/admin/channel-management";
import {
  AdminClassroomsSection,
  useAdminClassroomManagement,
} from "@fsd/widgets/admin/classroom-management";
import { AdminDepartmentsSection } from "@/components/admin/departments/AdminDepartmentsSection";
import { AdminPostsSection, useAdminPosts } from "@fsd/widgets/admin/post-management";
import { AdminAbsenceRequestsSection } from "@/components/admin/absence-requests/AdminAbsenceRequestsSection";
import { AdminLessonExchangeSection } from "@/components/admin/lesson-exchange/AdminLessonExchangeSection";
import { AdminTeacherApplicationsSection } from "@/components/admin/teacher-applications/AdminTeacherApplicationsSection";
import { AdminLessonManagementSection } from "@/components/admin/lesson-management/AdminLessonManagementSection";
import { AdminUsersSection } from "@/components/admin/users/AdminUsersSection";
import { extractApiErrorMessage } from "@/lib/extractApiErrorMessage";
import type {
  AdminMenu,
  DepartmentFormState,
  PermissionFormState,
} from "@/components/admin/AdminDashboardTypes";
import { getChannels } from "@fsd/entities/content/channel";
import {
  addDepartmentPermission,
  createDepartment,
  deleteDepartment,
  getDepartmentDetail,
  getDepartments,
  removeDepartmentPermission,
  updateDepartment,
} from "@/api/department/department.api";
import { getAbsenceRequests } from "@/api/request/request.api";
import type { PermissionDefinitionDto } from "@/api/user/user.dto";
import { getLessonExchangeRequests } from "@/api/lessonExchange/lessonExchange.api";
import { getTeacherApplications } from "@/api/teacherApplication/teacherApplication.api";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { useAuthSession } from "@/hooks/useAuthSession";
import { queryKeys } from "@/lib/queryKeys";
import { colors, layout, radii, spacing, typography } from "@/styles/tokens";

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

const fallbackPermissions: PermissionDefinitionDto[] = [
  {
    permissionCode: "user:manage:*",
    resourceCode: "user",
    actionCode: "manage",
    scope: "GLOBAL_ONLY",
    globalAllowed: true,
    targetAllowed: false,
    label: "전체 사용자 관리",
  },
  {
    permissionCode: "department:read:*",
    resourceCode: "department",
    actionCode: "read",
    scope: "BOTH",
    globalAllowed: true,
    targetAllowed: true,
    label: "부서 조회",
  },
  {
    permissionCode: "department:manage:*",
    resourceCode: "department",
    actionCode: "manage",
    scope: "BOTH",
    globalAllowed: true,
    targetAllowed: true,
    label: "부서 관리",
  },
  {
    permissionCode: "purchase-request:review:*",
    resourceCode: "purchase-request",
    actionCode: "review",
    scope: "GLOBAL_ONLY",
    globalAllowed: true,
    targetAllowed: false,
    label: "구매 요청 검토",
  },
  {
    permissionCode: "channel:manage:*",
    resourceCode: "channel",
    actionCode: "manage",
    scope: "BOTH",
    globalAllowed: true,
    targetAllowed: true,
    label: "채널 관리",
  },
  {
    permissionCode: "subject:write:*",
    resourceCode: "subject",
    actionCode: "write",
    scope: "BOTH",
    globalAllowed: true,
    targetAllowed: true,
    label: "과목 작성",
  },
];

const emptyDepartmentForm: DepartmentFormState = {
  name: "",
  description: "",
};

const emptyPermissionForm: PermissionFormState = {
  resourceType: "user",
  actionType: "manage",
  scope: "GLOBAL",
  target: "",
};

function getErrorMessage(error: unknown, fallback: string) {
  return extractApiErrorMessage(error, fallback);
}

function getTotalFromPage(contentLength: number, totalElements?: number) {
  return typeof totalElements === "number" ? totalElements : contentLength;
}

function buildPermissionCode(form: PermissionFormState) {
  const target = form.scope === "GLOBAL" ? "*" : form.target.trim();
  return `${form.resourceType}:${form.actionType}:${target}`;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { status, user, signOut } = useAuthSession();
  const hasAdminAccess = canAccessAdmin(status, user?.role);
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
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<number | null>(null);
  const [departmentSearch, setDepartmentSearch] = useState("");
  const [departmentForm, setDepartmentForm] = useState<DepartmentFormState>(emptyDepartmentForm);
  const [isDepartmentEditing, setIsDepartmentEditing] = useState(false);
  const [isDepartmentCreateModalOpen, setIsDepartmentCreateModalOpen] = useState(false);
  const [isDepartmentDeleteConfirmOpen, setIsDepartmentDeleteConfirmOpen] = useState(false);
  const [permissionForm, setPermissionForm] = useState<PermissionFormState>(emptyPermissionForm);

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
    setSelectedDepartmentId(null);
    purchases.resetSelection();
    setIsDepartmentEditing(false);
    setIsDepartmentDeleteConfirmOpen(false);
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

  const departmentsQuery = useQuery({
    queryKey: queryKeys.admin.departments(),
    queryFn: getDepartments,
    enabled: hasAdminAccess,
  });
  const pendingAbsenceRequestsQuery = useQuery({
    queryKey: [...queryKeys.requests.absenceList(), "dashboard", "PENDING"],
    queryFn: () => getAbsenceRequests({ status: "PENDING", page: 0, size: 1 }),
    enabled: hasAdminAccess,
  });
  const pendingLessonExchangeRequestsQuery = useQuery({
    queryKey: [...queryKeys.requests.lessonExchangeList(), "dashboard", "PENDING"],
    queryFn: () => getLessonExchangeRequests({ status: "PENDING", page: 0, size: 1 }),
    enabled: hasAdminAccess,
  });
  const pendingTeacherApplicationsQuery = useQuery({
    queryKey: [...queryKeys.teacherApplications.adminList({ status: "PENDING" }), "dashboard"],
    queryFn: () => getTeacherApplications({ status: "PENDING", page: 0, size: 1 }),
    enabled: hasAdminAccess,
  });
  const channelsQuery = useQuery({
    queryKey: queryKeys.admin.channels(),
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
  const permissionRegistryQuery = useQuery({
    queryKey: queryKeys.admin.permissionRegistry(),
    queryFn: getAssignablePermissions,
    enabled: hasAdminAccess,
  });
  const departmentDetailQuery = useQuery({
    queryKey: selectedDepartmentId
      ? queryKeys.admin.departmentDetail(selectedDepartmentId)
      : ["admin", "departments", "detail", "none"],
    queryFn: () => getDepartmentDetail({ id: selectedDepartmentId ?? 0 }),
    enabled: hasAdminAccess && selectedDepartmentId !== null,
  });
  const departments = useMemo(
    () => departmentsQuery.data?.departments ?? [],
    [departmentsQuery.data?.departments],
  );
  const filteredDepartments = useMemo(() => {
    const keyword = departmentSearch.trim().toLowerCase();
    const collator = new Intl.Collator(["ko-KR", "en-US"], {
      numeric: true,
      sensitivity: "base",
    });
    const searchedDepartments = keyword
      ? departments.filter((item) =>
          [item.name, item.description, item.id ? String(item.id) : ""].some((value) =>
            value?.toLowerCase().includes(keyword),
          ),
        )
      : departments;

    return [...searchedDepartments].sort((first, second) =>
      collator.compare(first.name ?? "", second.name ?? ""),
    );
  }, [departmentSearch, departments]);
  const channels = useMemo(() => channelsQuery.data ?? [], [channelsQuery.data]);
  const channelManagement = useAdminChannels({
    enabled: hasAdminAccess,
    channels,
    notifySuccess,
    notifyError,
  });
  const registry = permissionRegistryQuery.data?.length
    ? permissionRegistryQuery.data
    : fallbackPermissions;
  const permissionOptions = useMemo(() => {
    return registry.filter((option) => option.resourceCode && option.actionCode);
  }, [registry]);
  const availableActions = permissionOptions
    .filter((option) => option.resourceCode === permissionForm.resourceType)
    .map((option) => option.actionCode)
    .filter(
      (value, index, array): value is string => Boolean(value) && array.indexOf(value) === index,
    );
  const selectedPermissionDefinition = permissionOptions.find(
    (option) =>
      option.resourceCode === permissionForm.resourceType &&
      option.actionCode === permissionForm.actionType,
  );
  const canUseGlobalPermission =
    selectedPermissionDefinition?.globalAllowed ??
    selectedPermissionDefinition?.scope !== "TARGET_ONLY";
  const canUseTargetPermission =
    selectedPermissionDefinition?.targetAllowed ??
    selectedPermissionDefinition?.scope !== "GLOBAL_ONLY";
  const generatedPermissionCode = buildPermissionCode(permissionForm);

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

  function selectDepartment(item: (typeof departments)[number]) {
    if (!item.id) {
      return;
    }
    setSelectedDepartmentId(item.id);
    setIsDepartmentEditing(false);
    setIsDepartmentDeleteConfirmOpen(false);
    setDepartmentForm({
      name: item.name ?? "",
      description: item.description ?? "",
    });
  }

  const invalidateDashboard = () => {
    queryClient.invalidateQueries({ queryKey: ["admin"] });
  };

  function invalidateDepartmentMembershipQueries() {
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.departments() });
    queryClient.invalidateQueries({ queryKey: ["admin", "departments", "detail"] });
  }

  const createDepartmentMutation = useMutation({
    mutationFn: () => createDepartment(departmentForm),
    onSuccess: () => {
      notifySuccess("부서를 생성했습니다.");
      setIsDepartmentCreateModalOpen(false);
      setDepartmentForm(emptyDepartmentForm);
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.departments() });
    },
    onError: (error) => notifyError(getErrorMessage(error, "부서 생성에 실패했습니다.")),
  });
  const updateDepartmentMutation = useMutation({
    mutationFn: () => updateDepartment({ id: selectedDepartmentId ?? 0 }, departmentForm),
    onSuccess: () => {
      notifySuccess("부서를 수정했습니다.");
      setIsDepartmentEditing(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.departments() });
      if (selectedDepartmentId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.admin.departmentDetail(selectedDepartmentId),
        });
      }
    },
    onError: (error) => notifyError(getErrorMessage(error, "부서 수정에 실패했습니다.")),
  });
  const deleteDepartmentMutation = useMutation({
    mutationFn: () => deleteDepartment({ id: selectedDepartmentId ?? 0 }),
    onSuccess: () => {
      notifySuccess("부서를 삭제했습니다.");
      setSelectedDepartmentId(null);
      setIsDepartmentEditing(false);
      setIsDepartmentDeleteConfirmOpen(false);
      setDepartmentForm(emptyDepartmentForm);
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.departments() });
    },
    onError: (error) =>
      notifyError(
        getErrorMessage(
          error,
          "부서 삭제에 실패했습니다. 할당된 역할이나 멤버가 있으면 삭제할 수 없습니다.",
        ),
      ),
  });
  const addDepartmentPermissionMutation = useMutation({
    mutationFn: () =>
      addDepartmentPermission(
        { id: selectedDepartmentId ?? 0 },
        { permissionCode: generatedPermissionCode },
      ),
    onSuccess: () => {
      notifySuccess("부서 권한을 추가했습니다.");
      if (selectedDepartmentId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.admin.departmentDetail(selectedDepartmentId),
        });
      }
    },
    onError: (error) => notifyError(getErrorMessage(error, "부서 권한 추가에 실패했습니다.")),
  });
  const removeDepartmentPermissionMutation = useMutation({
    mutationFn: (permissionCode: string) =>
      removeDepartmentPermission({ id: selectedDepartmentId ?? 0 }, { permissionCode }),
    onSuccess: () => {
      notifySuccess("부서 권한을 제거했습니다.");
      if (selectedDepartmentId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.admin.departmentDetail(selectedDepartmentId),
        });
      }
    },
    onError: (error) => notifyError(getErrorMessage(error, "부서 권한 제거에 실패했습니다.")),
  });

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
          {activeMenu === "lessons" ? <AdminLessonManagementSection /> : null}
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
