"use client";

import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  approveAdminPurchaseRequest,
  deleteAdminPurchaseRequest,
  getAdminPurchaseRequestDetail,
  getAllPurchaseRequests,
  purchaseRequestQueryKeys,
  rejectAdminPurchaseRequest,
  type PurchaseRequestStatus,
} from "@fsd/entities/requests/purchase-request";
import {
  createVendor,
  getVendors,
  vendorQueryKeys,
  type CreateVendorRequestDto,
} from "@fsd/entities/vendor";
import { extractApiErrorMessage } from "@fsd/shared/api";
import { confirmWithVendorBalance } from "./confirmWithVendorBalance";

type Options = {
  enabled: boolean;
  invalidateDashboard: () => void;
  notifySuccess: (message: string) => void;
  notifyError: (message: string) => void;
};

export function useAdminPurchases({
  enabled,
  invalidateDashboard,
  notifySuccess,
  notifyError,
}: Options) {
  const queryClient = useQueryClient();
  const [selectedPurchaseId, setSelectedPurchaseId] = useState<number | null>(null);
  const [purchaseSearch, setPurchaseSearch] = useState("");
  const [purchasePage, setPurchasePage] = useState(1);
  const [purchaseStatus, setPurchaseStatus] = useState<PurchaseRequestStatus | "">("");
  const [reviewNote, setReviewNote] = useState("");
  const [isVendorCreateModalOpen, setIsVendorCreateModalOpen] = useState(false);
  const [vendorForm, setVendorForm] = useState({ name: "", description: "" });
  const vendorFormSession = useRef(0);

  const pendingPurchasesQuery = useQuery({
    queryKey: purchaseRequestQueryKeys.admin.list({ status: "PENDING" }),
    queryFn: () => getAllPurchaseRequests({ status: "PENDING" }),
    enabled,
  });
  const params = {
    status: purchaseStatus || undefined,
    keyword: purchaseSearch.trim() || undefined,
    page: purchasePage - 1,
    size: 11,
  };
  const purchasesQuery = useQuery({
    queryKey: purchaseRequestQueryKeys.admin.list(params),
    queryFn: () => getAllPurchaseRequests(params),
    enabled,
    placeholderData: (previousData) => previousData,
  });
  const vendorsQuery = useQuery({
    queryKey: vendorQueryKeys.list(),
    queryFn: () => getVendors(),
    enabled,
  });
  const purchaseDetailQuery = useQuery({
    queryKey: selectedPurchaseId
      ? purchaseRequestQueryKeys.admin.detail(selectedPurchaseId)
      : ["admin", "purchase-requests", "detail", "none"],
    queryFn: () => getAdminPurchaseRequestDetail({ requestId: selectedPurchaseId ?? 0 }),
    enabled: enabled && selectedPurchaseId !== null,
  });
  const purchases = useMemo(
    () => purchasesQuery.data?.content ?? [],
    [purchasesQuery.data?.content],
  );

  const approvePurchaseMutation = useMutation({
    mutationFn: () =>
      approveAdminPurchaseRequest(
        { requestId: selectedPurchaseId ?? 0 },
        { note: reviewNote.trim() || "승인합니다." },
      ),
    onSuccess: () => {
      notifySuccess("구매 요청을 승인했습니다.");
      invalidateDashboard();
    },
    onError: (error) =>
      notifyError(extractApiErrorMessage(error, "구매 요청 승인에 실패했습니다.")),
  });
  const rejectPurchaseMutation = useMutation({
    mutationFn: () =>
      rejectAdminPurchaseRequest(
        { requestId: selectedPurchaseId ?? 0 },
        { note: reviewNote.trim() || "반려합니다." },
      ),
    onSuccess: () => {
      notifySuccess("구매 요청을 반려했습니다.");
      invalidateDashboard();
    },
    onError: (error) =>
      notifyError(extractApiErrorMessage(error, "구매 요청 반려에 실패했습니다.")),
  });
  const confirmPurchaseMutation = useMutation({
    mutationFn: () =>
      confirmWithVendorBalance({
        purchase: purchaseDetailQuery.data,
        requestId: selectedPurchaseId ?? 0,
        queryClient,
      }),
    onSuccess: () => {
      notifySuccess("구매 요청을 결제 확인했습니다.");
      invalidateDashboard();
      queryClient.invalidateQueries({ queryKey: vendorQueryKeys.list() });
      if (selectedPurchaseId) {
        queryClient.invalidateQueries({
          queryKey: purchaseRequestQueryKeys.admin.detail(selectedPurchaseId),
        });
      }
    },
    onError: (error) => notifyError(extractApiErrorMessage(error, "결제 확인에 실패했습니다.")),
  });
  const deletePurchaseMutation = useMutation({
    mutationFn: () => deleteAdminPurchaseRequest({ requestId: selectedPurchaseId ?? 0 }),
    onSuccess: () => {
      notifySuccess("구매 요청을 삭제했습니다.");
      setSelectedPurchaseId(null);
      invalidateDashboard();
    },
    onError: (error) =>
      notifyError(extractApiErrorMessage(error, "구매 요청 삭제에 실패했습니다.")),
  });
  const createVendorMutation = useMutation({
    mutationFn: (body: CreateVendorRequestDto) => createVendor(body),
    onSuccess: async () => {
      notifySuccess("거래처를 추가했습니다.");
      await queryClient.invalidateQueries({ queryKey: vendorQueryKeys.list() });
    },
    onError: (error) => notifyError(extractApiErrorMessage(error, "거래처 추가에 실패했습니다.")),
  });

  function resetSelection() {
    setSelectedPurchaseId(null);
    setReviewNote("");
  }

  function resetVendorForm() {
    vendorFormSession.current += 1;
    setIsVendorCreateModalOpen(false);
    setVendorForm({ name: "", description: "" });
  }

  async function submitVendorForm() {
    const name = vendorForm.name.trim();
    if (!name) return;
    const session = vendorFormSession.current;
    try {
      await createVendorMutation.mutateAsync({
        name,
        description: vendorForm.description.trim() || undefined,
      });
      if (session === vendorFormSession.current) resetVendorForm();
    } catch {
      // The mutation reports the error.
    }
  }

  return {
    pendingPurchasesQuery,
    purchasesQuery,
    purchaseDetailQuery,
    vendorsQuery,
    purchases,
    selectedPurchaseId,
    setSelectedPurchaseId,
    purchaseSearch,
    setPurchaseSearch,
    purchasePage,
    setPurchasePage,
    purchaseStatus,
    setPurchaseStatus,
    reviewNote,
    setReviewNote,
    approvePurchaseMutation,
    rejectPurchaseMutation,
    confirmPurchaseMutation,
    deletePurchaseMutation,
    createVendorMutation,
    resetSelection,
    isVendorCreateModalOpen,
    setIsVendorCreateModalOpen,
    vendorForm,
    setVendorForm,
    resetVendorForm,
    submitVendorForm,
  };
}
