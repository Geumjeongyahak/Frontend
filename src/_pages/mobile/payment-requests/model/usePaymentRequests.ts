import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { buildPurchaseReport } from "@fsd/features/purchasing/report-purchase";
import {
  uploadReceiptFiles,
  updatePurchaseReceipts,
} from "@fsd/features/purchasing/submit-receipts";
import { getClassrooms, classroomQueryKeys } from "@fsd/entities/organization/classroom";
import { getVendors, vendorQueryKeys } from "@fsd/entities/vendor";
import type { AuthSessionStatus, UserResponseDto } from "@fsd/entities/organization/user";
import {
  createPurchaseRequest,
  getPurchaseRequestDetail,
  getPurchaseRequests,
  reportPurchase,
  purchaseRequestQueryKeys,
  type CreatePurchaseRequestDto,
  type PaymentType,
  type PurchaseRequestItemDto,
  type PurchaseRequestItemResponseDto,
  type PurchaseRequestResponseDto,
} from "@fsd/entities/requests/purchase-request";
import { extractApiErrorMessage } from "@fsd/shared/api";
import { buildPurchaseRequestContent } from "./buildPurchaseRequestContent";

export type MobilePaymentRequestsSessionProps = {
  authStatus: AuthSessionStatus;
  user: UserResponseDto | null;
  refreshSession: () => Promise<void>;
  hasStoredToken: () => boolean;
};

type FinanceItemForm = {
  id: number;
  name: string;
  quantity: string;
  reason: string;
  paymentType: PaymentType;
};

type RequestViewMode = "mine" | "all";

type ReportItem = {
  itemId: number;
  vendorId: string;
  name: string;
  price: string;
  receiptFile: File | null;
  receiptFileName: string;
  receiptFileId?: string;
  receiptFileUrl?: string;
};

type VendorBalanceItem = {
  id?: number;
  name: string;
  balance?: number;
};

const fallbackVendorNames = ["예소디자인", "목민서관", "지성문구", "마트"] as const;

const initialItem: FinanceItemForm = {
  id: 1,
  name: "",
  quantity: "1",
  reason: "",
  paymentType: "ACTUAL",
};
const REQUESTS_PER_PAGE = 10;

