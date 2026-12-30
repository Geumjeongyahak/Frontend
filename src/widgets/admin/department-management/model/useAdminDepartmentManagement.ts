"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addDepartmentPermission,
  createDepartment,
  deleteDepartment,
  getDepartmentDetail,
  getDepartments,
  removeDepartmentPermission,
  updateDepartment,
  departmentQueryKeys,
  type DepartmentListItemDto,
} from "@fsd/entities/organization/department";
import {
  getAssignablePermissions,
  userQueryKeys,
  type PermissionDefinitionDto,
} from "@fsd/entities/organization/user";
import { extractApiErrorMessage } from "@fsd/shared/api";

type Options = {
  enabled: boolean;
  notifySuccess: (message: string) => void;
  notifyError: (message: string) => void;
};

type DepartmentFormState = { name: string; description: string };
type PermissionFormState = {
  resourceType: string;
  actionType: string;
  scope: "GLOBAL" | "TARGET";
  target: string;
};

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

function buildPermissionCode(form: PermissionFormState) {
  const target = form.scope === "GLOBAL" ? "*" : form.target.trim();
  return `${form.resourceType}:${form.actionType}:${target}`;
}

export function useAdminDepartmentManagement({
  enabled: hasAdminAccess,
  notifySuccess,
  notifyError,
}: Options) {
  const queryClient = useQueryClient();
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<number | null>(null);
  const [departmentSearch, setDepartmentSearch] = useState("");
  const [departmentForm, setDepartmentForm] = useState<DepartmentFormState>(emptyDepartmentForm);
  const [isDepartmentEditing, setIsDepartmentEditing] = useState(false);
  const [isDepartmentCreateModalOpen, setIsDepartmentCreateModalOpen] = useState(false);
  const [isDepartmentDeleteConfirmOpen, setIsDepartmentDeleteConfirmOpen] = useState(false);
  const [permissionForm, setPermissionForm] = useState<PermissionFormState>(emptyPermissionForm);

  const departmentsQuery = useQuery({
    queryKey: departmentQueryKeys.admin.list(),
    queryFn: getDepartments,
    enabled: hasAdminAccess,
  });
  const permissionRegistryQuery = useQuery({
    queryKey: userQueryKeys.admin.permissionRegistry(),
    queryFn: getAssignablePermissions,
    enabled: hasAdminAccess,
  });
  const departmentDetailQuery = useQuery({
    queryKey: selectedDepartmentId
      ? departmentQueryKeys.admin.detail(selectedDepartmentId)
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

  function selectDepartment(item: DepartmentListItemDto) {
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

  function invalidateDepartmentMembershipQueries() {
    queryClient.invalidateQueries({ queryKey: departmentQueryKeys.admin.list() });
    queryClient.invalidateQueries({ queryKey: ["admin", "departments", "detail"] });
  }

  const createDepartmentMutation = useMutation({
    mutationFn: () => createDepartment(departmentForm),
    onSuccess: () => {
      notifySuccess("부서를 생성했습니다.");
      setIsDepartmentCreateModalOpen(false);
      setDepartmentForm(emptyDepartmentForm);
      queryClient.invalidateQueries({ queryKey: departmentQueryKeys.admin.list() });
    },
    onError: (error) => notifyError(getErrorMessage(error, "부서 생성에 실패했습니다.")),
  });
  const updateDepartmentMutation = useMutation({
    mutationFn: () => updateDepartment({ id: selectedDepartmentId ?? 0 }, departmentForm),
    onSuccess: () => {
      notifySuccess("부서를 수정했습니다.");
      setIsDepartmentEditing(false);
      queryClient.invalidateQueries({ queryKey: departmentQueryKeys.admin.list() });
      if (selectedDepartmentId) {
        queryClient.invalidateQueries({
          queryKey: departmentQueryKeys.admin.detail(selectedDepartmentId),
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
      queryClient.invalidateQueries({ queryKey: departmentQueryKeys.admin.list() });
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
          queryKey: departmentQueryKeys.admin.detail(selectedDepartmentId),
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
          queryKey: departmentQueryKeys.admin.detail(selectedDepartmentId),
        });
      }
    },
    onError: (error) => notifyError(getErrorMessage(error, "부서 권한 제거에 실패했습니다.")),
  });

  function resetDepartmentSelection() {
    setSelectedDepartmentId(null);
    setIsDepartmentEditing(false);
    setIsDepartmentDeleteConfirmOpen(false);
  }

  return {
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
  };
}
