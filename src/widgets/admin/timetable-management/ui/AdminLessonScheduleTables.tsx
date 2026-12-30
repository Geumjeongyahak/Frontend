"use client";

import { useEffect, useMemo, useState } from "react";
import type { SetStateAction } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { toast } from "react-toastify";
import {
  IconArrowBackUp,
  IconChevronLeft,
  IconChevronRight,
  IconSettings,
} from "@tabler/icons-react";
import {
  getClassrooms,
  classroomQueryKeys,
  getClassroomId,
  isClassroomType,
  sortClassrooms,
} from "@fsd/entities/organization/classroom";
import {
  assignSubjectTeacher,
  createSubject,
  deleteSubject,
  getSubjects,
  updateSubject,
  updateSubjectSchedule,
  filterActiveSubjects,
  getPeriodSubject,
  getSubjectsForCell,
  subjectQueryKeys,
  type SubjectDetailResponseDto,
} from "@fsd/entities/learning/subject";
import {
  getUsers,
  type UserListItemDto,
  filterAssignableTeachers,
  userQueryKeys,
} from "@fsd/entities/organization/user";
import { normalizeLessonTimeForApi } from "@fsd/entities/learning/lesson";
import {
  ButtonRow,
  DataState,
  DangerButton,
  InlineStatus,
  Label,
  SectionTitle,
  SmallButton,
  TextInput,
  DeleteConfirmDialog,
} from "@fsd/shared/ui/admin-controls";
import { extractApiErrorMessage } from "@fsd/shared/api";
import {
  formatCellSaveError,
  getPeriodSaveSteps,
  resolveCommonFields,
} from "../model/lessonScheduleCellSave";
import { formatCopyFailure } from "../lib/copyFailure";
import { getCopySourceSubjectIds } from "../lib/selectCopySubjects";
import { useCopyTimetable } from "../model/useCopyTimetable";
import { getLessonMonthRange } from "../model/getLessonMonthRange";
import { ScheduleTable } from "./AdminLessonScheduleGrid";
import {
  ScheduleCard,
  ScheduleStack,
  ScheduleContentArea,
  ScheduleHeaderRow,
  MonthNav,
  MonthLabel,
  LegendSwatch,
  IconButton,
  HeaderActions,
  PeriodChangeNotice,
  ModalBackdrop,
  ModalHeader,
  SettingsDetailHeader,
  ModalTitle,
  ModalDescription,
  ModalBody,
  ScheduleSelect,
  DateFields,
  PeriodEditorList,
  PeriodEditor,
  PeriodEditorTitle,
  TimeFields,
  ModalActions,
  LessonActionButton,
  CellModalDialog,
  ColorModalDialog,
  CopyFailureList,
  ColorSettingsList,
  ColorSettingRow,
  ColorSettingLabel,
  ColorInput,
  SettingsMenuButton,
} from "./AdminLessonScheduleStyles";
import {
  WEEKDAY_COLUMNS,
  WEEKEND_COLUMNS,
  DISPLAY_PERIODS,
  PERIOD_COLOR_STORAGE_KEY,
  DEFAULT_PERIOD_COLORS,
  type PeriodColorMap,
  type ScheduleCellSelection,
  type MonthRange,
} from "../model/lessonSchedulePresentation";

type PeriodFormState = {
  period: number;
  subjectId: number | null;
  name: string;
  startTime: string;
  endTime: string;
};

type ScheduleCellFormState = {
  teacherId: string;
  startAt: string;
  endAt: string;
  periods: PeriodFormState[];
};

function getSubjectId(subject?: SubjectDetailResponseDto) {
  return typeof subject?.id === "number" ? subject.id : null;
}

function readStoredPeriodColors() {
  if (typeof window === "undefined") return DEFAULT_PERIOD_COLORS;

  try {
    const stored = window.localStorage.getItem(PERIOD_COLOR_STORAGE_KEY);
    if (!stored) return DEFAULT_PERIOD_COLORS;

    const parsed = JSON.parse(stored) as Partial<Record<string, unknown>>;
    return DISPLAY_PERIODS.reduce<PeriodColorMap>(
      (acc, period) => {
        const value = parsed[String(period)];
        acc[period] =
          typeof value === "string" && value.trim() ? value : DEFAULT_PERIOD_COLORS[period];
        return acc;
      },
      { ...DEFAULT_PERIOD_COLORS },
    );
  } catch {
    return DEFAULT_PERIOD_COLORS;
  }
}

