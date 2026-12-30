"use client";

import {
  HeaderActionButton,
  StatePanel,
  LoadingPanel,
  LoadingText,
  StateTitle,
  StateDescription,
  PrimaryLink,
  SummaryPanel,
  SummaryCard,
  SummaryLabel,
  SummaryValue,
  Panel,
  PanelTitleRow,
  PanelTitle,
  SearchForm,
  TabRow,
  ViewModeLabel,
  SwitchInput,
  SwitchTrack,
  SwitchThumb,
  TabButton,
  SearchInput,
  SearchButton,
  EmptyText,
  RequestList,
  PaginationRow,
  PageArrowButton,
  PageNumberButton,
  PageEllipsis,
  RequestCard,
  RequestButton,
  RequestMain,
  RequestTopRow,
  RequestDate,
  RequestTitle,
  RequestMeta,
  ChevronWrap,
  RequestDetail,
  DetailGrid,
  DetailField,
  DetailLabel,
  DetailValue,
  DetailStatusText,
  DetailBlock,
  DetailBody,
  DetailMuted,
  DetailActionRow,
  DetailLinkButton,
} from "./classRequests.styles";
import { ClassRequestComposer } from "./ClassRequestComposer";

import { useEffect, useState, type FormEvent } from "react";
import dayjs from "dayjs";
import {
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconPlus,
  IconSearch,
} from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useRequestAbsence } from "@fsd/features/lesson-requests/request-absence";
import { useRequestLessonExchange } from "@fsd/features/lesson-requests/request-lesson-exchange";
import { toast } from "react-toastify";
import {
  getCurrentUser,
  getAssignmentClassNames,
  userQueryKeys,
  type AuthSessionStatus,
  type UserResponseDto,
} from "@fsd/entities/organization/user";
import { extractApiErrorMessage } from "@fsd/shared/api";
import { AuthStatusSpinner, MobileRequestShell } from "@fsd/shared/ui";

import {
  getLessonExchangeRequestDetail,
  getLessonExchangeRequests,
  lessonExchangeQueryKeys,
} from "@fsd/entities/requests/lesson-exchange";
import {
  getAbsenceRequests,
  getAbsenceRequestDetail,
  absenceRequestQueryKeys,
} from "@fsd/entities/requests/absence-request";
import { RequestStatusBadge, formatRequestStatus } from "@fsd/shared/ui/request-status";

import {
  formatUtcToKstShortDate,
  getLessonExchangeExpiresDateForApi,
  isValidIsoDate,
} from "@fsd/shared/lib";

export type MobileRequestsSessionProps = {
  authStatus: AuthSessionStatus;
  user: UserResponseDto | null;
  refreshSession: () => Promise<void>;
  hasStoredToken: () => boolean;
};

type RequestTab = "exchange" | "absence";
type RequestViewMode = "mine" | "all";
const REQUESTS_PER_PAGE = 10;

function getRequestTime(createdAt?: string, fallbackDate?: string) {
  const time = new Date(createdAt ?? fallbackDate ?? "").getTime();
  return Number.isNaN(time) ? 0 : time;
}

function formatDetailDate(value?: string) {
  if (!value) {
    return "-";
  }

  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format("YY.MM.DD") : "-";
}

function buildPageTokens(currentPage: number, totalPages: number) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  if (currentPage <= 3) {
    return [1, 2, 3, "ellipsis", totalPages];
  }

  if (currentPage >= totalPages - 2) {
    return [1, "ellipsis", totalPages - 2, totalPages - 1, totalPages];
  }

  return [1, "ellipsis", currentPage - 1, currentPage, currentPage + 1, "ellipsis", totalPages];
}

async function getAllFilteredAbsenceRequests(pageSize: number, keyword?: string) {
  const firstPage = await getAbsenceRequests({
    mine: true,
    keyword,
    page: 0,
    size: pageSize,
  });
  const totalPages = Math.max(firstPage.totalPages ?? 1, 1);

  if (totalPages <= 1) {
    return firstPage;
  }

  const restPages = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      getAbsenceRequests({
        mine: true,
        keyword,
        page: index + 1,
        size: pageSize,
      }),
    ),
  );

  const content = [firstPage.content ?? [], ...restPages.map((page) => page.content ?? [])].flat();

  return {
    ...firstPage,
    content,
    page: 0,
    size: pageSize,
    totalElements: content.length,
    totalPages,
  };
}

