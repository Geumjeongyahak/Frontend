"use client";

import {
  StatePanel,
  LoadingPanel,
  LoadingText,
  StateTitle,
  StateDescription,
  Panel,
  PanelTitle,
  Form,
  FieldGroup,
  FieldLabel,
  ReadOnlyInput,
  Select,
  DateFieldRow,
  DateDisplayInput,
  HiddenNativeDateInput,
  CalendarButton,
  TextArea,
  PrimaryButton,
  EmptyText,
  DetailGrid,
  DetailField,
  DetailLabel,
  DetailValue,
  DetailStatusText,
  DetailBlock,
  DetailBody,
  ProposalList,
  ProposalCard,
  ProposalDate,
  ProposalMetaGrid,
  ProposalMetaField,
  ProposalEditForm,
  ProposalFooter,
  ProposalActionRow,
  ProposalManageActions,
  SecondaryButton,
  ManageButton,
  AcceptButton,
} from "./mobileExchangeProposals.styles";
import { useEffect, useRef, useState, type FormEvent } from "react";
import dayjs from "dayjs";
import { IconCalendarMonth } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  getCurrentUser,
  getAssignmentClassNames,
  userQueryKeys,
  type AuthSessionStatus,
  type UserResponseDto,
} from "@fsd/entities/organization/user";
import { extractApiErrorMessage } from "@fsd/shared/api";
import { openDatePicker } from "@fsd/shared/lib";
import { AuthStatusSpinner, MobileRequestShell } from "@fsd/shared/ui";
import { formatRequestStatus } from "@fsd/shared/ui/request-status";

import {
  lessonExchangeQueryKeys,
  acceptLessonExchangeProposal,
  createLessonExchangeProposal,
  getLessonExchangeProposals,
  getLessonExchangeRequestDetail,
  updateLessonExchangeProposal,
  withdrawLessonExchangeProposal,
} from "@fsd/entities/requests/lesson-exchange";
import {
  canManageExchangeProposal,
  invalidateAcceptedExchangeProposal,
  invalidateExchangeProposals,
} from "@fsd/features/lesson-requests/manage-exchange-proposal";

export type MobileRequestsSessionProps = {
  authStatus: AuthSessionStatus;
  user: UserResponseDto | null;
  refreshSession: () => Promise<void>;
  hasStoredToken: () => boolean;
};

type MobileExchangeProposalsPageProps = MobileRequestsSessionProps & {
  requestId: number;
};

function formatDetailDate(value?: string) {
  if (!value) {
    return "-";
  }

  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format("YY.MM.DD") : "-";
}

function isCurrentUserRequest(
  requestedById: number | undefined,
  requestedByName: string | undefined,
  user: {
    id?: number;
    name?: string;
    nickname?: string;
    email?: string;
  } | null,
) {
  if (!user) {
    return false;
  }

  if (typeof requestedById === "number" && typeof user.id === "number") {
    return requestedById === user.id;
  }

  if (!requestedByName) {
    return false;
  }

  return [user.name, user.nickname, user.email].some(
    (value) => typeof value === "string" && value.length > 0 && value === requestedByName,
  );
}

function getProposalTypeLabel(proposal: {
  proposalType?: string;
  proposalScope?: string;
  lessonDate?: string;
}) {
  const proposalType = proposal.proposalType?.toUpperCase();
  const proposalScope = proposal.proposalScope?.toUpperCase();

  if (proposalType === "SUBSTITUTE" || proposalType === "SUBSTITUTION") return "대체";
  if (proposalType === "EXCHANGE") return "교환";
  if (proposalScope === "SUBSTITUTE" || proposalScope === "SUBSTITUTION") return "대체";
  if (proposalScope === "EXCHANGE") return "교환";

  return proposal.lessonDate ? "교환" : "대체";
}

function toIsoDateOnly(value?: string) {
  if (!value) {
    return "";
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }

  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format("YYYY-MM-DD") : "";
}

function formatIsoDateToShort(value?: string) {
  if (!value) {
    return "";
  }

  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format("YY.MM.DD") : "";
}