function getTeacherLabel(teacher: UserListItemDto) {
  return teacher.name?.trim() || teacher.nickname?.trim() || teacher.email || `교원 #${teacher.id}`;
}

function buildCellFormState(
  subjects: SubjectDetailResponseDto[],
  monthRange: MonthRange,
): ScheduleCellFormState {
  const firstSubject = subjects[0];
  const teacherId = subjects.find((subject) => typeof subject.teacherId === "number")?.teacherId;

  return {
    teacherId: teacherId ? String(teacherId) : "",
    // 과목이 없는 칸은 선택한 달 전체를 기본 기간으로 둔다
    startAt: firstSubject?.startAt ?? monthRange.from,
    endAt: firstSubject?.endAt ?? monthRange.to,
    periods: DISPLAY_PERIODS.map((period) => {
      const subject = getPeriodSubject(subjects, period);
      return {
        period,
        subjectId: getSubjectId(subject),
        name: subject?.name ?? "",
        startTime: subject?.startTime ? subject.startTime.slice(0, 5) : "",
        endTime: subject?.endTime ? subject.endTime.slice(0, 5) : "",
      };
    }),
  };
}

class CellSaveError extends Error {
  constructor(
    message: string,
    readonly createdSubjectIds: Map<number, number>,
  ) {
    super(message);
  }
}

function resolveScheduleMutationError(error: unknown) {
  return extractApiErrorMessage(error, "시간표 항목 저장에 실패했습니다.");
}

