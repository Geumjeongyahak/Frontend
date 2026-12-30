"use client";
import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { getClassrooms, classroomQueryKeys } from "@fsd/entities/organization/classroom";
import { getDepartments } from "@fsd/entities/organization/department";
import { getVendors, vendorQueryKeys } from "@fsd/entities/vendor";
import {
  getPurchaseRequestPermissions,
  getPurchaseRequestDetail,
  deletePurchaseRequest,
  purchaseRequestQueryKeys,
} from "@fsd/entities/requests/purchase-request";
import { extractApiErrorMessage } from "@fsd/shared/api";
import { getInvalidProposalReceiptImages } from "./proposalReceiptFiles";
import { useProposal } from "./useProposal";
import { usePurchaseReport } from "./usePurchaseReport";
import {
  VendorBalance,
  AffiliationOption,
  ExtendedPurchaseItem,
  ExtendedPurchaseRequest,
  fallbackVendorNames,
  EditableItem,
  ReportItem,
  ParsedPrepaidBudgetItem,
  ParsedPrepaidProduct,
  ApprovalEntry,
  ParsedPrepaidContent,
  paymentMethodOptions,
  paymentMethodValueMap,
  reportCustomOptionValue,
  mapPurchaseItemsToEditableItems,
  getRequestPaymentType,
  parseNumericValue,
  parsePrepaidContent,
  mapPurchaseItemsToReportItems,
  cloneReportItems,
  getPrepaidReceiptAttachments,
  findPurchaseItemForTransaction,
} from "./purchaseRequestDetail";
import {
  FinanceRequestDetailPageProps,
  autoResizeTextarea,
} from "./FinanceRequestDetailPageConfig";

