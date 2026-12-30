"use client";

import { useMemo, useState } from "react";
import { isAxiosError } from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createClassroom,
  deleteClassroom,
  getClassroomDetail,
  getClassrooms,
  updateClassroom,
  classroomQueryKeys,
  type ClassroomListItemDto,
} from "@fsd/entities/organization/classroom";
import {
  createStudent,
  addStudentToClassroom,
  removeStudentFromClassroom,
  getStudents,
  updateStudent,
  studentQueryKeys,
} from "@fsd/entities/organization/student";
import type { UserResponseDto } from "@fsd/entities/organization/user";
import { extractApiErrorMessage } from "@fsd/shared/api";
import type { ClassroomFormState, StudentCreateFormState } from "./formTypes";

type Options = {
  enabled: boolean;
  user: UserResponseDto | null;
  notifySuccess: (message: string) => void;
  notifyError: (message: string) => void;
};

const emptyClassroomForm: ClassroomFormState = {
  name: "",
  type: "WEEKDAY",
  description: "",
};

const emptyStudentCreateForm: StudentCreateFormState = {
  name: "",
  phoneNumber: "",
  description: "",
};

function mapStudentCreateFormToPayload(form: StudentCreateFormState, classroomId: number) {
  return {
    name: form.name.trim(),
    phoneNumber: form.phoneNumber.trim() || undefined,
    description: form.description.trim() || undefined,
    classroomIds: [classroomId],
  };
}