export function AdminLessonScheduleTables() {
  const queryClient = useQueryClient();
  const [monthStart, setMonthStart] = useState(() => dayjs().startOf("month"));
  const monthRange = getLessonMonthRange(monthStart.year(), monthStart.month() + 1);
  const isCurrentMonth = monthStart.isSame(dayjs(), "month");
  const [selectedCell, setSelectedCell] = useState<ScheduleCellSelection | null>(null);
  const selectedCellKey = selectedCell
    ? `${getClassroomId(selectedCell.classroom) ?? "unknown"}-${selectedCell.dayOfWeek}-${monthRange.from}`
    : "none";
  // initial: 모달을 처음 편집할 때의 값. 사용자가 실제로 바꾼 공통 필드(기간·교사)를 가려내는 기준
  const [cellFormState, setCellFormState] = useState<{
    key: string;
    form: ScheduleCellFormState | null;
    initial: ScheduleCellFormState | null;
  }>({ key: "none", form: null, initial: null });
  const [formError, setFormError] = useState<string | null>(null);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [periodColors, setPeriodColors] = useState<PeriodColorMap>(() => readStoredPeriodColors());
  const [settingsModal, setSettingsModal] = useState<"settings" | "colors" | "copy" | null>(null);
  const classroomsQuery = useQuery({
    queryKey: classroomQueryKeys.admin.classrooms(),
    queryFn: () => getClassrooms({ page: 0, size: 100 }),
  });

  const subjectsQuery = useQuery({
    queryKey: subjectQueryKeys.admin.subjects(),
    queryFn: () => getSubjects(),
  });

  const teachersQuery = useQuery({
    queryKey: userQueryKeys.admin.activeAssignableTeachers(),
    queryFn: () => getUsers({ page: 0, size: 100 }),
  });

  const classrooms = useMemo(
    () => sortClassrooms(classroomsQuery.data?.content ?? []),
    [classroomsQuery.data?.content],
  );
  const subjects = useMemo(
    () => filterActiveSubjects(Array.isArray(subjectsQuery.data) ? subjectsQuery.data : []),
    [subjectsQuery.data],
  );

  const weekdayClassrooms = classrooms.filter((classroom) => isClassroomType(classroom, "WEEKDAY"));
  const weekendClassrooms = classrooms.filter((classroom) => isClassroomType(classroom, "WEEKEND"));
  const hasClassrooms = weekdayClassrooms.length > 0 || weekendClassrooms.length > 0;
  const teachers = useMemo(
    () => filterAssignableTeachers(teachersQuery.data?.content),
    [teachersQuery.data?.content],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(PERIOD_COLOR_STORAGE_KEY, JSON.stringify(periodColors));
  }, [periodColors]);

  // 선택한 칸의 과목은 목록을 다시 불러오면 최신 값으로 바뀐다
  const selectedSubjects = selectedCell
    ? getSubjectsForCell(
        subjects,
        getClassroomId(selectedCell.classroom),
        selectedCell.dayOfWeek,
        monthRange.from,
        monthRange.to,
      )
    : [];
  const hasEditedForm = cellFormState.key === selectedCellKey && cellFormState.form != null;
  const cellForm = hasEditedForm
    ? (cellFormState.form as ScheduleCellFormState)
    : buildCellFormState(selectedSubjects, monthRange);
  const initialCellForm = hasEditedForm
    ? (cellFormState.initial as ScheduleCellFormState)
    : cellForm;
  const setCellForm = (updater: SetStateAction<ScheduleCellFormState>) => {
    setCellFormState((current) => {
      const isSameCell = current.key === selectedCellKey && current.form != null;
      const baseForm = isSameCell
        ? (current.form as ScheduleCellFormState)
        : buildCellFormState(selectedSubjects, monthRange);
      return {
        key: selectedCellKey,
        form: typeof updater === "function" ? updater(baseForm) : updater,
        initial: isSameCell ? current.initial : baseForm,
      };
    });
  };
  const discardCellForm = () => setCellFormState({ key: "none", form: null, initial: null });

  const closeModal = () => {
    setSelectedCell(null);
    setFormError(null);
    setIsResetConfirmOpen(false);
    discardCellForm();
  };

  const resetCellMutation = useMutation({
    mutationFn: async () => {
      // 같은 달에 같은 교시 과목이 여러 개(달 중간 교체)일 수 있어 칸에 걸친 과목을 모두 지운다
      const subjectIds = resettableSubjects
        .map(getSubjectId)
        .filter((subjectId): subjectId is number => typeof subjectId === "number" && subjectId > 0);

      if (subjectIds.length === 0) {
        throw new Error("초기화할 시간표 항목이 없습니다.");
      }

      const failedSubjectIds: number[] = [];

      for (const subjectId of subjectIds) {
        try {
          await deleteSubject({ subjectId });
        } catch {
          failedSubjectIds.push(subjectId);
        }
      }

      if (failedSubjectIds.length > 0) {
        throw new Error("일부 시간표 항목만 초기화되었습니다. 다시 한 번 시도해 주세요.");
      }
    },
    onSuccess: async () => {
      toast.success("시간표 항목을 초기화했습니다.");
      await queryClient.invalidateQueries({ queryKey: subjectQueryKeys.admin.subjects() });
      closeModal();
    },
    onError: async (error) => {
      await queryClient.invalidateQueries({ queryKey: subjectQueryKeys.admin.subjects() });
      setIsResetConfirmOpen(false);
      discardCellForm();
      setFormError(resolveScheduleMutationError(error));
    },
  });

  const saveCellMutation = useMutation({
    mutationFn: async () => {
      const classroomId = selectedCell ? getClassroomId(selectedCell.classroom) : null;
      if (!selectedCell || classroomId == null) throw new Error("분반을 선택해 주세요.");
      if (!cellForm.startAt) throw new Error("시작일을 선택해 주세요.");
      if (!cellForm.endAt) throw new Error("종료일을 선택해 주세요.");
      if (cellForm.startAt.localeCompare(cellForm.endAt) > 0) {
        throw new Error("시작일은 종료일보다 늦을 수 없습니다.");
      }

      const parsedTeacherId = cellForm.teacherId ? Number(cellForm.teacherId) : null;
      if (parsedTeacherId != null && (!Number.isInteger(parsedTeacherId) || parsedTeacherId <= 0)) {
        throw new Error("담당 교사를 다시 선택해 주세요.");
      }
      const teacherId = parsedTeacherId;

      for (const periodForm of cellForm.periods) {
        const name = periodForm.name.trim();
        if (!name && periodForm.subjectId != null) {
          throw new Error("기존 항목의 과목명은 비울 수 없습니다.");
        }
        if (!name) continue;
        if (!periodForm.startTime || !periodForm.endTime) {
          throw new Error(`${periodForm.period}교시 시간을 입력해 주세요.`);
        }
        if (periodForm.startTime >= periodForm.endTime) {
          throw new Error(`${periodForm.period}교시 종료 시간은 시작 시간보다 늦어야 합니다.`);
        }
      }

      // 교시마다 순서대로 저장한다. 실패하면 앞 교시는 이미 반영돼 있으므로 어디까지 저장됐는지 알린다.
      const savedPeriods: number[] = [];
      const createdSubjectIds = new Map<number, number>();
      const initialTeacherId = initialCellForm.teacherId ? Number(initialCellForm.teacherId) : null;
      for (const periodForm of cellForm.periods) {
        // 폼에 id가 없어도 다시 불러온 목록에 그 교시 과목이 있으면(앞선 저장에서 생성됐지만 id를 못 받은 경우) 생성하지 않고 수정한다
        const original =
          periodForm.subjectId != null
            ? selectedSubjects.find((subject) => getSubjectId(subject) === periodForm.subjectId)
            : getPeriodSubject(selectedSubjects, periodForm.period);
        const subjectId = getSubjectId(original);
        const common = resolveCommonFields(
          original,
          { startAt: cellForm.startAt, endAt: cellForm.endAt, teacherId },
          {
            startAt: initialCellForm.startAt,
            endAt: initialCellForm.endAt,
            teacherId: initialTeacherId,
          },
        );
        const steps = getPeriodSaveSteps(subjectId == null ? undefined : original, {
          name: periodForm.name,
          ...common,
          startTime: periodForm.startTime,
          endTime: periodForm.endTime,
        });
        if (steps.length === 0) continue;

        const name = periodForm.name.trim();
        const schedulePayload = {
          startAt: common.startAt,
          endAt: common.endAt,
          dayOfWeek: selectedCell.dayOfWeek,
          startTime: normalizeLessonTimeForApi(periodForm.startTime),
          endTime: normalizeLessonTimeForApi(periodForm.endTime),
          period: periodForm.period,
        };

        try {
          if (subjectId == null) {
            const created = await createSubject({
              classroomId,
              teacherId,
              name,
              ...schedulePayload,
            });
            if (typeof created.id === "number")
              createdSubjectIds.set(periodForm.period, created.id);
          } else {
            if (steps.includes("name")) await updateSubject({ subjectId }, { name });
            if (steps.includes("schedule")) {
              await updateSubjectSchedule({ subjectId }, schedulePayload);
            }
            if (steps.includes("teacher")) {
              await assignSubjectTeacher({ subjectId }, { teacherId: common.teacherId });
            }
          }
        } catch (error) {
          throw new CellSaveError(
            formatCellSaveError(
              savedPeriods,
              periodForm.period,
              resolveScheduleMutationError(error),
            ),
            createdSubjectIds,
          );
        }
        savedPeriods.push(periodForm.period);
      }
    },
    onSuccess: async () => {
      toast.success("시간표 항목을 저장했습니다.");
      await queryClient.invalidateQueries({ queryKey: subjectQueryKeys.admin.subjects() });
      closeModal();
    },
    onError: async (error) => {
      await queryClient.invalidateQueries({ queryKey: subjectQueryKeys.admin.subjects() });
      // 앞 교시에서 새로 만든 과목은 폼에 id를 채워 다시 저장할 때 중복 생성하지 않는다.
      // 수정된 교시는 다시 불러온 서버 값과 비교해 남은 변경만 보낸다.
      if (error instanceof CellSaveError && error.createdSubjectIds.size > 0) {
        setCellForm((current) => ({
          ...current,
          periods: current.periods.map((periodForm) => ({
            ...periodForm,
            subjectId: error.createdSubjectIds.get(periodForm.period) ?? periodForm.subjectId,
          })),
        }));
      }
      setFormError(resolveScheduleMutationError(error));
    },
  });

  const isMutating = saveCellMutation.isPending || resetCellMutation.isPending;
  const requestCloseModal = () => {
    if (!isMutating) closeModal();
  };

  const handleSaveCell = () => {
    setFormError(null);
    saveCellMutation.mutate();
  };
  const resettableSubjects = selectedSubjects;
  const hasResettableSubjects = resettableSubjects.length > 0;
  const originalPeriod = selectedSubjects[0];
  const isPeriodChanged =
    originalPeriod != null &&
    (cellForm.startAt !== originalPeriod.startAt || cellForm.endAt !== originalPeriod.endAt);
  const moveMonth = (offset: number) => setMonthStart((current) => current.add(offset, "month"));

  // 시간표 복사: 선택한 달에 걸친 과목을 새 기간으로 한 번에 복사한다 (실패하면 아무것도 저장되지 않음)
  const displayedCells = [
    ...weekdayClassrooms.flatMap((classroom) =>
      WEEKDAY_COLUMNS.map((column) => ({
        classroomId: getClassroomId(classroom),
        dayOfWeek: column.value,
      })),
    ),
    ...weekendClassrooms.flatMap((classroom) =>
      WEEKEND_COLUMNS.map((column) => ({
        classroomId: getClassroomId(classroom),
        dayOfWeek: column.value,
      })),
    ),
  ];
  const copySourceIds = getCopySourceSubjectIds(subjects, monthRange, displayedCells);
  const {
    copyTarget,
    setCopyTarget,
    copyError,
    copyFailures,
    openCopyModal,
    closeCopyModal,
    submitCopy,
    isCopyPending,
  } = useCopyTimetable(monthStart, copySourceIds, setMonthStart, setSettingsModal);

  useEffect(() => {
    if (!selectedCell && !settingsModal && !copyTarget) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (copyTarget) {
        if (!isCopyPending) closeCopyModal();
      } else if (isResetConfirmOpen) {
        if (!resetCellMutation.isPending) setIsResetConfirmOpen(false);
      } else if (selectedCell) {
        if (!isMutating) closeModal();
      } else {
        setSettingsModal(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  const backToSettingsButton = (
    <IconButton
      type="button"
      aria-label="이전"
      title="시간표 설정으로 돌아가기"
      autoFocus
      disabled={isCopyPending}
      onClick={() => {
        if (copyTarget) closeCopyModal();
        setSettingsModal("settings");
      }}
    >
      <IconArrowBackUp aria-hidden="true" />
    </IconButton>
  );

  return (
    <ScheduleCard>
      <ScheduleHeaderRow inert={settingsModal !== null || selectedCell !== null}>
        <SectionTitle>시간표</SectionTitle>
        <MonthNav aria-label="시간표 기준 월">
          <IconButton type="button" aria-label="이전 달" onClick={() => moveMonth(-1)}>
            <IconChevronLeft aria-hidden="true" />
          </IconButton>
          <MonthLabel aria-live="polite">{monthStart.format("YYYY년 M월")}</MonthLabel>
          <IconButton type="button" aria-label="다음 달" onClick={() => moveMonth(1)}>
            <IconChevronRight aria-hidden="true" />
          </IconButton>
        </MonthNav>
        <HeaderActions>
          {!isCurrentMonth && (
            <IconButton
              type="button"
              aria-label="이번 달로 돌아가기"
              title="이번 달로 돌아가기"
              onClick={() => setMonthStart(dayjs().startOf("month"))}
            >
              <IconArrowBackUp aria-hidden="true" />
            </IconButton>
          )}
          <IconButton
            type="button"
            aria-label="시간표 설정"
            title="시간표 설정"
            aria-haspopup="dialog"
            onClick={() => setSettingsModal("settings")}
          >
            <IconSettings aria-hidden="true" />
          </IconButton>
        </HeaderActions>
      </ScheduleHeaderRow>
      <ScheduleContentArea
        role="region"
        aria-label="주중·주말 시간표"
        tabIndex={0}
        inert={settingsModal !== null || selectedCell !== null}
      >
        <DataState
          isLoading={classroomsQuery.isLoading || subjectsQuery.isLoading}
          isError={classroomsQuery.isError || subjectsQuery.isError}
          isEmpty={!hasClassrooms}
          loadingLabel="시간표 불러오는 중"
          errorLabel="시간표를 불러오지 못했습니다."
          emptyLabel="주중 또는 주말 분반이 없습니다."
        >
          <ScheduleStack>
            <ScheduleTable
              title="주중 시간표"
              classrooms={weekdayClassrooms}
              subjects={subjects}
              columns={WEEKDAY_COLUMNS}
              monthRange={monthRange}
              periodColors={periodColors}
              onSelectCell={setSelectedCell}
            />
            <ScheduleTable
              title="주말 시간표"
              classrooms={weekendClassrooms}
              subjects={subjects}
              columns={WEEKEND_COLUMNS}
              monthRange={monthRange}
              periodColors={periodColors}
              onSelectCell={setSelectedCell}
            />
          </ScheduleStack>
        </DataState>
      </ScheduleContentArea>

      {selectedCell ? (
        <ModalBackdrop onMouseDown={requestCloseModal}>
          <CellModalDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="schedule-cell-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <ModalHeader>
              <div>
                <ModalTitle id="schedule-cell-modal-title">
                  {selectedCell.classroom.name ?? "분반"} {selectedCell.dayLabel}요일 시간표
                </ModalTitle>
                <ModalDescription>
                  {monthStart.format("YYYY년 M월")}에 걸친 과목을 편집합니다. 담당 교사와 기간은
                  1~3교시에 동일하게 적용됩니다.
                </ModalDescription>
              </div>
              <ButtonRow>
                <DangerButton
                  type="button"
                  disabled={!hasResettableSubjects || isMutating}
                  onClick={() => {
                    setFormError(null);
                    setIsResetConfirmOpen(true);
                  }}
                >
                  초기화
                </DangerButton>
                <SmallButton type="button" disabled={isMutating} onClick={requestCloseModal}>
                  닫기
                </SmallButton>
              </ButtonRow>
            </ModalHeader>

            <ModalBody>
              <Label>
                담당 교사
                <ScheduleSelect
                  value={cellForm.teacherId}
                  disabled={teachersQuery.isLoading || saveCellMutation.isPending}
                  onChange={(event) =>
                    setCellForm((current) => ({ ...current, teacherId: event.target.value }))
                  }
                >
                  <option value="">
                    {teachersQuery.isLoading ? "교사 목록 불러오는 중..." : "담당 교사 미배정"}
                  </option>
                  {teachers.map((teacher) =>
                    typeof teacher.id === "number" ? (
                      <option key={teacher.id} value={teacher.id}>
                        {getTeacherLabel(teacher)}
                      </option>
                    ) : null,
                  )}
                </ScheduleSelect>
              </Label>

              <DateFields>
                <Label>
                  시작일
                  <TextInput
                    type="date"
                    value={cellForm.startAt}
                    max={cellForm.endAt || undefined}
                    disabled={saveCellMutation.isPending}
                    onChange={(event) =>
                      setCellForm((current) => ({ ...current, startAt: event.target.value }))
                    }
                  />
                </Label>
                <Label>
                  종료일
                  <TextInput
                    type="date"
                    value={cellForm.endAt}
                    min={cellForm.startAt || undefined}
                    disabled={saveCellMutation.isPending}
                    onChange={(event) =>
                      setCellForm((current) => ({ ...current, endAt: event.target.value }))
                    }
                  />
                </Label>
              </DateFields>
              {isPeriodChanged ? (
                <PeriodChangeNotice role="note">
                  기간을 바꾸면 기존 기간({originalPeriod.startAt} ~ {originalPeriod.endAt})의 남은
                  수업이 지워지고 새 기간으로 다시 만들어집니다. 오늘 수업이 이미 시작됐다면
                  내일부터 반영됩니다. 다음 달 시간표는 기간을 바꾸지 말고 새로 등록하세요.
                </PeriodChangeNotice>
              ) : null}

              <PeriodEditorList>
                {cellForm.periods.map((periodForm, index) => (
                  <PeriodEditor key={periodForm.period}>
                    <PeriodEditorTitle>{periodForm.period}교시</PeriodEditorTitle>
                    <Label>
                      과목명
                      <TextInput
                        value={periodForm.name}
                        placeholder="과목명을 입력하면 항목이 저장됩니다."
                        disabled={saveCellMutation.isPending}
                        onChange={(event) =>
                          setCellForm((current) => ({
                            ...current,
                            periods: current.periods.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, name: event.target.value } : item,
                            ),
                          }))
                        }
                      />
                    </Label>
                    <TimeFields>
                      <Label>
                        시작 시간
                        <TextInput
                          type="time"
                          step={300}
                          value={periodForm.startTime}
                          disabled={saveCellMutation.isPending}
                          onChange={(event) =>
                            setCellForm((current) => ({
                              ...current,
                              periods: current.periods.map((item, itemIndex) =>
                                itemIndex === index
                                  ? { ...item, startTime: event.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </Label>
                      <Label>
                        종료 시간
                        <TextInput
                          type="time"
                          step={300}
                          value={periodForm.endTime}
                          disabled={saveCellMutation.isPending}
                          onChange={(event) =>
                            setCellForm((current) => ({
                              ...current,
                              periods: current.periods.map((item, itemIndex) =>
                                itemIndex === index
                                  ? { ...item, endTime: event.target.value }
                                  : item,
                              ),
                            }))
                          }
                        />
                      </Label>
                    </TimeFields>
                  </PeriodEditor>
                ))}
              </PeriodEditorList>
            </ModalBody>

            {formError ? <InlineStatus role="alert">{formError}</InlineStatus> : null}

            {teachersQuery.isError ? (
              <InlineStatus role="alert">교사 목록을 불러오지 못했습니다.</InlineStatus>
            ) : null}

            <ModalActions>
              <ButtonRow>
                <SmallButton type="button" disabled={isMutating} onClick={closeModal}>
                  취소
                </SmallButton>
                <LessonActionButton type="button" disabled={isMutating} onClick={handleSaveCell}>
                  {saveCellMutation.isPending ? "저장 중..." : "저장"}
                </LessonActionButton>
              </ButtonRow>
            </ModalActions>
          </CellModalDialog>
        </ModalBackdrop>
      ) : null}

      <DeleteConfirmDialog
        titleId="lesson-delete-title"
        open={isResetConfirmOpen}
        title="시간표 칸 초기화"
        message={`${selectedCell?.classroom.name ?? "분반"} ${selectedCell?.dayLabel ?? ""}요일 과목 ${resettableSubjects.length}개(${resettableSubjects
          .map(
            (subject) =>
              `${subject.period}교시 ${subject.name ?? ""} ${subject.startAt ?? ""}~${subject.endAt ?? ""}`,
          )
          .join(", ")})를 삭제합니다. 과목 기간 전체가 삭제되며 되돌릴 수 없습니다.`}
        isPending={resetCellMutation.isPending}
        onCancel={() => setIsResetConfirmOpen(false)}
        onConfirm={() => resetCellMutation.mutate()}
      />

      {settingsModal === "settings" ? (
        <ModalBackdrop onMouseDown={() => setSettingsModal(null)}>
          <ColorModalDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="schedule-settings-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <ModalHeader>
              <ModalTitle id="schedule-settings-modal-title">시간표 설정</ModalTitle>
              <SmallButton type="button" onClick={() => setSettingsModal(null)}>
                닫기
              </SmallButton>
            </ModalHeader>
            <ColorSettingsList>
              <SettingsMenuButton
                type="button"
                autoFocus
                onClick={() => setSettingsModal("colors")}
              >
                교시별 색상 설정
                <IconChevronRight size={20} aria-hidden="true" />
              </SettingsMenuButton>
              <SettingsMenuButton
                type="button"
                disabled={copySourceIds.length === 0}
                onClick={openCopyModal}
              >
                시간표 복사
                <IconChevronRight size={20} aria-hidden="true" />
              </SettingsMenuButton>
            </ColorSettingsList>
          </ColorModalDialog>
        </ModalBackdrop>
      ) : null}

      {settingsModal === "copy" && copyTarget ? (
        <ModalBackdrop onMouseDown={() => !isCopyPending && closeCopyModal()}>
          <ColorModalDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="schedule-copy-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div>
              <SettingsDetailHeader>
                <ModalTitle id="schedule-copy-modal-title">시간표 복사</ModalTitle>
                {backToSettingsButton}
              </SettingsDetailHeader>
              <ModalDescription>
                {copyTarget.sourceLabel} 시간표를 담당 교원 배정과 함께 새로운 기간으로 복사합니다.
                기존 시간표는 그대로 유지되며, 복사 대상 기간에 이미 등록된 시간표와 충돌하는 경우
                전체 복사가 취소됩니다.
              </ModalDescription>
            </div>
            <DateFields>
              <Label>
                시작일
                <TextInput
                  type="date"
                  value={copyTarget.from}
                  disabled={isCopyPending}
                  onChange={(event) => setCopyTarget({ ...copyTarget, from: event.target.value })}
                />
              </Label>
              <Label>
                종료일
                <TextInput
                  type="date"
                  value={copyTarget.to}
                  min={copyTarget.from || undefined}
                  disabled={isCopyPending}
                  onChange={(event) => setCopyTarget({ ...copyTarget, to: event.target.value })}
                />
              </Label>
            </DateFields>
            {copyError ? (
              <InlineStatus role="alert">
                {copyError}
                {copyFailures.length > 0 ? (
                  <CopyFailureList>
                    {copyFailures.map((failure) => (
                      <li key={failure.sourceSubjectId}>{formatCopyFailure(failure)}</li>
                    ))}
                  </CopyFailureList>
                ) : null}
              </InlineStatus>
            ) : null}
            <ModalActions>
              <ButtonRow>
                <SmallButton type="button" disabled={isCopyPending} onClick={closeCopyModal}>
                  취소
                </SmallButton>
                <LessonActionButton type="button" disabled={isCopyPending} onClick={submitCopy}>
                  {isCopyPending ? "복사 중..." : "복사"}
                </LessonActionButton>
              </ButtonRow>
            </ModalActions>
          </ColorModalDialog>
        </ModalBackdrop>
      ) : null}

      {settingsModal === "colors" ? (
        <ModalBackdrop onMouseDown={() => setSettingsModal(null)}>
          <ColorModalDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="period-color-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div>
              <SettingsDetailHeader>
                <ModalTitle id="period-color-modal-title">교시별 색상 설정</ModalTitle>
                {backToSettingsButton}
              </SettingsDetailHeader>
              <ModalDescription>설정한 색상은 시간표 과목 배지에 적용됩니다.</ModalDescription>
            </div>
            <ColorSettingsList>
              {DISPLAY_PERIODS.map((period) => (
                <ColorSettingRow key={period}>
                  <ColorSettingLabel>
                    <LegendSwatch $color={periodColors[period]} />
                    {period}교시
                  </ColorSettingLabel>
                  <ColorInput
                    type="color"
                    value={periodColors[period]}
                    aria-label={`${period}교시 색상`}
                    onChange={(event) =>
                      setPeriodColors((current) => ({
                        ...current,
                        [period]: event.target.value,
                      }))
                    }
                  />
                </ColorSettingRow>
              ))}
            </ColorSettingsList>
            <ModalActions>
              <ButtonRow>
                <SmallButton type="button" onClick={() => setPeriodColors(DEFAULT_PERIOD_COLORS)}>
                  기본값
                </SmallButton>
                <LessonActionButton type="button" onClick={() => setSettingsModal(null)}>
                  적용
                </LessonActionButton>
              </ButtonRow>
            </ModalActions>
          </ColorModalDialog>
        </ModalBackdrop>
      ) : null}
    </ScheduleCard>
  );
}