function getRequestTime(createdAt?: string) {
  if (!createdAt) return 0;

  const time = new Date(createdAt).getTime();
  return Number.isNaN(time) ? 0 : time;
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

function getReceiptName(receipt: {
  fileName?: string;
  originalName?: string;
  ext?: string;
  fileId?: string;
  receiptFileId?: string;
}) {
  if (receipt.fileName) {
    return receipt.fileName;
  }

  if (!receipt.originalName) {
    return receipt.fileId ?? receipt.receiptFileId ?? "영수증";
  }

  return receipt.ext && !receipt.originalName.endsWith(`.${receipt.ext}`)
    ? `${receipt.originalName}.${receipt.ext}`
    : receipt.originalName;
}

function findPurchaseItemForTransaction(
  transactionItemNames?: string[],
  items?: PurchaseRequestItemResponseDto[],
) {
  return items?.find((item) => {
    if (!item.name) {
      return false;
    }

    return transactionItemNames?.some((name) => name.trim() === item.name);
  });
}

function mapPurchaseItemsToReportItems(purchase?: PurchaseRequestResponseDto): ReportItem[] {
  if (purchase?.transactions?.length) {
    return purchase.transactions.map((transaction, index) => {
      const item = findPurchaseItemForTransaction(transaction.itemNames, purchase.items);

      return {
        itemId: transaction.id ?? item?.id ?? index + 1,
        vendorId: typeof transaction.vendorId === "number" ? String(transaction.vendorId) : "",
        name: transaction.itemNames?.join(", ") || item?.name || "",
        price: typeof transaction.amount === "number" ? String(transaction.amount) : "",
        receiptFile: null,
        receiptFileName:
          transaction.receiptFileId || transaction.receiptFileUrl
            ? getReceiptName({ receiptFileId: transaction.receiptFileId })
            : "",
        receiptFileId: transaction.receiptFileId,
        receiptFileUrl: transaction.receiptFileUrl,
      };
    });
  }

  return (purchase?.items ?? [])
    .filter((item) => typeof item.id === "number")
    .map((item) => ({
      itemId: item.id ?? 0,
      vendorId: "",
      name: item.name ?? "",
      price: "",
      receiptFile: null,
      receiptFileName: "",
    }));
}

export function usePaymentRequests({
  authStatus,
  user,
  refreshSession,
  hasStoredToken,
}: MobilePaymentRequestsSessionProps) {
  const queryClient = useQueryClient();
  const status = authStatus;
  const isAuthenticated = status === "authenticated";
  const hasToken = hasStoredToken();
  const isAuthPending = status === "loading" || (status === "error" && hasToken);
  const [showComposer, setShowComposer] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [affiliationValue, setAffiliationValue] = useState("");
  const [items, setItems] = useState<FinanceItemForm[]>([initialItem]);
  const [reportItems, setReportItems] = useState<ReportItem[]>([]);
  const [isReportEditing, setIsReportEditing] = useState(false);
  const [viewMode, setViewMode] = useState<RequestViewMode>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [searchKeyword, setSearchKeyword] = useState("");

  const purchaseListParams = {
    mine: viewMode === "mine" ? true : undefined,
    keyword: searchKeyword.trim() || undefined,
    page: currentPage - 1,
    size: REQUESTS_PER_PAGE,
  };

  const purchaseListQueryKey = [...purchaseRequestQueryKeys.list(purchaseListParams), "mobile"];
  const purchaseListQuery = useQuery({
    queryKey: purchaseListQueryKey,
    queryFn: () => getPurchaseRequests(purchaseListParams),
    placeholderData: (previousData, previousQuery) => {
      if (!previousQuery) {
        return undefined;
      }

      const previousParams = previousQuery.queryKey[1];

      return previousQuery.queryKey.length === purchaseListQueryKey.length &&
        previousQuery.queryKey[0] === purchaseListQueryKey[0] &&
        previousQuery.queryKey[2] === purchaseListQueryKey[2] &&
        typeof previousParams === "object" &&
        previousParams !== null &&
        "mine" in previousParams &&
        "keyword" in previousParams &&
        "page" in previousParams &&
        "size" in previousParams &&
        Object.keys(previousParams).length === Object.keys(purchaseListParams).length &&
        previousParams.mine === purchaseListParams.mine &&
        previousParams.keyword === purchaseListParams.keyword &&
        previousParams.size === purchaseListParams.size
        ? previousData
        : undefined;
    },
    enabled: isAuthenticated,
    retry: false,
  });

  const myPurchaseCountQuery = useQuery({
    queryKey: [
      ...purchaseRequestQueryKeys.list({ mine: true, page: 0, size: 1 }),
      "mobile",
      "mine-count",
    ],
    queryFn: () =>
      getPurchaseRequests({
        mine: true,
        page: 0,
        size: 1,
      }),
    enabled: isAuthenticated,
    retry: false,
  });

  const purchaseDetailQuery = useQuery({
    queryKey: purchaseRequestQueryKeys.detail(selectedRequestId ?? 0),
    queryFn: () => getPurchaseRequestDetail({ requestId: selectedRequestId as number }),
    enabled: isAuthenticated && typeof selectedRequestId === "number",
    retry: false,
  });

  const classroomsQuery = useQuery({
    queryKey: [...classroomQueryKeys.list(), "payment-mobile"],
    queryFn: () => getClassrooms({ page: 0, size: 100 }),
    enabled: isAuthenticated,
    retry: false,
  });

  const vendorsQuery = useQuery({
    queryKey: [...vendorQueryKeys.list(), "payment-mobile"],
    queryFn: () => getVendors(),
    enabled: isAuthenticated,
    retry: false,
  });

  const createMutation = useMutation({
    mutationFn: (body: CreatePurchaseRequestDto) => createPurchaseRequest(body),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({
        queryKey: purchaseRequestQueryKeys.list(),
      });
      toast.success("결제 신청서를 제출했습니다.");
      setShowComposer(false);
      setTitle("");
      setAffiliationValue("");
      setItems([initialItem]);
      setCurrentPage(1);

      if (typeof created.id === "number") {
        setSelectedRequestId(created.id);
      }
    },
    onError: (error) => {
      toast.error(extractApiErrorMessage(error, "결제 신청서 제출에 실패했습니다."));
    },
  });

  const reportMutation = useMutation({
    mutationFn: async () => {
      const activeDetail = purchaseDetailQuery.data;
      const activeReportItems = reportItems.length ? reportItems : initialReportItems;

      if (!activeDetail || !selectedRequestId) {
        throw new Error("보고할 결제 신청 상세가 없습니다.");
      }

      const uploadedReceiptIds = await uploadReceiptFiles(
        activeReportItems.map((item) => item.receiptFile),
        "mobile",
      );

      const body = buildPurchaseReport({
        source: "mobile",
        items: activeReportItems,
        uploadedReceiptIds,
      });

      if (activeDetail.status === "PURCHASED") {
        return updatePurchaseReceipts({ requestId: selectedRequestId, body, isAdmin: false });
      }

      return reportPurchase({ requestId: selectedRequestId }, body);
    },
    onSuccess: async () => {
      setIsReportEditing(false);
      setReportItems([]);
      await queryClient.invalidateQueries({
        queryKey: purchaseRequestQueryKeys.detail(selectedRequestId ?? 0),
      });
      await queryClient.invalidateQueries({
        queryKey: purchaseRequestQueryKeys.list(),
      });
      await queryClient.invalidateQueries({
        queryKey: vendorQueryKeys.list(),
      });
      toast.success("구매 보고를 저장했습니다.");
    },
    onError: (error) => {
      toast.error(extractApiErrorMessage(error, "구매 보고 저장에 실패했습니다."));
    },
  });

  useEffect(() => {
    if (status === "error" && hasToken) {
      refreshSession().catch(() => undefined);
    }
  }, [hasToken, refreshSession, status]);

  const requests = [...(purchaseListQuery.data?.content ?? [])].sort(
    (left, right) => getRequestTime(right.createdAt) - getRequestTime(left.createdAt),
  );
  const totalPages = Math.max(1, purchaseListQuery.data?.totalPages ?? 1);
  const pageTokens = buildPageTokens(currentPage, totalPages);
  const classrooms = classroomsQuery.data?.content ?? [];
  const affiliationOptions = classrooms
    .filter((classroom) => typeof classroom.id === "number")
    .map((classroom) => ({
      id: classroom.id as number,
      label: classroom.name ?? `반 ${classroom.id}`,
      value: `classroom:${classroom.id}`,
    }));
  const selectedAffiliation = affiliationOptions.find(
    (option) => option.value === affiliationValue,
  );
  const vendorBalances: VendorBalanceItem[] =
    vendorsQuery.data?.length && vendorsQuery.data.length > 0
      ? vendorsQuery.data.map((vendor) => ({
          id: vendor.id,
          name: vendor.name ?? "-",
          balance: vendor.balance,
        }))
      : fallbackVendorNames.map((name) => ({ id: undefined, name, balance: undefined }));
  const vendorOptions = vendorBalances
    .filter((vendor) => typeof vendor.id === "number" && vendor.name !== "-")
    .map((vendor) => ({
      id: vendor.id as number,
      name: vendor.name,
    }));
  const initialReportItems = mapPurchaseItemsToReportItems(purchaseDetailQuery.data);
  const activeReportItems = reportItems.length ? reportItems : initialReportItems;
  const canSubmitReport =
    isReportEditing &&
    activeReportItems.length > 0 &&
    activeReportItems.every(
      (item) =>
        Number.isInteger(Number(item.vendorId)) &&
        item.name.trim().length > 0 &&
        item.price.trim().length > 0 &&
        Number.isFinite(Number(item.price)) &&
        Number(item.price) >= 1,
    ) &&
    !reportMutation.isPending;

  const normalizedItems: PurchaseRequestItemDto[] = items
    .map((item) => ({
      name: item.name.trim(),
      quantity: item.quantity.trim().length > 0 ? Number(item.quantity) : Number.NaN,
      reason: item.reason.trim() || undefined,
      paymentType: "ACTUAL" as PaymentType,
    }))
    .filter((item) => item.name.length > 0);

  const canSubmit =
    title.trim().length > 0 &&
    Boolean(selectedAffiliation) &&
    normalizedItems.length > 0 &&
    !normalizedItems.some(
      (item) =>
        !Number.isInteger(item.quantity) || Number.isNaN(item.quantity) || item.quantity < 1,
    ) &&
    !createMutation.isPending;

  const applicantName = user?.name ?? user?.nickname ?? user?.email ?? "교원";

  function updateItem(itemId: number, patch: Partial<FinanceItemForm>) {
    setItems((current) =>
      current.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    );
  }

  function addItem() {
    setItems((current) => [
      ...current,
      { ...initialItem, id: Math.max(...current.map((item) => item.id)) + 1 },
    ]);
  }

  function removeItem(itemId: number) {
    setItems((current) => {
      if (current.length <= 1) {
        return [{ ...initialItem, id: current[0]?.id ?? 1 }];
      }

      return current.filter((item) => item.id !== itemId);
    });
  }

  function handleSelectRequest(requestId?: number) {
    if (typeof requestId !== "number") {
      return;
    }

    setIsReportEditing(false);
    setReportItems([]);
    setSelectedRequestId((current) => (current === requestId ? null : requestId));
  }

  function handleChangeViewMode(nextMode: RequestViewMode) {
    setSelectedRequestId(null);
    setViewMode(nextMode);
    setCurrentPage(1);
  }

  function handleChangePage(nextPage: number) {
    const safePage = Math.min(Math.max(1, nextPage), totalPages);
    setSelectedRequestId(null);
    setCurrentPage(safePage);
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSelectedRequestId(null);
    setCurrentPage(1);
    setSearchKeyword(searchInput.trim());
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canSubmit || !selectedAffiliation) {
      return;
    }

    createMutation.mutate({
      title: title.trim(),
      content: buildPurchaseRequestContent({
        classroomName: selectedAffiliation.label,
        applicantName,
        items: normalizedItems,
      }),
      paymentType: normalizedItems[0]?.paymentType ?? "ACTUAL",
      classroomId: selectedAffiliation.id,
      items: normalizedItems.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        reason: item.reason,
        paymentType: item.paymentType,
      })),
    });
  }

  function startReportEditing() {
    setReportItems(mapPurchaseItemsToReportItems(purchaseDetailQuery.data));
    setIsReportEditing(true);
  }

  function cancelReportEditing() {
    setReportItems([]);
    setIsReportEditing(false);
  }

  function updateReportItem(
    itemId: number,
    patch: Partial<{
      vendorId: string;
      name: string;
      price: string;
      receiptFile: File | null;
      receiptFileName: string;
      receiptFileId: string;
      receiptFileUrl: string;
    }>,
  ) {
    setReportItems((current) =>
      (current.length ? current : initialReportItems).map((item) =>
        item.itemId === itemId ? { ...item, ...patch } : item,
      ),
    );
  }

  function handleReceiptChange(itemId: number, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    updateReportItem(itemId, {
      receiptFile: file,
      receiptFileName: file?.name ?? "",
    });
  }

  function handleReportSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canSubmitReport) {
      return;
    }

    reportMutation.mutate();
  }

  return {
    myPurchaseCountQuery,
    purchaseListQuery,
    purchaseDetailQuery,
    showComposer,
    setShowComposer,
    selectedRequestId,
    title,
    setTitle,
    affiliationValue,
    setAffiliationValue,
    items,
    isReportEditing,
    viewMode,
    currentPage,
    searchInput,
    setSearchInput,
    isAuthenticated,
    isAuthPending,
    requests,
    totalPages,
    pageTokens,
    affiliationOptions,
    vendorBalances,
    vendorOptions,
    activeReportItems,
    canSubmitReport,
    canSubmit,
    applicantName,
    createMutation,
    reportMutation,
    updateItem,
    addItem,
    removeItem,
    handleSelectRequest,
    handleChangeViewMode,
    handleChangePage,
    handleSearch,
    handleSubmit,
    startReportEditing,
    cancelReportEditing,
    updateReportItem,
    handleReceiptChange,
    handleReportSubmit,
  };
}