export function MobileExchangeProposalsPage({
  requestId,
  authStatus: status,
  user,
  refreshSession,
  hasStoredToken: getHasStoredToken,
}: MobileExchangeProposalsPageProps) {
  const proposalLessonDateInputRef = useRef<HTMLInputElement>(null);
  const editingProposalLessonDateInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const isAuthenticated = status === "authenticated";
  const hasStoredToken = getHasStoredToken();
  const isAuthPending = status === "loading" || (status === "error" && hasStoredToken);
  const [proposalClassName, setProposalClassName] = useState("");
  const [proposalLessonDate, setProposalLessonDate] = useState("");
  const [proposalLessonDateText, setProposalLessonDateText] = useState("");
  const [proposalContent, setProposalContent] = useState("");
  const [editingProposalId, setEditingProposalId] = useState<number | null>(null);
  const [editingProposalLessonDate, setEditingProposalLessonDate] = useState("");
  const [editingProposalLessonDateText, setEditingProposalLessonDateText] = useState("");
  const [editingProposalContent, setEditingProposalContent] = useState("");

  const currentUserQuery = useQuery({
    queryKey: [...userQueryKeys.user.me(), "exchange-proposal-mobile", requestId],
    queryFn: getCurrentUser,
    enabled: isAuthenticated,
    retry: false,
    refetchOnMount: "always",
  });

  useEffect(() => {
    if (status === "error" && hasStoredToken) {
      refreshSession().catch(() => undefined);
    }
  }, [hasStoredToken, refreshSession, status]);

  const currentUser = currentUserQuery.data ?? user;
  const assignmentClassNames = getAssignmentClassNames(currentUser?.teacherAssignments);

  useEffect(() => {
    if (!proposalClassName && assignmentClassNames.length > 0) {
      setProposalClassName(assignmentClassNames[0]);
    }
  }, [assignmentClassNames, proposalClassName]);

  const requestDetailQuery = useQuery({
    queryKey: lessonExchangeQueryKeys.detail(requestId),
    queryFn: () => getLessonExchangeRequestDetail({ requestId }),
    enabled: isAuthenticated,
    retry: false,
  });

  useEffect(() => {
    if (!proposalClassName && assignmentClassNames.length === 0) {
      const fallbackClassName =
        currentUser?.classroom?.name?.trim() ||
        requestDetailQuery.data?.classroomName?.trim() ||
        "";

      if (fallbackClassName) {
        setProposalClassName(fallbackClassName);
      }
    }
  }, [
    assignmentClassNames,
    currentUser?.classroom?.name,
    proposalClassName,
    requestDetailQuery.data?.classroomName,
  ]);

  const proposalsQuery = useQuery({
    queryKey: lessonExchangeQueryKeys.proposals(requestId),
    queryFn: () => getLessonExchangeProposals({ requestId }),
    enabled: isAuthenticated,
    retry: false,
  });

  const createProposalMutation = useMutation({
    mutationFn: () => {
      const body = {
        content: proposalContent.trim(),
        ...(proposalLessonDate ? { lessonDate: proposalLessonDate } : {}),
      };

      return createLessonExchangeProposal({ requestId }, body);
    },
    onSuccess: async () => {
      await invalidateExchangeProposals(queryClient, requestId);
      setProposalLessonDate("");
      setProposalLessonDateText("");
      setProposalContent("");
      toast.success("교환 제안을 등록했습니다.");
    },
    onError: (error) => {
      toast.error(extractApiErrorMessage(error, "교환 제안 등록에 실패했습니다."));
    },
  });

  const acceptProposalMutation = useMutation({
    mutationFn: (proposalId: number) => acceptLessonExchangeProposal({ requestId, proposalId }),
    onSuccess: async () => {
      await invalidateAcceptedExchangeProposal(queryClient, requestId);
      toast.success("교환 제안을 수락했습니다.");
    },
    onError: (error) => {
      toast.error(extractApiErrorMessage(error, "교환 제안 수락에 실패했습니다."));
    },
  });

  const updateProposalMutation = useMutation({
    mutationFn: ({
      proposalId,
      lessonDate,
      content,
    }: {
      proposalId: number;
      lessonDate?: string;
      content: string;
    }) => {
      const body = {
        content,
        ...(lessonDate ? { lessonDate } : {}),
      };

      return updateLessonExchangeProposal({ requestId, proposalId }, body);
    },
    onSuccess: async () => {
      await invalidateExchangeProposals(queryClient, requestId);
      setEditingProposalId(null);
      setEditingProposalLessonDate("");
      setEditingProposalLessonDateText("");
      setEditingProposalContent("");
      toast.success("교환 제안을 수정했습니다.");
    },
    onError: (error) => {
      toast.error(extractApiErrorMessage(error, "교환 제안 수정에 실패했습니다."));
    },
  });

  const deleteProposalMutation = useMutation({
    mutationFn: (proposalId: number) => withdrawLessonExchangeProposal({ requestId, proposalId }),
    onSuccess: async () => {
      await invalidateExchangeProposals(queryClient, requestId);
      setEditingProposalId(null);
      setEditingProposalLessonDate("");
      setEditingProposalLessonDateText("");
      setEditingProposalContent("");
      toast.success("교환 제안을 삭제했습니다.");
    },
    onError: (error) => {
      toast.error(extractApiErrorMessage(error, "교환 제안 삭제에 실패했습니다."));
    },
  });

  const request = requestDetailQuery.data;
  const isRequester = isCurrentUserRequest(
    request?.requestedById,
    request?.requestedByName,
    currentUser,
  );
  const proposalClassNameFallback =
    proposalClassName ||
    assignmentClassNames[0] ||
    currentUser?.classroom?.name?.trim() ||
    request?.classroomName?.trim() ||
    "담당 반 정보 없음";
  const proposals = proposalsQuery.data ?? [];
  const canShowProposalForm = !isRequester && request?.status === "APPROVED";
  const canSubmitProposal =
    canShowProposalForm && proposalContent.trim().length > 0 && !createProposalMutation.isPending;

  function canManageProposal(proposal: { proposedById?: number; status?: string | null }) {
    return canManageExchangeProposal(isAuthenticated, currentUser?.id, proposal);
  }

  function handleProposalLessonDateChange(value: string) {
    setProposalLessonDate(value);
    setProposalLessonDateText(formatIsoDateToShort(value));
  }

  function startProposalEdit(proposal: {
    id?: number;
    lessonDate?: string;
    content?: string;
    proposedById?: number;
    status?: string | null;
  }) {
    if (!proposal.id || !canManageProposal(proposal)) {
      return;
    }

    setEditingProposalId(proposal.id);
    const lessonDate = toIsoDateOnly(proposal.lessonDate);
    setEditingProposalLessonDate(lessonDate);
    setEditingProposalLessonDateText(formatIsoDateToShort(lessonDate));
    setEditingProposalContent(proposal.content ?? "");
  }

  function cancelProposalEdit() {
    if (updateProposalMutation.isPending) {
      return;
    }

    setEditingProposalId(null);
    setEditingProposalLessonDate("");
    setEditingProposalLessonDateText("");
    setEditingProposalContent("");
  }

  function saveProposalEdit(proposalId: number) {
    const content = editingProposalContent.trim();

    if (!content) {
      toast.error("내용을 입력해 주세요.");
      return;
    }

    updateProposalMutation.mutate({
      proposalId,
      lessonDate: editingProposalLessonDate || undefined,
      content,
    });
  }

  function deleteProposal(proposalId: number) {
    if (!window.confirm("이 교환 제안을 삭제할까요?")) {
      return;
    }

    deleteProposalMutation.mutate(proposalId);
  }

  function acceptProposal(proposalId: number) {
    if (!window.confirm("이 교환 제안을 수락할까요?")) {
      return;
    }

    acceptProposalMutation.mutate(proposalId);
  }

  function submitProposal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canSubmitProposal) {
      return;
    }

    createProposalMutation.mutate();
  }

  return (
    <MobileRequestShell
      backHref="/requests/class"
      title={isRequester ? "교환 제안 내역" : "교환 제안하기"}
    >
      {isAuthPending ? (
        <LoadingPanel>
          <AuthStatusSpinner />
          <LoadingText>로그인 상태를 확인하는 중입니다.</LoadingText>
        </LoadingPanel>
      ) : null}

      {!isAuthPending && !isAuthenticated ? (
        <StatePanel>
          <StateTitle>로그인이 필요한 메뉴입니다.</StateTitle>
          <StateDescription>
            교원 계정으로 로그인하면 교환 제안을 확인할 수 있습니다.
          </StateDescription>
        </StatePanel>
      ) : null}

      {isAuthenticated ? (
        <>
          <Panel>
            <PanelTitle>{request?.title ?? "교환 신청"}</PanelTitle>
            {requestDetailQuery.isLoading ? (
              <EmptyText>교환 신청 정보를 불러오는 중입니다.</EmptyText>
            ) : request ? (
              <>
                <DetailGrid>
                  <DetailField>
                    <DetailLabel>상태</DetailLabel>
                    <DetailStatusText $status={request.status}>
                      {formatRequestStatus(request.status)}
                    </DetailStatusText>
                  </DetailField>
                  <DetailField>
                    <DetailLabel>작성자</DetailLabel>
                    <DetailValue>{request.requestedByName ?? "-"}</DetailValue>
                  </DetailField>
                  <DetailField>
                    <DetailLabel>반 이름</DetailLabel>
                    <DetailValue>{request.classroomName ?? "-"}</DetailValue>
                  </DetailField>
                  <DetailField>
                    <DetailLabel>수업 일자</DetailLabel>
                    <DetailValue>{formatDetailDate(request.lessonDate)}</DetailValue>
                  </DetailField>
                  <DetailField>
                    <DetailLabel>신청 일시</DetailLabel>
                    <DetailValue>{formatDetailDate(request.createdAt)}</DetailValue>
                  </DetailField>
                  <DetailField>
                    <DetailLabel>만료일</DetailLabel>
                    <DetailValue>{formatDetailDate(request.expiresAt)}</DetailValue>
                  </DetailField>
                </DetailGrid>
                <DetailBlock>
                  <DetailLabel>교환 신청 사유</DetailLabel>
                  <DetailBody>{request.content ?? "-"}</DetailBody>
                </DetailBlock>
              </>
            ) : (
              <EmptyText>교환 신청 정보를 불러오지 못했습니다.</EmptyText>
            )}
          </Panel>

          {canShowProposalForm ? (
            <Panel>
              <PanelTitle>교환 제안하기</PanelTitle>
              <Form onSubmit={submitProposal}>
                <FieldGroup>
                  <FieldLabel>작성자</FieldLabel>
                  <ReadOnlyInput value={currentUser?.name ?? "-"} readOnly />
                </FieldGroup>
                <FieldGroup>
                  <FieldLabel>반 이름</FieldLabel>
                  {assignmentClassNames.length > 1 ? (
                    <Select
                      value={proposalClassNameFallback}
                      onChange={(event) => setProposalClassName(event.target.value)}
                    >
                      {assignmentClassNames.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <ReadOnlyInput value={proposalClassNameFallback} readOnly />
                  )}
                </FieldGroup>
                <FieldGroup>
                  <FieldLabel htmlFor="mobile-proposal-lesson-date">수업 일자</FieldLabel>
                  <DateFieldRow>
                    <DateDisplayInput
                      id="mobile-proposal-lesson-date"
                      type="text"
                      inputMode="none"
                      placeholder="선택 안 함"
                      value={proposalLessonDateText}
                      readOnly
                      onClick={() => openDatePicker(proposalLessonDateInputRef.current)}
                    />
                    <HiddenNativeDateInput
                      ref={proposalLessonDateInputRef}
                      type="date"
                      value={proposalLessonDate}
                      onChange={(event) => handleProposalLessonDateChange(event.target.value)}
                      aria-hidden="true"
                      tabIndex={-1}
                    />
                    <CalendarButton
                      type="button"
                      aria-label="수업 일자 달력 열기"
                      onClick={() => openDatePicker(proposalLessonDateInputRef.current)}
                    >
                      <IconCalendarMonth size={18} stroke={2} />
                    </CalendarButton>
                  </DateFieldRow>
                </FieldGroup>
                <FieldGroup>
                  <FieldLabel htmlFor="mobile-proposal-content">내용</FieldLabel>
                  <TextArea
                    id="mobile-proposal-content"
                    placeholder="교환 제안 내용을 입력해 주세요."
                    value={proposalContent}
                    onChange={(event) => setProposalContent(event.target.value)}
                  />
                </FieldGroup>
                <PrimaryButton type="submit" disabled={!canSubmitProposal}>
                  {createProposalMutation.isPending ? "제출 중..." : "제출"}
                </PrimaryButton>
              </Form>
            </Panel>
          ) : null}

          <Panel>
            <PanelTitle>{isRequester ? "등록된 교환 제안" : "교환 제안 내역"}</PanelTitle>
            {proposalsQuery.isLoading ? (
              <EmptyText>교환 제안 내역을 불러오는 중입니다.</EmptyText>
            ) : proposals.length === 0 ? (
              <EmptyText>등록된 교환 제안이 없습니다.</EmptyText>
            ) : (
              <ProposalList>
                {proposals.map((proposal, index) => (
                  <ProposalCard key={proposal.id ?? `${proposal.proposedById}-${index}`}>
                    <ProposalDate>{formatDetailDate(proposal.createdAt)}</ProposalDate>
                    {editingProposalId === proposal.id ? (
                      <ProposalEditForm
                        onSubmit={(event) => {
                          event.preventDefault();

                          if (proposal.id) {
                            saveProposalEdit(proposal.id);
                          }
                        }}
                      >
                        <ProposalMetaGrid>
                          <ProposalMetaField>
                            <DetailLabel>작성자</DetailLabel>
                            <DetailValue>{proposal.proposedByName ?? "-"}</DetailValue>
                          </ProposalMetaField>
                          <ProposalMetaField>
                            <DetailLabel>반 이름</DetailLabel>
                            <DetailValue>{proposal.classroomName ?? "-"}</DetailValue>
                          </ProposalMetaField>
                        </ProposalMetaGrid>
                        <FieldGroup>
                          <FieldLabel htmlFor={`mobile-edit-proposal-date-${proposal.id}`}>
                            수업 일자
                          </FieldLabel>
                          <DateFieldRow>
                            <DateDisplayInput
                              type="text"
                              inputMode="none"
                              placeholder="선택 안 함"
                              value={editingProposalLessonDateText}
                              readOnly
                              onClick={() =>
                                openDatePicker(editingProposalLessonDateInputRef.current)
                              }
                            />
                            <HiddenNativeDateInput
                              id={`mobile-edit-proposal-date-${proposal.id}`}
                              type="date"
                              value={editingProposalLessonDate}
                              ref={editingProposalLessonDateInputRef}
                              onChange={(event) => {
                                const value = event.target.value;
                                setEditingProposalLessonDate(value);
                                setEditingProposalLessonDateText(formatIsoDateToShort(value));
                              }}
                            />
                            <CalendarButton
                              type="button"
                              aria-label="수업 일자 달력 열기"
                              onClick={() =>
                                openDatePicker(editingProposalLessonDateInputRef.current)
                              }
                            >
                              <IconCalendarMonth size={18} stroke={2} />
                            </CalendarButton>
                          </DateFieldRow>
                        </FieldGroup>
                        <FieldGroup>
                          <FieldLabel htmlFor={`mobile-edit-proposal-content-${proposal.id}`}>
                            내용
                          </FieldLabel>
                          <TextArea
                            id={`mobile-edit-proposal-content-${proposal.id}`}
                            value={editingProposalContent}
                            onChange={(event) => setEditingProposalContent(event.target.value)}
                          />
                        </FieldGroup>
                        <ProposalActionRow>
                          <PrimaryButton type="submit" disabled={updateProposalMutation.isPending}>
                            {updateProposalMutation.isPending ? "수정 중..." : "수정"}
                          </PrimaryButton>
                          <SecondaryButton
                            type="button"
                            onClick={cancelProposalEdit}
                            disabled={updateProposalMutation.isPending}
                          >
                            취소
                          </SecondaryButton>
                        </ProposalActionRow>
                      </ProposalEditForm>
                    ) : (
                      <>
                        <ProposalMetaGrid>
                          <ProposalMetaField>
                            <DetailLabel>작성자</DetailLabel>
                            <DetailValue>{proposal.proposedByName ?? "-"}</DetailValue>
                          </ProposalMetaField>
                          <ProposalMetaField>
                            <DetailLabel>반 이름</DetailLabel>
                            <DetailValue>{proposal.classroomName ?? "-"}</DetailValue>
                          </ProposalMetaField>
                          <ProposalMetaField>
                            <DetailLabel>수업 일자</DetailLabel>
                            <DetailValue>{formatDetailDate(proposal.lessonDate)}</DetailValue>
                          </ProposalMetaField>
                          <ProposalMetaField>
                            <DetailLabel>제안 유형</DetailLabel>
                            <DetailValue>{getProposalTypeLabel(proposal)}</DetailValue>
                          </ProposalMetaField>
                        </ProposalMetaGrid>
                        <DetailBlock>
                          <DetailLabel>내용</DetailLabel>
                          <DetailBody>{proposal.content ?? "-"}</DetailBody>
                        </DetailBlock>
                        {canManageProposal(proposal) || (isRequester && proposal.id) ? (
                          <ProposalFooter>
                            {canManageProposal(proposal) ? (
                              <ProposalManageActions>
                                <ManageButton
                                  type="button"
                                  $tone="edit"
                                  onClick={() => startProposalEdit(proposal)}
                                >
                                  수정
                                </ManageButton>
                                <ManageButton
                                  type="button"
                                  $tone="delete"
                                  onClick={() => proposal.id && deleteProposal(proposal.id)}
                                  disabled={deleteProposalMutation.isPending}
                                >
                                  삭제
                                </ManageButton>
                              </ProposalManageActions>
                            ) : null}
                            {isRequester &&
                            request?.status === "APPROVED" &&
                            proposal.id &&
                            (proposal.status === "ACTIVE" || proposal.status == null) ? (
                              <AcceptButton
                                type="button"
                                onClick={() => acceptProposal(proposal.id!)}
                                disabled={acceptProposalMutation.isPending}
                              >
                                {acceptProposalMutation.isPending ? "승낙 중..." : "교환 제안 승낙"}
                              </AcceptButton>
                            ) : null}
                          </ProposalFooter>
                        ) : null}
                      </>
                    )}
                  </ProposalCard>
                ))}
              </ProposalList>
            )}
          </Panel>
        </>
      ) : null}
    </MobileRequestShell>
  );
}
