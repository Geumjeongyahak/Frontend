"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addUserPermission,
  createUser,
  deleteUser,
  getUserDetail,
  getUserPermissions,
  getUsers,
  removeUserPermission,
  releaseUserDepartment,
  updateUser,
  toBirthDateInputValue,
  userQueryKeys,
  type UserListItemDto,
  type UserResponseDto,
} from "@fsd/entities/organization/user";
import { extractApiErrorMessage } from "@fsd/shared/api";
import type { UserFormState } from "./userFormTypes";
import { useUserSelection } from "./useUserSelection";
import { ADMIN_USERS_PER_PAGE } from "./userPagination";

type Options = {
  enabled: boolean;
  generatedPermissionCode: string;
  notifySuccess: (message: string) => void;
  notifyError: (message: string) => void;
  invalidateDepartmentMembershipQueries: () => void;
};

const emptyUserForm: UserFormState = {
  email: "",
  nickname: "",
  password: "",
  confirmPassword: "",
  name: "",
  phoneNumber: "",
  birthDate: "",
  role: "VOLUNTEER",
  departmentId: "",
  classroomId: "",
};

function toNumber(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function mapCreateUserFormToPayload(form: UserFormState) {
  const name = form.name.trim();
  const email = form.email.trim();

  return {
    email,
    password: form.password,
    name,
    phoneNumber: form.phoneNumber.trim() || undefined,
    birthDate: form.birthDate,
    role: form.role,
    departmentId: form.departmentId ? (toNumber(form.departmentId) ?? null) : null,
    classroomId:
      form.role === "VOLUNTEER" && form.classroomId ? (toNumber(form.classroomId) ?? null) : null,
  };
}

function mapUpdateUserFormToPayload(form: UserFormState) {
  return {
    email: form.email.trim(),
    name: form.name.trim(),
    phoneNumber: form.phoneNumber.trim() || undefined,
    birthDate: form.birthDate || undefined,
    role: form.role,
    departmentId: form.departmentId ? (toNumber(form.departmentId) ?? null) : null,
  };
}

function mapUserToFormState(user?: UserResponseDto, fallback?: UserFormState): UserFormState {
  if (!user) {
    return {
      email: fallback?.email ?? "",
      nickname: fallback?.nickname ?? "",
      password: "",
      confirmPassword: "",
      name: fallback?.name ?? "",
      phoneNumber: fallback?.phoneNumber ?? "",
      birthDate: fallback?.birthDate ?? "",
      role: fallback?.role ?? "VOLUNTEER",
      departmentId: fallback?.departmentId ?? "",
      classroomId: fallback?.classroomId ?? "",
    };
  }

  return {
    email: user.email ?? fallback?.email ?? "",
    nickname: user.nickname ?? fallback?.nickname ?? "",
    password: "",
    confirmPassword: "",
    name: user.name ?? fallback?.name ?? "",
    phoneNumber: user.phoneNumber ?? fallback?.phoneNumber ?? "",
    birthDate:
      toBirthDateInputValue(user.birthDate ?? user.residentRegistrationNumberPrefix) ||
      fallback?.birthDate ||
      "",
    role: user.role ?? fallback?.role ?? "VOLUNTEER",
    departmentId:
      user.departmentId !== null && user.departmentId !== undefined
        ? String(user.departmentId)
        : typeof user.department?.id === "number"
          ? String(user.department.id)
          : "",
    classroomId:
      typeof user.classroom?.id === "number"
        ? String(user.classroom.id)
        : typeof user.classroomId === "number"
          ? String(user.classroomId)
          : "",
  };
}

export function useAdminUserManagement({
  enabled: hasAdminAccess,
  generatedPermissionCode,
  notifySuccess,
  notifyError,
  invalidateDepartmentMembershipQueries,
}: Options) {
  const queryClient = useQueryClient();
  const {
    selectedUserId,
    setSelectedUserId,
    isUserEditing,
    setIsUserEditing,
    isUserDeleteConfirmOpen,
    setIsUserDeleteConfirmOpen,
    resetSelection: resetUserSelection,
  } = useUserSelection();
  const [userSearch, setUserSearch] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [userForm, setUserForm] = useState<UserFormState>(emptyUserForm);
  const [isUserCreateModalOpen, setIsUserCreateModalOpen] = useState(false);
  const usersQuery = useQuery({
    queryKey: [
      "admin",
      "users",
      {
        page: userPage - 1,
        size: ADMIN_USERS_PER_PAGE,
        name: userSearch.trim() || undefined,
      },
    ],
    queryFn: () =>
      getUsers({
        page: userPage - 1,
        size: ADMIN_USERS_PER_PAGE,
        name: userSearch.trim() || undefined,
      }),
    enabled: hasAdminAccess,
    placeholderData: (previousData) => previousData,
  });
  const userDetailQuery = useQuery({
    queryKey: selectedUserId
      ? userQueryKeys.admin.userDetail(selectedUserId)
      : ["admin", "users", "detail", "none"],
    queryFn: () => getUserDetail({ userId: selectedUserId ?? 0 }),
    enabled: hasAdminAccess && selectedUserId !== null,
  });
  const userPermissionsQuery = useQuery({
    queryKey: selectedUserId
      ? userQueryKeys.admin.userPermissions(selectedUserId)
      : ["admin", "users", "permissions", "none"],
    queryFn: () => getUserPermissions({ userId: selectedUserId ?? 0 }),
    enabled: hasAdminAccess && selectedUserId !== null,
  });
  const users = useMemo(() => usersQuery.data?.content ?? [], [usersQuery.data?.content]);
  const filteredUsers = useMemo(() => {
    const collator = new Intl.Collator(["ko-KR", "en-US"], {
      numeric: true,
      sensitivity: "base",
    });

    return [...users].sort((first, second) =>
      collator.compare(
        first.name ?? first.nickname ?? first.email ?? "",
        second.name ?? second.nickname ?? second.email ?? "",
      ),
    );
  }, [users]);
  function selectUser(item: UserListItemDto) {
    if (!item.id) {
      return;
    }
    setSelectedUserId(item.id);
    setIsUserEditing(false);
    setIsUserDeleteConfirmOpen(false);
    setUserForm(
      mapUserToFormState(item, {
        ...emptyUserForm,
        classroomId:
          typeof item.teacherAssignments?.find(
            (assignment) => typeof assignment.classroomId === "number",
          )?.classroomId === "number"
            ? String(
                item.teacherAssignments?.find(
                  (assignment) => typeof assignment.classroomId === "number",
                )?.classroomId,
              )
            : "",
      }),
    );
  }

  const createUserMutation = useMutation({
    mutationFn: () => createUser(mapCreateUserFormToPayload(userForm)),
    onSuccess: () => {
      notifySuccess("사용자를 생성했습니다.");
      setIsUserCreateModalOpen(false);
      setUserForm(emptyUserForm);
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      invalidateDepartmentMembershipQueries();
    },
    onError: (error) => notifyError(extractApiErrorMessage(error, "사용자 생성에 실패했습니다.")),
  });
  const updateUserMutation = useMutation({
    mutationFn: async () => {
      const userId = selectedUserId ?? 0;
      const previousDepartmentId =
        typeof userDetailQuery.data?.department?.id === "number"
          ? userDetailQuery.data.department.id
          : typeof userDetailQuery.data?.departmentId === "number"
            ? userDetailQuery.data.departmentId
            : null;
      const nextDepartmentId = userForm.departmentId
        ? (toNumber(userForm.departmentId) ?? null)
        : null;
      const updatePayload =
        previousDepartmentId !== null && nextDepartmentId === null
          ? {
              ...mapUpdateUserFormToPayload(userForm),
              departmentId: undefined,
            }
          : mapUpdateUserFormToPayload(userForm);

      await updateUser({ userId }, updatePayload);

      if (previousDepartmentId !== null && nextDepartmentId === null) {
        await releaseUserDepartment({ userId });
      }

      return getUserDetail({ userId });
    },
    onSuccess: (updatedUser) => {
      notifySuccess("사용자를 수정했습니다.");
      setIsUserEditing(false);
      setUserForm((current) => mapUserToFormState(updatedUser, current));
      if (selectedUserId) {
        queryClient.setQueryData(userQueryKeys.admin.userDetail(selectedUserId), updatedUser);
      }
      queryClient.setQueryData(
        [
          "admin",
          "users",
          {
            page: userPage - 1,
            size: ADMIN_USERS_PER_PAGE,
            name: userSearch.trim() || undefined,
          },
        ],
        (previous: { content?: UserListItemDto[]; [key: string]: unknown } | undefined) =>
          previous
            ? {
                ...previous,
                content: (previous.content ?? []).map((item) =>
                  item.id === updatedUser.id ? { ...item, ...updatedUser } : item,
                ),
              }
            : previous,
      );
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      invalidateDepartmentMembershipQueries();
      if (selectedUserId) {
        queryClient.invalidateQueries({ queryKey: userQueryKeys.admin.userDetail(selectedUserId) });
      }
    },
    onError: (error) => notifyError(extractApiErrorMessage(error, "사용자 수정에 실패했습니다.")),
  });
  const deleteUserMutation = useMutation({
    mutationFn: () => deleteUser({ userId: selectedUserId ?? 0 }),
    onSuccess: () => {
      notifySuccess("사용자를 삭제했습니다.");
      resetUserSelection();
      setUserForm(emptyUserForm);
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      invalidateDepartmentMembershipQueries();
    },
    onError: (error) => notifyError(extractApiErrorMessage(error, "사용자 삭제에 실패했습니다.")),
  });
  const addPermissionMutation = useMutation({
    mutationFn: () =>
      addUserPermission(
        { userId: selectedUserId ?? 0 },
        { permissionCode: generatedPermissionCode },
      ),
    onSuccess: () => {
      notifySuccess("사용자 권한을 추가했습니다.");
      if (selectedUserId) {
        queryClient.invalidateQueries({
          queryKey: userQueryKeys.admin.userPermissions(selectedUserId),
        });
      }
    },
    onError: (error) => notifyError(extractApiErrorMessage(error, "권한 추가에 실패했습니다.")),
  });
  const removePermissionMutation = useMutation({
    mutationFn: (permissionCode: string) =>
      removeUserPermission({ userId: selectedUserId ?? 0 }, { permissionCode }),
    onSuccess: () => {
      notifySuccess("사용자 권한을 제거했습니다.");
      if (selectedUserId) {
        queryClient.invalidateQueries({
          queryKey: userQueryKeys.admin.userPermissions(selectedUserId),
        });
      }
    },
    onError: (error) => notifyError(extractApiErrorMessage(error, "권한 제거에 실패했습니다.")),
  });

  return {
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
  };
}