export function useFinanceRequestDetailState({
  requestId,
  authStatus,
  user,
}: FinanceRequestDetailPageProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editAffiliationValue, setEditAffiliationValue] = useState("");
  const [editItems, setEditItems] = useState<EditableItem[]>([]);
  const [editPrepaidContent, setEditPrepaidContent] = useState<ParsedPrepaidContent | null>(null);
  const [editPrepaidDepartmentId, setEditPrepaidDepartmentId] = useState("");
  const [editReceiptFiles, setEditReceiptFiles] = useState<File[]>([]);
  const editSummaryTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [reportItems, setReportItems] = useState<ReportItem[]>([]);
  const [savedPrepaidReportItems, setSavedPrepaidReportItems] = useState<ReportItem[]>([]);
  const [customReportFieldModal, setCustomReportFieldModal] = useState<{
    field: "vendor" | "paymentMethod";
    itemId: number;
  } | null>(null);
  const [customReportFieldDraft, setCustomReportFieldDraft] = useState("");
  const [isReportEditing, setIsReportEditing] = useState(false);

  function addEditReceiptFiles(files: File[]) {
    const invalidFiles = getInvalidProposalReceiptImages(files);

    if (invalidFiles.length > 0) {
      toast.error("영수증은 JPG, PNG, GIF, WEBP 이미지 파일만 첨부할 수 있습니다.");
    }

    const validFiles = files.filter((file) => !invalidFiles.includes(file));
    if (validFiles.length > 0) {
      setEditReceiptFiles((current) => [...current, ...validFiles]);
    }
  }

  useEffect(() => {
    autoResizeTextarea(editSummaryTextareaRef.current);
  }, [editPrepaidContent?.summary, isEditing]);
  const {
    data: request,
    isLoading,
    isError,
  } = useQuery({
    queryKey: purchaseRequestQueryKeys.detail(requestId),
    queryFn: () => getPurchaseRequestDetail({ requestId }),
    retry: false,
  });
  const { data: vendorData } = useQuery({
    queryKey: vendorQueryKeys.list(),
    queryFn: () => getVendors(),
    retry: false,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
  const { data: classroomData } = useQuery({
    queryKey: classroomQueryKeys.list(),
    queryFn: () => getClassrooms({ page: 0, size: 100 }),
    retry: false,
  });
  const { data: departmentData } = useQuery({
    queryKey: ["departments", "finance-request-detail"],
    queryFn: () => getDepartments(),
    retry: false,
  });

  const deleteMutation = useMutation({
    mutationFn: () => deletePurchaseRequest({ requestId }),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: purchaseRequestQueryKeys.detail(requestId) });
      queryClient.removeQueries({ queryKey: purchaseRequestQueryKeys.list() });
      router.replace("/staff/finance-management");
    },
    onError: (error) => {
      toast.error(extractApiErrorMessage(error, "결제 신청 삭제에 실패했습니다."));
    },
  });

  const purchase = request as ExtendedPurchaseRequest | undefined;
  const requestPaymentType = getRequestPaymentType(request);
  const initialEditItems = useMemo(
    () => mapPurchaseItemsToEditableItems(request?.items),
    [request?.items],
  );
  const parsedPrepaidContent = useMemo(
    () => (requestPaymentType === "PREPAID" ? parsePrepaidContent(purchase) : null),
    [purchase, requestPaymentType],
  );
  const prepaidReceiptAttachments = useMemo(
    () => (requestPaymentType === "PREPAID" ? getPrepaidReceiptAttachments(request) : []),
    [request, requestPaymentType],
  );
  const activePrepaidContent = isEditing ? editPrepaidContent : parsedPrepaidContent;
  const initialReportItems = useMemo(() => {
    const reportItems = mapPurchaseItemsToReportItems(purchase);

    if (requestPaymentType !== "PREPAID" || purchase?.transactions?.length) {
      return reportItems;
    }

    const firstReportItem = reportItems[0];
    if (!firstReportItem) {
      return reportItems;
    }

    return [
      {
        ...firstReportItem,
        name: (purchase?.items ?? []).map((item) => item.name ?? "").join(", "),
      },
    ];
  }, [purchase, requestPaymentType]);
  const persistedPrepaidReportItems =
    savedPrepaidReportItems.length > 0 ? savedPrepaidReportItems : initialReportItems;
  const activeReportItems =
    reportItems.length > 0
      ? reportItems
      : requestPaymentType === "PREPAID"
        ? persistedPrepaidReportItems
        : initialReportItems;
  const displayedReportItems = useMemo(() => {
    if (!isEditing || requestPaymentType !== "PREPAID" || editReceiptFiles.length === 0) {
      return activeReportItems;
    }

    return activeReportItems.map((item, index) => {
      if (item.receiptFile) {
        return item;
      }

      const receiptFile = editReceiptFiles[index];

      return {
        ...item,
        receiptFileName: receiptFile?.name ?? "",
        receiptFileId: undefined,
        receiptFileUrl: undefined,
        receiptPreviewUrl: undefined,
      };
    });
  }, [activeReportItems, editReceiptFiles, isEditing, requestPaymentType]);
  const classrooms = useMemo(() => classroomData?.content ?? [], [classroomData]);
  const departments = useMemo(() => departmentData?.departments ?? [], [departmentData]);
  const affiliationOptions = useMemo<AffiliationOption[]>(
    () => [
      ...classrooms
        .filter((classroom) => typeof classroom.id === "number")
        .map((classroom) => ({
          id: classroom.id as number,
          label: classroom.name ?? `반 ${classroom.id}`,
          value: `classroom:${classroom.id}`,
          type: "classroom" as const,
        })),
      ...departments
        .filter((department) => typeof department.id === "number")
        .map((department) => ({
          id: department.id as number,
          label: department.name ?? `부서 ${department.id}`,
          value: `department:${department.id}`,
          type: "department" as const,
        })),
    ],
    [classrooms, departments],
  );
  const requestAffiliationValue = useMemo(() => {
    const currentAffiliation =
      affiliationOptions.find(
        (option) =>
          option.type === "classroom" &&
          (typeof request?.classroomId === "number"
            ? option.id === request.classroomId
            : option.label === request?.classroomName),
      ) ??
      affiliationOptions.find(
        (option) =>
          option.type === "department" &&
          (typeof request?.departmentId === "number"
            ? option.id === request.departmentId
            : option.label === request?.departmentName),
      );

    return currentAffiliation?.value ?? "";
  }, [affiliationOptions, request]);

  const detailItems = purchase?.transactions?.length
    ? purchase.transactions.map((transaction, index) => {
        const item = findPurchaseItemForTransaction(transaction.itemNames, purchase.items);

        return {
          id: transaction.id ?? item?.id ?? index,
          name: transaction.itemNames?.join(", ") || item?.name || "-",
          reason: item?.reason ?? purchase.content ?? "-",
          quantity: item?.quantity,
          paymentType: item?.paymentType,
          vendorName: transaction.vendorName,
          price: transaction.amount,
          receipt:
            transaction.receiptFileId || transaction.receiptFileUrl
              ? {
                  receiptFileId: transaction.receiptFileId,
                  fileUrl: transaction.receiptFileUrl,
                }
              : undefined,
        };
      })
    : purchase?.items?.length
      ? purchase.items.map((item, index) => {
          const extendedItem = item as ExtendedPurchaseItem;
          return {
            id: item.id ?? index,
            name: item.name ?? "-",
            reason: item.reason ?? purchase.content ?? "-",
            quantity: extendedItem.quantity,
            paymentType: extendedItem.paymentType,
            vendorName: purchase.vendorName,
            price: undefined,
            receipt: undefined,
          };
        })
      : [
          {
            id: purchase?.id ?? 0,
            name: purchase?.title ?? "-",
            reason: purchase?.content ?? "-",
            quantity: undefined,
            paymentType: undefined,
            vendorName: purchase?.vendorName,
            price: purchase?.totalPrice,
            receipt: undefined,
          },
        ];
  const {
    isAdmin,
    canPrintDocuments,
    canManageRequest,
    canEditProposal,
    areRequiredFieldsLocked,
    canDeleteRequest,
    canEditPurchaseReport,
    canShowReportSection,
    isPrepaidReportReadOnly,
    canPrintApprovalForm,
    canPrintResolutionForm,
  } = getPurchaseRequestPermissions({
    authStatus,
    user,
    request,
    paymentType: requestPaymentType,
    isReportEditing,
  });
  const { proposalMutation, documentMutation } = useProposal({
    requestId,
    request,
    editPrepaidContent,
    departments,
    editPrepaidDepartmentId,
    isAdmin,
    editAffiliationValue,
    requestAffiliationValue,
    affiliationOptions,
    areRequiredFieldsLocked,
    editTitle,
    requestPaymentType,
    editReceiptFiles,
    cancelEditing,
  });

  const reportMutation = usePurchaseReport({
    requestId,
    request,
    requestPaymentType,
    activeReportItems,
    isReportEditing,
    isAdmin,
    setSavedPrepaidReportItems,
    setIsReportEditing,
    setReportItems,
  });

  const vendorBalances: VendorBalance[] = vendorData?.length
    ? vendorData.map((vendor) => ({
        vendorId: vendor.id,
        vendorName: vendor.name,
        balance: vendor.balance,
      }))
    : (purchase?.vendorBalances ?? []);
  const vendorNames = vendorBalances.length
    ? vendorBalances
        .map((vendor) => vendor.vendorName)
        .filter((name): name is string => Boolean(name))
    : [...fallbackVendorNames];
  const vendorOptions = vendorBalances
    .filter((vendor) => typeof vendor.vendorId === "number" && Boolean(vendor.vendorName))
    .map((vendor) => ({ id: vendor.vendorId as number, name: vendor.vendorName as string }));
  const canSubmitReport =
    canShowReportSection &&
    !isPrepaidReportReadOnly &&
    activeReportItems.length > 0 &&
    activeReportItems.every(
      (item) =>
        Number.isInteger(Number(item.vendorId)) &&
        item.name.trim().length > 0 &&
        item.price.trim().length > 0 &&
        Number.isFinite(Number(item.price)) &&
        Number(item.price) >= 1 &&
        (requestPaymentType !== "PREPAID" ||
          paymentMethodValueMap[item.paymentMethod as (typeof paymentMethodOptions)[number]] !=
            null),
    ) &&
    !reportMutation.isPending;
  const prepaidQuantityTotal =
    activePrepaidContent?.products.reduce(
      (sum, item) => sum + parseNumericValue(item.quantity),
      0,
    ) ?? 0;
  const prepaidAmountTotal =
    activePrepaidContent?.products.reduce((sum, item) => sum + parseNumericValue(item.amount), 0) ??
    0;

  function updateReportItem(
    itemId: number,
    patch: Partial<{
      vendorName: string;
      vendorId: string;
      name: string;
      price: string;
      paymentMethod: string;
      receiptFile: File | null;
      receiptFileName: string;
      receiptFileId: string;
      receiptFileUrl: string;
      receiptPreviewUrl: string;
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
    const previewUrl = file ? URL.createObjectURL(file) : undefined;
    updateReportItem(itemId, {
      receiptFile: file,
      receiptFileName: file?.name ?? "",
      receiptPreviewUrl: previewUrl,
    });
  }

  function openCustomReportFieldModal(field: "vendor" | "paymentMethod", itemId: number) {
    const currentItem = activeReportItems.find((item) => item.itemId === itemId);
    const draft =
      field === "vendor"
        ? currentItem?.vendorId === reportCustomOptionValue
          ? (currentItem.vendorName ?? "")
          : ""
        : paymentMethodOptions.includes(
              (currentItem?.paymentMethod ?? "") as (typeof paymentMethodOptions)[number],
            )
          ? ""
          : (currentItem?.paymentMethod ?? "");

    setCustomReportFieldDraft(draft);
    setCustomReportFieldModal({ field, itemId });
  }

  function closeCustomReportFieldModal() {
    setCustomReportFieldModal(null);
    setCustomReportFieldDraft("");
  }

  function confirmCustomReportFieldModal() {
    const nextValue = customReportFieldDraft.trim();

    if (!customReportFieldModal || !nextValue) {
      return;
    }

    if (customReportFieldModal.field === "vendor") {
      updateReportItem(customReportFieldModal.itemId, {
        vendorId: reportCustomOptionValue,
        vendorName: nextValue,
      });
    }

    if (customReportFieldModal.field === "paymentMethod") {
      updateReportItem(customReportFieldModal.itemId, { paymentMethod: nextValue });
    }

    closeCustomReportFieldModal();
  }

  function updateEditItem(itemId: number, patch: Partial<EditableItem>) {
    setEditItems((current) =>
      (current.length ? current : initialEditItems).map((item) =>
        item.id === itemId
          ? {
              ...item,
              ...(areRequiredFieldsLocked ? { reason: patch.reason ?? item.reason } : patch),
            }
          : item,
      ),
    );
  }

  function addEditItem() {
    if (areRequiredFieldsLocked) {
      return;
    }

    setEditItems((current) => {
      const source = current.length ? current : initialEditItems;
      const nextId = source.length ? Math.max(...source.map((item) => item.id)) + 1 : 1;

      return [
        ...source,
        {
          id: nextId,
          name: "",
          quantity: "1",
          reason: "",
        },
      ];
    });
  }

  function removeEditItem(itemId: number) {
    if (areRequiredFieldsLocked) {
      return;
    }

    setEditItems((current) => {
      const source = current.length ? current : initialEditItems;

      if (source.length <= 1) {
        return [
          {
            id: source[0]?.id ?? 1,
            name: "",
            quantity: "1",
            reason: "",
          },
        ];
      }

      return source.filter((item) => item.id !== itemId);
    });
  }

  function updateEditPrepaidContent(patch: Partial<ParsedPrepaidContent>) {
    setEditPrepaidContent((current) => (current ? { ...current, ...patch } : current));
  }

  function syncEditPrepaidDepartment(departmentId: string) {
    setEditPrepaidDepartmentId(departmentId);
    setEditPrepaidContent((current) => {
      if (!current) {
        return current;
      }

      const department = departments.find((item) => String(item.id) === departmentId);
      const nextDepartmentName = department?.name ?? "";
      const nextCooperationPosition =
        nextDepartmentName && nextDepartmentName !== "총무부" ? `${nextDepartmentName}장` : "";

      return {
        ...current,
        requestDepartmentName: nextDepartmentName,
        cooperationEntries: current.cooperationEntries.map((entry, index) =>
          index === 0 ? { ...entry, position: nextCooperationPosition } : entry,
        ),
      };
    });
  }

  function syncEditPrepaidDetailBusiness(value: string) {
    setEditPrepaidContent((current) =>
      current
        ? {
            ...current,
            detailBusiness: value,
            budgetItems: current.budgetItems.map((item) => ({
              ...item,
              detailBusiness: value,
            })),
          }
        : current,
    );
  }

  function updateEditPrepaidBudgetItem(itemId: number, patch: Partial<ParsedPrepaidBudgetItem>) {
    if (areRequiredFieldsLocked) {
      return;
    }

    setEditPrepaidContent((current) =>
      current
        ? {
            ...current,
            budgetItems: current.budgetItems.map((item) =>
              item.id === itemId ? { ...item, ...patch } : item,
            ),
          }
        : current,
    );
  }

  function updateEditPrepaidProduct(itemId: number, patch: Partial<ParsedPrepaidProduct>) {
    setEditPrepaidContent((current) =>
      current
        ? {
            ...current,
            products: current.products.map((item) =>
              item.id === itemId ? { ...item, ...patch } : item,
            ),
          }
        : current,
    );
  }

  function updateEditPrepaidProductCalculated(
    itemId: number,
    field: "quantity" | "unitPrice",
    value: string,
  ) {
    setEditPrepaidContent((current) => {
      if (!current) {
        return current;
      }

      return {
        ...current,
        products: current.products.map((item) => {
          if (item.id !== itemId) {
            return item;
          }

          const next = { ...item, [field]: value };
          const quantity = parseNumericValue(next.quantity);
          const unitPrice = parseNumericValue(next.unitPrice);

          return {
            ...next,
            amount: quantity > 0 && unitPrice > 0 ? String(quantity * unitPrice) : "",
          };
        }),
      };
    });
  }

  function addEditPrepaidProduct() {
    setEditPrepaidContent((current) =>
      current
        ? {
            ...current,
            products: [
              ...current.products,
              {
                id: Math.max(0, ...current.products.map((item) => item.id)) + 1,
                description: "",
                specification: "",
                quantity: "1",
                unitPrice: "",
                amount: "",
              },
            ],
          }
        : current,
    );
  }

  function removeEditPrepaidProduct(itemId: number) {
    setEditPrepaidContent((current) => {
      if (!current) {
        return current;
      }

      if (current.products.length <= 1) {
        return {
          ...current,
          products: [
            {
              id: current.products[0]?.id ?? 1,
              description: "",
              specification: "",
              quantity: "1",
              unitPrice: "",
              amount: "",
            },
          ],
        };
      }

      return {
        ...current,
        products: current.products.filter((item) => item.id !== itemId),
      };
    });
  }

  function updateEditApprovalEntry(
    kind: "approval" | "cooperation",
    index: number,
    patch: Partial<ApprovalEntry>,
  ) {
    setEditPrepaidContent((current) => {
      if (!current) {
        return current;
      }

      const key = kind === "approval" ? "approvalEntries" : "cooperationEntries";
      return {
        ...current,
        [key]: current[key].map((entry, entryIndex) =>
          entryIndex === index ? { ...entry, ...patch } : entry,
        ),
      } as ParsedPrepaidContent;
    });
  }

  function startEditing() {
    if (!request || !canEditProposal) {
      return;
    }

    setEditReceiptFiles([]);
    setEditTitle(request.title ?? "");
    setEditAffiliationValue(requestAffiliationValue);
    if (requestPaymentType === "PREPAID" && parsedPrepaidContent) {
      setEditPrepaidContent(parsedPrepaidContent);
      const proposalDepartmentId = request.proposal?.requestDepartmentId;
      const matchedDepartment =
        proposalDepartmentId != null
          ? departments.find((department) => department.id === proposalDepartmentId)
          : departments.find(
              (department) => department.name === parsedPrepaidContent.requestDepartmentName,
            );
      setEditPrepaidDepartmentId(matchedDepartment?.id != null ? String(matchedDepartment.id) : "");
      setEditItems([]);
    } else {
      setEditItems(initialEditItems);
      setEditPrepaidContent(null);
      setEditPrepaidDepartmentId("");
    }
    setIsEditing(true);
  }

  function startReportEditing() {
    const sourceItems =
      requestPaymentType === "PREPAID" ? persistedPrepaidReportItems : initialReportItems;
    setReportItems(cloneReportItems(sourceItems));
    setIsReportEditing(true);
  }

  function cancelReportEditing() {
    setReportItems([]);
    setIsReportEditing(false);
  }

  function cancelEditing() {
    setEditReceiptFiles([]);
    setIsEditing(false);
  }

  function handleReportSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmitReport) {
      return;
    }
    reportMutation.mutate();
  }

  function submitEdit() {
    if (!request || !canEditProposal) {
      return;
    }

    if (requestPaymentType === "PREPAID" && editPrepaidContent) {
      proposalMutation.mutate();
    }
  }

  return {
    authStatus,
    user,
    isEditing,
    editTitle,
    setEditTitle,
    editAffiliationValue,
    setEditAffiliationValue,
    editItems,
    editPrepaidContent,
    editPrepaidDepartmentId,
    editReceiptFiles,
    setEditReceiptFiles,
    editSummaryTextareaRef,
    customReportFieldModal,
    customReportFieldDraft,
    setCustomReportFieldDraft,
    isReportEditing,
    addEditReceiptFiles,
    request,
    isLoading,
    isError,
    deleteMutation,
    requestPaymentType,
    initialEditItems,
    prepaidReceiptAttachments,
    activePrepaidContent,
    activeReportItems,
    displayedReportItems,
    departments,
    affiliationOptions,
    detailItems,
    isAdmin,
    canPrintDocuments,
    canManageRequest,
    canEditProposal,
    areRequiredFieldsLocked,
    canDeleteRequest,
    canEditPurchaseReport,
    canShowReportSection,
    isPrepaidReportReadOnly,
    canPrintApprovalForm,
    canPrintResolutionForm,
    proposalMutation,
    documentMutation,
    reportMutation,
    vendorBalances,
    vendorNames,
    vendorOptions,
    canSubmitReport,
    prepaidQuantityTotal,
    prepaidAmountTotal,
    updateReportItem,
    handleReceiptChange,
    openCustomReportFieldModal,
    closeCustomReportFieldModal,
    confirmCustomReportFieldModal,
    updateEditItem,
    addEditItem,
    removeEditItem,
    updateEditPrepaidContent,
    syncEditPrepaidDepartment,
    syncEditPrepaidDetailBusiness,
    updateEditPrepaidBudgetItem,
    updateEditPrepaidProduct,
    updateEditPrepaidProductCalculated,
    addEditPrepaidProduct,
    removeEditPrepaidProduct,
    updateEditApprovalEntry,
    startEditing,
    startReportEditing,
    cancelReportEditing,
    cancelEditing,
    handleReportSubmit,
    submitEdit,
  };
}