export function useAdminClassroomManagement({
  enabled: hasAdminAccess,
  user,
  notifySuccess,
  notifyError,
}: Options) {
  const queryClient = useQueryClient();
  const studentPermissions = user?.permissions?.map(
    (permission) => permission.permissionCode ?? permission.code,
  );
  const canRegisterStudent =
    user?.role === "ADMIN" || !!studentPermissions?.includes("student:write:*");
  const canManageStudentMembership =
    user?.role === "ADMIN" || !!studentPermissions?.includes("student:manage:*");
  const [studentSearch, setStudentSearch] = useState<string | null>(null);
  const [selectedClassroomId, setSelectedClassroomId] = useState<number | null>(null);
  const [classroomSearch, setClassroomSearch] = useState("");
  const [classroomForm, setClassroomForm] = useState<ClassroomFormState>(emptyClassroomForm);
  const [studentCreateForm, setStudentCreateForm] =
    useState<StudentCreateFormState>(emptyStudentCreateForm);
  const [isClassroomEditing, setIsClassroomEditing] = useState(false);
  const [isClassroomCreateModalOpen, setIsClassroomCreateModalOpen] = useState(false);
  const [isClassroomDeleteConfirmOpen, setIsClassroomDeleteConfirmOpen] = useState(false);
  const [isStudentCreateModalOpen, setIsStudentCreateModalOpen] = useState(false);
  const classroomsQuery = useQuery({
    queryKey: classroomQueryKeys.admin.classrooms(),
    queryFn: () => getClassrooms({ page: 0, size: 100 }),
    enabled: hasAdminAccess,
    placeholderData: (previousData) => previousData,
  });
  const classroomDetailQuery = useQuery({
    queryKey: selectedClassroomId
      ? classroomQueryKeys.admin.classroomDetail(selectedClassroomId)
      : ["admin", "classrooms", "detail", "none"],
    queryFn: () => getClassroomDetail({ id: selectedClassroomId ?? 0 }),
    enabled: hasAdminAccess && selectedClassroomId !== null,
  });
  const classroomStudentsQuery = useQuery({
    queryKey:
      selectedClassroomId !== null
        ? studentQueryKeys.list({ classroomId: selectedClassroomId })
        : ["students", "list", "classroom", "none"],
    queryFn: () => getStudents({ classroomId: selectedClassroomId ?? 0 }),
    enabled: hasAdminAccess && selectedClassroomId !== null,
  });
  const classrooms = useMemo(
    () => classroomsQuery.data?.content ?? [],
    [classroomsQuery.data?.content],
  );
  const filteredClassrooms = useMemo(() => {
    const keyword = classroomSearch.trim().toLowerCase();
    const searchedClassrooms = keyword
      ? classrooms.filter((item) =>
          [item.id ? String(item.id) : "", item.name, item.type, item.description].some((value) =>
            value?.toLowerCase().includes(keyword),
          ),
        )
      : classrooms;

    return [...searchedClassrooms].sort((first, second) => {
      const firstId = typeof first.id === "number" ? first.id : Number.NEGATIVE_INFINITY;
      const secondId = typeof second.id === "number" ? second.id : Number.NEGATIVE_INFINITY;

      return firstId - secondId;
    });
  }, [classroomSearch, classrooms]);
  function selectClassroom(item: ClassroomListItemDto) {
    if (!item.id) {
      return;
    }
    setSelectedClassroomId(item.id);
    setIsClassroomEditing(false);
    setIsClassroomDeleteConfirmOpen(false);
    setIsStudentCreateModalOpen(false);
    setStudentSearch(null);
    setStudentCreateForm(emptyStudentCreateForm);
    setClassroomForm({
      name: item.name ?? "",
      type: item.type ?? "WEEKDAY",
      description: item.description ?? "",
    });
  }

  const createClassroomMutation = useMutation({
    mutationFn: () => createClassroom(classroomForm),
    onSuccess: () => {
      notifySuccess("분반을 생성했습니다.");
      setIsClassroomCreateModalOpen(false);
      setClassroomForm(emptyClassroomForm);
      queryClient.invalidateQueries({ queryKey: classroomQueryKeys.admin.classrooms() });
    },
    onError: (error) => notifyError(extractApiErrorMessage(error, "분반 생성에 실패했습니다.")),
  });
  const updateClassroomMutation = useMutation({
    mutationFn: () => updateClassroom({ id: selectedClassroomId ?? 0 }, classroomForm),
    onSuccess: () => {
      notifySuccess("분반을 수정했습니다.");
      setIsClassroomEditing(false);
      queryClient.invalidateQueries({ queryKey: classroomQueryKeys.admin.classrooms() });
      if (selectedClassroomId) {
        queryClient.invalidateQueries({
          queryKey: classroomQueryKeys.admin.classroomDetail(selectedClassroomId),
        });
      }
    },
    onError: (error) => notifyError(extractApiErrorMessage(error, "분반 수정에 실패했습니다.")),
  });
  const deleteClassroomMutation = useMutation({
    mutationFn: () => deleteClassroom({ id: selectedClassroomId ?? 0 }),
    onSuccess: () => {
      notifySuccess("분반을 삭제했습니다.");
      setSelectedClassroomId(null);
      setIsClassroomEditing(false);
      setIsClassroomDeleteConfirmOpen(false);
      setClassroomForm(emptyClassroomForm);
      queryClient.invalidateQueries({ queryKey: classroomQueryKeys.admin.classrooms() });
    },
    onError: (error) => notifyError(extractApiErrorMessage(error, "분반 삭제에 실패했습니다.")),
  });
  const createStudentMutation = useMutation({
    mutationFn: () => {
      const classroomId = selectedClassroomId ?? 0;
      return createStudent(mapStudentCreateFormToPayload(studentCreateForm, classroomId));
    },
    onSuccess: () => {
      notifySuccess("학생을 등록했습니다.");
      setIsStudentCreateModalOpen(false);
      setStudentCreateForm(emptyStudentCreateForm);
      return queryClient.invalidateQueries({ queryKey: studentQueryKeys.list() });
    },
    onError: async (error) => {
      if (isAxiosError(error) && error.response?.data?.code === "BIZ-04-001") {
        notifyError("같은 이름과 연락처로 등록된 학생이 있습니다. 기존 학생을 확인해 주세요.");
        await queryClient.invalidateQueries({
          queryKey: studentQueryKeys.list(),
          refetchType: "none",
        });
        setStudentSearch(studentCreateForm.name.trim());
        setIsStudentCreateModalOpen(false);
        return;
      }
      notifyError(extractApiErrorMessage(error, "학생 등록에 실패했습니다."));
    },
  });
  const addStudentMembership = useMutation({
    mutationFn: addStudentToClassroom,
    onSuccess: async () => {
      notifySuccess("현재 분반에 학생을 추가했습니다.");
      setStudentSearch(null);
      await queryClient.invalidateQueries({ queryKey: studentQueryKeys.list() });
    },
    onError: (error) =>
      notifyError(extractApiErrorMessage(error, "분반 소속 추가에 실패했습니다.")),
  });
  const removeStudentMembership = useMutation({
    mutationFn: removeStudentFromClassroom,
    onSuccess: async () => {
      notifySuccess("분반 소속을 해제했습니다.");
      await queryClient.invalidateQueries({ queryKey: studentQueryKeys.list() });
    },
    onError: async (error) => {
      if (isAxiosError(error) && error.response?.data?.code === "RES-04-002") {
        notifyError("이미 해제되었거나 소속되지 않은 학생입니다");
        await queryClient.invalidateQueries({ queryKey: studentQueryKeys.list() });
        return;
      }
      notifyError(extractApiErrorMessage(error, "분반 소속 해제에 실패했습니다."));
    },
  });
  const updateStudentMutation = useMutation({
    mutationFn: (payload: { studentId: number; form: StudentCreateFormState }) =>
      updateStudent(
        { studentId: payload.studentId },
        {
          name: payload.form.name.trim(),
          phoneNumber: payload.form.phoneNumber.trim(),
          description: payload.form.description.trim(),
        },
      ),
    onSuccess: () => {
      notifySuccess("학생 정보를 수정했습니다.");
      return queryClient.invalidateQueries({ queryKey: studentQueryKeys.list() });
    },
    onError: (error) => notifyError(extractApiErrorMessage(error, "학생 수정에 실패했습니다.")),
  });

  function resetClassroomSelection() {
    setSelectedClassroomId(null);
    setIsClassroomEditing(false);
    setIsClassroomDeleteConfirmOpen(false);
    setIsStudentCreateModalOpen(false);
    setStudentSearch(null);
    setStudentCreateForm(emptyStudentCreateForm);
  }

  return {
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
  };
}