function normalizeIdentity(value?: string) {
  return value?.trim().replace(/\s+/g, " ").toLowerCase() ?? "";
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

  const normalizedRequester = normalizeIdentity(requestedByName);
  const emailLocalPart =
    typeof user.email === "string" && user.email.includes("@")
      ? user.email.split("@")[0]
      : undefined;
  const candidates = [user.name, user.nickname, user.email, emailLocalPart]
    .map(normalizeIdentity)
    .filter((value) => value.length > 0);

  return candidates.some(
    (value) =>
      value === normalizedRequester ||
      normalizedRequester.includes(value) ||
      value.includes(normalizedRequester),
  );
}

export function MobileClassRequestsPage({
  authStatus: status,
  user,
  refreshSession,
  hasStoredToken: getHasStoredToken,
}: MobileRequestsSessionProps) {
  const isAuthenticated = status === "authenticated";
  const hasStoredToken = getHasStoredToken();
  const isAuthPending = status === "loading" || (status === "error" && hasStoredToken);
  const [activeTab, setActiveTab] = useState<RequestTab>("exchange");
  const [viewMode, setViewMode] = useState<RequestViewMode>("all");
  const [exchangePage, setExchangePage] = useState(1);
  const [absencePage, setAbsencePage] = useState(1);
  const [showComposer, setShowComposer] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<{ type: RequestTab; id: number } | null>(
    null,
  );
  const [searchInput, setSearchInput] = useState("");
  const [searchKeyword, setSearchKeyword] = useState("");
  const [exchangeForm, setExchangeForm] = useState({
    title: "",
    className: "",
    lessonDate: "",
    expiresOn: "",
    content: "",
  });
  const [absenceForm, setAbsenceForm] = useState({
    title: "",
    className: "",
    lessonDate: "",
    reason: "",
  });

  const currentUserQuery = useQuery({
    queryKey: [...userQueryKeys.user.me(), "class-request-mobile"],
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

  const exchangeListQueryKey = [
    ...lessonExchangeQueryKeys.list(),
    "mobile",
    viewMode,
    searchKeyword,
    exchangePage,
    REQUESTS_PER_PAGE,
  ] as const;
  const exchangeListQuery = useQuery({
    queryKey: exchangeListQueryKey,
    queryFn: () =>
      getLessonExchangeRequests({
        mine: viewMode === "mine" ? true : undefined,
        keyword: searchKeyword || undefined,
        page: exchangePage - 1,
        size: REQUESTS_PER_PAGE,
      }),
    enabled: isAuthenticated,
    retry: false,
    placeholderData: (previousData, previousQuery) => {
      if (!previousQuery) {
        return undefined;
      }

      return previousQuery.queryKey.length === exchangeListQueryKey.length &&
        previousQuery.queryKey.every(
          (value, index) =>
            index === exchangeListQueryKey.length - 2 || value === exchangeListQueryKey[index],
        )
        ? previousData
        : undefined;
    },
  });

  const exchangeMineCountQuery = useQuery({
    queryKey: [...lessonExchangeQueryKeys.list(), "mobile", "mine-count"],
    queryFn: () =>
      getLessonExchangeRequests({
        mine: true,
        page: 0,
        size: 1,
      }),
    enabled: isAuthenticated,
    retry: false,
  });

  const absenceListQueryKey = [
    ...absenceRequestQueryKeys.list(),
    "mobile",
    viewMode,
    searchKeyword,
    absencePage,
    REQUESTS_PER_PAGE,
  ] as const;
  const absenceListQuery = useQuery({
    queryKey: absenceListQueryKey,
    queryFn: () =>
      getAbsenceRequests({
        mine: viewMode === "mine" ? true : undefined,
        keyword: searchKeyword || undefined,
        page: absencePage - 1,
        size: REQUESTS_PER_PAGE,
      }),
    enabled: isAuthenticated,
    retry: false,
    placeholderData: (previousData, previousQuery) => {
      if (!previousQuery) {
        return undefined;
      }

      return previousQuery.queryKey.length === absenceListQueryKey.length &&
        previousQuery.queryKey.every(
          (value, index) =>
            index === absenceListQueryKey.length - 2 || value === absenceListQueryKey[index],
        )
        ? previousData
        : undefined;
    },
  });

  const absenceMineListQuery = useQuery({
    queryKey: [
      ...absenceRequestQueryKeys.list(),
      "mobile",
      "mine-list",
      searchKeyword,
      REQUESTS_PER_PAGE,
    ],
    queryFn: () => getAllFilteredAbsenceRequests(REQUESTS_PER_PAGE, searchKeyword || undefined),
    enabled: isAuthenticated,
    retry: false,
  });

  const exchangeDetailQuery = useQuery({
    queryKey: lessonExchangeQueryKeys.detail(
      selectedRequest?.type === "exchange" ? selectedRequest.id : 0,
    ),
    queryFn: () =>
      getLessonExchangeRequestDetail({
        requestId: selectedRequest?.id as number,
      }),
    enabled: isAuthenticated && selectedRequest?.type === "exchange",
    retry: false,
  });

  const absenceDetailQuery = useQuery({
    queryKey: absenceRequestQueryKeys.detail(
      selectedRequest?.type === "absence" ? selectedRequest.id : 0,
    ),
    queryFn: () =>
      getAbsenceRequestDetail({
        requestId: selectedRequest?.id as number,
      }),
    enabled: isAuthenticated && selectedRequest?.type === "absence",
    retry: false,
  });

  const exchangeCreateMutation = useRequestLessonExchange({
    onSuccess: (created) => {
      toast.success("수업 교환 신청서를 제출했습니다.");
      setShowComposer(false);
      setExchangeForm({
        title: "",
        className: assignmentClassNames[0] ?? "",
        lessonDate: "",
        expiresOn: "",
        content: "",
      });

      if (typeof created.id === "number") {
        setSelectedRequest({ type: "exchange", id: created.id });
        setActiveTab("exchange");
      }
    },
    onError: (error) => {
      toast.error(extractApiErrorMessage(error, "수업 교환 신청서 제출에 실패했습니다."));
    },
  });

  const absenceCreateMutation = useRequestAbsence({
    onSuccess: (created) => {
      toast.success("결강 신청서를 제출했습니다.");
      setShowComposer(false);
      setAbsenceForm({
        title: "",
        className: assignmentClassNames[0] ?? "",
        lessonDate: "",
        reason: "",
      });

      if (typeof created.id === "number") {
        setSelectedRequest({ type: "absence", id: created.id });
        setActiveTab("absence");
      }
    },
    onError: (error) => {
      toast.error(extractApiErrorMessage(error, "결강 신청서 제출에 실패했습니다."));
    },
  });

  const currentUser = currentUserQuery.data ?? user;
  const assignmentClassNames = getAssignmentClassNames(currentUser?.teacherAssignments);
  const fallbackClassName = currentUser?.classroom?.name?.trim() || "";
  const resolvedExchangeClassName =
    exchangeForm.className || assignmentClassNames[0] || fallbackClassName || "담당 반 정보 없음";
  const resolvedAbsenceClassName =
    absenceForm.className || assignmentClassNames[0] || fallbackClassName || "담당 반 정보 없음";
  const hasCurrentUserIdentity = Boolean(
    typeof currentUser?.id === "number" ||
    typeof currentUser?.name === "string" ||
    typeof currentUser?.nickname === "string" ||
    typeof currentUser?.email === "string",
  );

  const exchangeRequests = [...(exchangeListQuery.data?.content ?? [])].sort(
    (left, right) => getRequestTime(right.createdAt) - getRequestTime(left.createdAt),
  );
  const absenceRequests = [...(absenceListQuery.data?.content ?? [])].sort(
    (left, right) =>
      getRequestTime(right.createdAt, right.lessonDate) -
      getRequestTime(left.createdAt, left.lessonDate),
  );
  const myAbsenceRequests = [...(absenceMineListQuery.data?.content ?? [])]
    .filter((request) =>
      isCurrentUserRequest(request.requestedById, request.requestedByName, currentUser),
    )
    .sort(
      (left, right) =>
        getRequestTime(right.createdAt, right.lessonDate) -
        getRequestTime(left.createdAt, left.lessonDate),
    );
  const paginatedMyAbsenceRequests = myAbsenceRequests.slice(
    (absencePage - 1) * REQUESTS_PER_PAGE,
    absencePage * REQUESTS_PER_PAGE,
  );
  const activeRequests =
    activeTab === "exchange"
      ? exchangeRequests
      : viewMode === "mine"
        ? paginatedMyAbsenceRequests
        : absenceRequests;
  const exchangeDetail =
    selectedRequest?.type === "exchange" ? exchangeDetailQuery.data : undefined;
  const absenceDetail = selectedRequest?.type === "absence" ? absenceDetailQuery.data : undefined;
  const activeDetail = exchangeDetail ?? absenceDetail;
  const activeDetailLoading =
    selectedRequest?.type === "exchange"
      ? exchangeDetailQuery.isLoading
      : absenceDetailQuery.isLoading;
  const activeLoading =
    activeTab === "exchange"
      ? exchangeListQuery.isLoading
      : viewMode === "mine"
        ? absenceMineListQuery.isLoading || currentUserQuery.isLoading || !hasCurrentUserIdentity
        : absenceListQuery.isLoading;
  const currentPage = activeTab === "exchange" ? exchangePage : absencePage;
  const totalPages =
    activeTab === "exchange"
      ? Math.max(1, exchangeListQuery.data?.totalPages ?? 1)
      : viewMode === "mine"
        ? Math.max(1, Math.ceil(myAbsenceRequests.length / REQUESTS_PER_PAGE))
        : Math.max(1, absenceListQuery.data?.totalPages ?? 1);
  const pageTokens = buildPageTokens(currentPage, totalPages);

  const canSubmitExchange =
    exchangeForm.title.trim().length > 0 &&
    exchangeForm.lessonDate.length > 0 &&
    (exchangeForm.expiresOn.length === 0 ||
      (isValidIsoDate(exchangeForm.expiresOn) &&
        exchangeForm.expiresOn <= exchangeForm.lessonDate)) &&
    exchangeForm.content.trim().length > 0 &&
    !exchangeCreateMutation.isPending;
  const canSubmitAbsence =
    absenceForm.title.trim().length > 0 &&
    absenceForm.lessonDate.length > 0 &&
    absenceForm.reason.trim().length > 0 &&
    !absenceCreateMutation.isPending;

  useEffect(() => {
    const nextClassName = assignmentClassNames[0] || fallbackClassName;

    if (!nextClassName) {
      return;
    }

    setExchangeForm((current) =>
      current.className ? current : { ...current, className: nextClassName },
    );
    setAbsenceForm((current) =>
      current.className ? current : { ...current, className: nextClassName },
    );
  }, [assignmentClassNames, fallbackClassName]);

  function handleSelectRequest(type: RequestTab, id?: number) {
    if (typeof id !== "number") {
      return;
    }

    setSelectedRequest((current) =>
      current?.type === type && current.id === id ? null : { type, id },
    );
  }

  function handleExchangeLessonDateChange(value: string) {
    setExchangeForm((current) => ({
      ...current,
      lessonDate: value,
      expiresOn: value,
    }));
  }

  function submitExchange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canSubmitExchange) {
      return;
    }

    const expiresDate = getLessonExchangeExpiresDateForApi(
      exchangeForm.expiresOn,
      exchangeForm.lessonDate,
    );

    exchangeCreateMutation.mutate({
      title: exchangeForm.title.trim(),
      content: exchangeForm.content.trim(),
      lessonDate: exchangeForm.lessonDate,
      ...(expiresDate ? { expiresDate } : {}),
    });
  }

  function submitAbsence(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canSubmitAbsence) {
      return;
    }

    absenceCreateMutation.mutate({
      title: absenceForm.title.trim(),
      lessonDate: absenceForm.lessonDate,
      reason: absenceForm.reason.trim(),
    });
  }

  function handleChangeViewMode(nextMode: RequestViewMode) {
    setSelectedRequest(null);
    setViewMode(nextMode);
    setExchangePage(1);
    setAbsencePage(1);
  }

  function handleChangePage(nextPage: number) {
    const safePage = Math.min(Math.max(1, nextPage), totalPages);
    setSelectedRequest(null);

    if (activeTab === "exchange") {
      setExchangePage(safePage);
      return;
    }

    setAbsencePage(safePage);
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextKeyword = searchInput.trim();
    setSelectedRequest(null);
    setExchangePage(1);
    setAbsencePage(1);
    setSearchKeyword(nextKeyword);
  }

  const composerProps = {
    activeTab,
    assignmentClassNames,
    exchangeForm,
    setExchangeForm,
    absenceForm,
    setAbsenceForm,
    resolvedExchangeClassName,
    resolvedAbsenceClassName,
    handleExchangeLessonDateChange,
    submitExchange,
    submitAbsence,
    canSubmitExchange,
    canSubmitAbsence,
    exchangePending: exchangeCreateMutation.isPending,
    absencePending: absenceCreateMutation.isPending,
  };

  return (
    <MobileRequestShell
      backHref="/"
      title="교환 · 결강 신청"
      action={
        <HeaderActionButton
          type="button"
          onClick={() => setShowComposer((current) => !current)}
          disabled={!isAuthenticated}
        >
          <IconPlus size={18} stroke={2.1} />
          <span>{showComposer ? "닫기" : "작성"}</span>
        </HeaderActionButton>
      }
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
            교원 계정으로 로그인하면 교환/결강 신청과 진행 상태를 확인할 수 있습니다.
          </StateDescription>
          <PrimaryLink href="/login">로그인하기</PrimaryLink>
        </StatePanel>
      ) : null}

      {isAuthenticated ? (
        <>
          <SummaryPanel>
            <SummaryCard>
              <SummaryLabel>나의 교환 신청</SummaryLabel>
              <SummaryValue>
                {exchangeMineCountQuery.isLoading
                  ? "-"
                  : (exchangeMineCountQuery.data?.totalElements ?? 0)}
              </SummaryValue>
            </SummaryCard>
            <SummaryCard>
              <SummaryLabel>나의 결강 신청</SummaryLabel>
              <SummaryValue>
                {absenceMineListQuery.isLoading ||
                currentUserQuery.isLoading ||
                !hasCurrentUserIdentity
                  ? "-"
                  : myAbsenceRequests.length}
              </SummaryValue>
            </SummaryCard>
          </SummaryPanel>

          <Panel>
            <TabRow>
              <TabButton
                type="button"
                $active={activeTab === "exchange"}
                onClick={() => {
                  setSelectedRequest(null);
                  setActiveTab("exchange");
                }}
              >
                교환 신청
              </TabButton>
              <TabButton
                type="button"
                $active={activeTab === "absence"}
                onClick={() => {
                  setSelectedRequest(null);
                  setActiveTab("absence");
                }}
              >
                결강 신청
              </TabButton>
            </TabRow>
          </Panel>

          {showComposer ? <ClassRequestComposer {...composerProps} /> : null}

          <Panel>
            <PanelTitleRow>
              <PanelTitle>
                {activeTab === "exchange" ? "교환 신청 내역" : "결강 신청 내역"}
              </PanelTitle>
              <ViewModeLabel>
                <span>{viewMode === "mine" ? "나의 신청 내역" : "전체 신청 내역"}</span>
                <SwitchInput
                  type="checkbox"
                  aria-label="나의 신청 내역만 보기"
                  checked={viewMode === "mine"}
                  onChange={(event) => handleChangeViewMode(event.target.checked ? "mine" : "all")}
                />
                <SwitchTrack aria-hidden="true">
                  <SwitchThumb />
                </SwitchTrack>
              </ViewModeLabel>
            </PanelTitleRow>
            <SearchForm role="search" onSubmit={handleSearch}>
              <SearchInput
                type="search"
                placeholder="반 or 제목 or 내용 or 작성자"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
              <SearchButton type="submit" aria-label="검색">
                <IconSearch size={18} stroke={2.25} />
              </SearchButton>
            </SearchForm>

            {activeLoading ? (
              <EmptyText>신청 내역을 불러오는 중입니다.</EmptyText>
            ) : activeRequests.length === 0 ? (
              <EmptyText>
                {activeTab === "exchange"
                  ? "아직 등록된 교환 신청이 없습니다."
                  : "아직 등록된 결강 신청이 없습니다."}
              </EmptyText>
            ) : (
              <RequestList>
                {activeRequests.map((request) => {
                  const isOpen =
                    selectedRequest?.type === activeTab && selectedRequest.id === request.id;

                  return (
                    <RequestCard key={`${activeTab}-${request.id}`}>
                      <RequestButton
                        type="button"
                        $expanded={isOpen}
                        onClick={() => handleSelectRequest(activeTab, request.id)}
                      >
                        <RequestMain>
                          <RequestTopRow>
                            <RequestStatusBadge
                              label={formatRequestStatus(request.status)}
                              status={request.status}
                            />
                            <RequestDate>
                              {formatUtcToKstShortDate(request.createdAt ?? request.lessonDate)}
                            </RequestDate>
                          </RequestTopRow>
                          <RequestTitle>{request.title ?? "제목 없음"}</RequestTitle>
                          <RequestMeta>
                            {request.classroomName ? <span>{request.classroomName}</span> : null}
                            {request.requestedByName ? (
                              <span>{request.requestedByName}</span>
                            ) : null}
                            {request.lessonDate ? <strong>{request.lessonDate}</strong> : null}
                          </RequestMeta>
                        </RequestMain>
                        <ChevronWrap $expanded={isOpen}>
                          <IconChevronDown size={18} stroke={2.1} />
                        </ChevronWrap>
                      </RequestButton>

                      {isOpen ? (
                        <RequestDetail>
                          {activeDetailLoading ? (
                            <DetailMuted>상세 정보를 불러오는 중입니다.</DetailMuted>
                          ) : activeDetail ? (
                            <>
                              <DetailGrid>
                                <DetailField>
                                  <DetailLabel>상태</DetailLabel>
                                  <DetailStatusText $status={activeDetail.status}>
                                    {formatRequestStatus(activeDetail.status)}
                                  </DetailStatusText>
                                </DetailField>
                                <DetailField>
                                  <DetailLabel>수업 일자</DetailLabel>
                                  <DetailValue>
                                    {formatDetailDate(activeDetail.lessonDate)}
                                  </DetailValue>
                                </DetailField>
                                <DetailField>
                                  <DetailLabel>반 이름</DetailLabel>
                                  <DetailValue>{activeDetail.classroomName ?? "-"}</DetailValue>
                                </DetailField>
                                <DetailField>
                                  <DetailLabel>신청 일시</DetailLabel>
                                  <DetailValue>
                                    {formatDetailDate(activeDetail.createdAt)}
                                  </DetailValue>
                                </DetailField>
                                {selectedRequest?.type === "exchange" ? (
                                  <DetailField>
                                    <DetailLabel>만료일</DetailLabel>
                                    <DetailValue>
                                      {selectedRequest?.type === "exchange"
                                        ? formatDetailDate(exchangeDetail?.expiresAt)
                                        : "-"}
                                    </DetailValue>
                                  </DetailField>
                                ) : null}
                              </DetailGrid>

                              <DetailBlock>
                                <DetailLabel>
                                  {selectedRequest?.type === "exchange" ? "교환 사유" : "결강 사유"}
                                </DetailLabel>
                                <DetailBody>
                                  {selectedRequest?.type === "exchange"
                                    ? (exchangeDetail?.content ?? "-")
                                    : (absenceDetail?.reason ?? "-")}
                                </DetailBody>
                              </DetailBlock>

                              {selectedRequest?.type === "exchange" &&
                              exchangeDetail?.status === "APPROVED" &&
                              typeof exchangeDetail.id === "number" ? (
                                <DetailActionRow>
                                  <DetailLinkButton
                                    href={`/requests/class/${exchangeDetail.id}/proposals`}
                                  >
                                    {isCurrentUserRequest(
                                      exchangeDetail.requestedById,
                                      exchangeDetail.requestedByName,
                                      currentUser,
                                    )
                                      ? "교환 제안 내역"
                                      : "교환 제안하기"}
                                  </DetailLinkButton>
                                </DetailActionRow>
                              ) : null}
                            </>
                          ) : (
                            <DetailMuted>상세 정보를 불러오지 못했습니다.</DetailMuted>
                          )}
                        </RequestDetail>
                      ) : null}
                    </RequestCard>
                  );
                })}
              </RequestList>
            )}

            {!activeLoading && activeRequests.length > 0 ? (
              <PaginationRow aria-label="페이지 이동">
                <PageArrowButton
                  type="button"
                  onClick={() => handleChangePage(currentPage - 1)}
                  disabled={currentPage === 1}
                  aria-label="이전 페이지"
                >
                  <IconChevronLeft size={18} stroke={2.1} />
                </PageArrowButton>
                {pageTokens.map((token, index) =>
                  token === "ellipsis" ? (
                    <PageEllipsis key={`ellipsis-${index}`}>...</PageEllipsis>
                  ) : (
                    <PageNumberButton
                      key={`${activeTab}-${viewMode}-${token}`}
                      type="button"
                      $active={token === currentPage}
                      onClick={() => handleChangePage(token as number)}
                    >
                      {token}
                    </PageNumberButton>
                  ),
                )}
                <PageArrowButton
                  type="button"
                  onClick={() => handleChangePage(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  aria-label="다음 페이지"
                >
                  <IconChevronRight size={18} stroke={2.1} />
                </PageArrowButton>
              </PaginationRow>
            ) : null}
          </Panel>
        </>
      ) : null}
    </MobileRequestShell>
  );
}
