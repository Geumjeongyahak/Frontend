"use client";

import Link from "next/link";
import { ChangeEvent, FormEvent, Fragment, useEffect, useMemo, useRef, useState } from "react";
import { IconDownload, IconFilePlus, IconX } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import styled from "styled-components";
import { getClassrooms, classroomQueryKeys } from "@fsd/entities/organization/classroom";
import { getDepartments } from "@fsd/entities/organization/department";
import {
  canAccessAdmin,
  type AuthSessionStatus,
  type UserResponseDto,
} from "@fsd/entities/organization/user";
import { getVendors, vendorQueryKeys } from "@fsd/entities/vendor";
import {
  getPurchaseRequestPermissions,
  getPurchaseRequestDetail,
  deletePurchaseRequest,
  purchaseRequestQueryKeys,
} from "@fsd/entities/requests/purchase-request";
import type { PurchaseRequestStatus } from "@fsd/entities/requests/purchase-request";
import { AttachmentEditorPanel, AttachmentDownloadList } from "@fsd/shared/ui/attachment-field";
import { StaffSidebar } from "@fsd/widgets/navigation/staff-sidebar";
import { extractApiErrorMessage } from "@fsd/shared/api";
import { colors, layout, radii, spacing, typography } from "@fsd/shared/config";
import { formatUtcToKstShortDate } from "@fsd/shared/lib";
import {
  getInvalidProposalReceiptImages,
  proposalReceiptImageAccept,
} from "../model/proposalReceiptFiles";
import { useProposal } from "../model/useProposal";
import { usePurchaseReport } from "../model/usePurchaseReport";
import {
  VendorBalance,
  AffiliationOption,
  ExtendedPurchaseItem,
  ExtendedPurchaseRequest,
  fallbackVendorNames,
  getAffiliationLabel,
  EditableItem,
  ReportItem,
  ParsedPrepaidBudgetItem,
  ParsedPrepaidProduct,
  ApprovalEntry,
  ParsedPrepaidContent,
  unitBusinessLabel,
  detailBusinessOptions,
  budgetItemReasonOptions,
  budgetItemNameOptions,
  paymentMethodOptions,
  paymentMethodValueMap,
  reportCustomOptionValue,
  paymentAccountValueMap,
  getStatusLabel,
  formatAmount,
  getStatusTone,
  getReceiptName,
  mapPurchaseItemsToEditableItems,
  getRequestPaymentType,
  parseNumericValue,
  parsePrepaidContent,
  mapPurchaseItemsToReportItems,
  cloneReportItems,
  getPrepaidReceiptAttachments,
  findPurchaseItemForTransaction,
} from "../model/purchaseRequestDetail";

type FinanceRequestDetailPageProps = {
  requestId: number;
  authStatus: AuthSessionStatus;
  user: Pick<UserResponseDto, "id" | "role"> | null;
};

function autoResizeTextarea(element: HTMLTextAreaElement | null) {
  if (!element) return;

  element.style.height = "auto";
  element.style.height = `${element.scrollHeight}px`;
}

export function FinanceRequestDetailPage({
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

  return (
    <Main>
      <Stage>
        <StaffSidebar hasAdminAccess={canAccessAdmin(authStatus, user?.role)} />

        <Content>
          <Actions>
            {!isEditing && requestPaymentType === "PREPAID" && canPrintDocuments ? (
              <ActionGroup>
                <ActionButton
                  type="button"
                  $variant="edit"
                  disabled={!canPrintApprovalForm || documentMutation.isPending}
                  onClick={() => documentMutation.mutate("proposal")}
                >
                  {documentMutation.isPending ? "출력 준비 중" : "품의서 출력"}
                </ActionButton>
                <ActionButton
                  type="button"
                  $variant="edit"
                  disabled={!canPrintResolutionForm || documentMutation.isPending}
                  onClick={() => documentMutation.mutate("resolution")}
                >
                  {documentMutation.isPending ? "출력 준비 중" : "결의서 출력"}
                </ActionButton>
              </ActionGroup>
            ) : (
              <div />
            )}
            <ActionGroup>
              {isEditing ? (
                <>
                  <ActionButton
                    type="button"
                    $variant="edit"
                    disabled={proposalMutation.isPending || !canEditProposal}
                    title={
                      canEditProposal
                        ? undefined
                        : "품의서는 대기, 승인 또는 구매 완료 상태에서 작성자와 관리자만 수정할 수 있습니다."
                    }
                    onClick={submitEdit}
                  >
                    {proposalMutation.isPending ? "품의서 수정 중" : "수정 완료"}
                  </ActionButton>
                  <CancelTopButton type="button" onClick={cancelEditing}>
                    취소
                  </CancelTopButton>
                </>
              ) : (
                <>
                  {canManageRequest ? (
                    <>
                      <ActionButton
                        type="button"
                        $variant="danger"
                        disabled={!canDeleteRequest || deleteMutation.isPending || isLoading}
                        title={
                          canDeleteRequest
                            ? undefined
                            : "관리자이거나 대기 중인 본인 작성 글만 삭제할 수 있습니다."
                        }
                        onClick={() => deleteMutation.mutate()}
                      >
                        {deleteMutation.isPending ? "삭제 중" : "삭제"}
                      </ActionButton>
                      <ActionButton
                        type="button"
                        $variant="edit"
                        disabled={!canEditProposal}
                        title={
                          canEditProposal
                            ? undefined
                            : "품의서는 대기, 승인 또는 구매 완료 상태에서 작성자와 관리자만 수정할 수 있습니다."
                        }
                        onClick={startEditing}
                      >
                        수정
                      </ActionButton>
                    </>
                  ) : null}
                  <ListButton href="/staff/finance-management">목록</ListButton>
                </>
              )}
            </ActionGroup>
          </Actions>

          {isLoading ? <StateMessage>결제 신청 정보를 불러오는 중입니다.</StateMessage> : null}
          {isError ? (
            <StateMessage role="alert">결제 신청 정보를 불러오지 못했습니다.</StateMessage>
          ) : null}
          {request ? (
            <ContentColumn>
              <DateBar>{formatUtcToKstShortDate(request.createdAt)}</DateBar>

              {isEditing ? (
                <RequiredFieldGuide>
                  *로 표시된 항목은 필수이며, 관리자 승인 후 수정할 수 없습니다.
                </RequiredFieldGuide>
              ) : null}

              <Section>
                <Label>
                  제목{isEditing ? <RequiredMarker aria-hidden="true">*</RequiredMarker> : null}
                </Label>
                {isEditing ? (
                  <EditInput
                    value={editTitle}
                    onChange={(event) => setEditTitle(event.target.value)}
                    readOnly={areRequiredFieldsLocked}
                    disabled={areRequiredFieldsLocked}
                    aria-label={
                      areRequiredFieldsLocked ? "제목 (관리자 승인 후 수정 불가)" : "제목"
                    }
                  />
                ) : (
                  <Field>{request.title ?? "-"}</Field>
                )}
              </Section>

              <Section>
                <SectionTitle>신청자 정보</SectionTitle>
                <InfoRow>
                  <InlineLabel htmlFor="edit-affiliation" as="label">
                    소속
                    {isEditing && !areRequiredFieldsLocked && isAdmin ? (
                      <RequiredMarker aria-hidden="true">*</RequiredMarker>
                    ) : null}
                  </InlineLabel>
                  {isEditing && !areRequiredFieldsLocked && isAdmin ? (
                    <EditSelect
                      id="edit-affiliation"
                      name="affiliation"
                      value={editAffiliationValue}
                      onChange={(event) => setEditAffiliationValue(event.target.value)}
                      aria-label="소속"
                    >
                      <option value="">소속 선택</option>
                      {affiliationOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </EditSelect>
                  ) : (
                    <InlineField>{getAffiliationLabel(request)}</InlineField>
                  )}
                  <InlineLabel>신청자</InlineLabel>
                  <InlineField>{request.requestedByName ?? "-"}</InlineField>
                </InfoRow>
              </Section>

              <Section>
                <SectionTitle>
                  결제 유형
                  {isEditing ? <RequiredMarker aria-hidden="true">*</RequiredMarker> : null}
                </SectionTitle>
                <PaymentTypeGroup aria-disabled="true">
                  <PaymentTypeOption>
                    <input
                      type="checkbox"
                      name="edit-paymentType"
                      value="PREPAID"
                      checked={getRequestPaymentType(request) === "PREPAID"}
                      disabled
                      readOnly
                    />
                    <span>선금 결제</span>
                  </PaymentTypeOption>
                  <PaymentTypeOption>
                    <input
                      type="checkbox"
                      name="edit-paymentType"
                      value="ACTUAL"
                      checked={getRequestPaymentType(request) === "ACTUAL"}
                      disabled
                      readOnly
                    />
                    <span>실 결제</span>
                  </PaymentTypeOption>
                </PaymentTypeGroup>
              </Section>

              {requestPaymentType === "PREPAID" ? (
                <>
                  {isEditing && editPrepaidContent ? (
                    <>
                      <Section>
                        <SectionTitle>결제 통장 유형</SectionTitle>
                        <ApprovalNumberRow>
                          <EditSelect
                            aria-label="결제 통장 유형"
                            value={editPrepaidContent.paymentAccount}
                            onChange={(event) =>
                              updateEditPrepaidContent({ paymentAccount: event.target.value })
                            }
                          >
                            <option value="">결제 통장 유형 선택</option>
                            {Object.keys(paymentAccountValueMap).map((account) => (
                              <option key={account} value={account}>
                                {account}
                              </option>
                            ))}
                            {editPrepaidContent.paymentAccount &&
                            !Object.prototype.hasOwnProperty.call(
                              paymentAccountValueMap,
                              editPrepaidContent.paymentAccount,
                            ) ? (
                              <option value={editPrepaidContent.paymentAccount}>
                                {editPrepaidContent.paymentAccount}
                              </option>
                            ) : null}
                          </EditSelect>
                        </ApprovalNumberRow>
                      </Section>

                      <Section>
                        <SectionTitle>품의 개요</SectionTitle>
                        <ResponsiveTableWrap>
                          <SummaryTable>
                            <tbody>
                              <tr>
                                <SummaryLabelCell>품의 개요</SummaryLabelCell>
                                <SummaryWideCell colSpan={3}>
                                  <SummaryTextareaInput
                                    ref={editSummaryTextareaRef}
                                    value={editPrepaidContent.summary}
                                    onChange={(event) => {
                                      updateEditPrepaidContent({ summary: event.target.value });
                                      autoResizeTextarea(event.currentTarget);
                                    }}
                                  />
                                </SummaryWideCell>
                              </tr>
                              <tr>
                                <SummaryLabelCell>정책 사업</SummaryLabelCell>
                                <SummaryValueCell>
                                  {editPrepaidContent.policyProject || "-"}
                                </SummaryValueCell>
                                <SummaryLabelCell>요구 부서</SummaryLabelCell>
                                <SummaryValueCell>
                                  <SummaryCellSelect
                                    value={editPrepaidDepartmentId}
                                    onChange={(event) =>
                                      syncEditPrepaidDepartment(event.target.value)
                                    }
                                  >
                                    <option value="">부서 선택</option>
                                    {departments.map((department) => (
                                      <option key={department.id} value={department.id}>
                                        {department.name ?? `부서 ${department.id}`}
                                      </option>
                                    ))}
                                  </SummaryCellSelect>
                                </SummaryValueCell>
                              </tr>
                              <tr>
                                <SummaryLabelCell>단위 사업</SummaryLabelCell>
                                <SummaryValueCell>{unitBusinessLabel}</SummaryValueCell>
                                <SummaryLabelCell>품의 일자</SummaryLabelCell>
                                <SummaryValueCell>
                                  <SummaryCellInput
                                    type="date"
                                    value={editPrepaidContent.approvalDate}
                                    onChange={(event) =>
                                      updateEditPrepaidContent({
                                        approvalDate: event.target.value,
                                        policyProject: `${
                                          event.target.value.slice(0, 4) || new Date().getFullYear()
                                        }년 성인문해교육 지원사업`,
                                      })
                                    }
                                  />
                                </SummaryValueCell>
                              </tr>
                              <tr>
                                <SummaryLabelCell>세부 사업</SummaryLabelCell>
                                <SummaryValueCell>
                                  <SummaryCellSelect
                                    value={editPrepaidContent.detailBusiness}
                                    onChange={(event) =>
                                      syncEditPrepaidDetailBusiness(event.target.value)
                                    }
                                  >
                                    <option value="">세부 사업 선택</option>
                                    {detailBusinessOptions.map((option) => (
                                      <option key={option} value={option}>
                                        {option}
                                      </option>
                                    ))}
                                    {editPrepaidContent.detailBusiness &&
                                    !detailBusinessOptions.some(
                                      (option) => option === editPrepaidContent.detailBusiness,
                                    ) ? (
                                      <option value={editPrepaidContent.detailBusiness}>
                                        {editPrepaidContent.detailBusiness}
                                      </option>
                                    ) : null}
                                  </SummaryCellSelect>
                                </SummaryValueCell>
                                <SummaryLabelCell>품의 금액</SummaryLabelCell>
                                <SummaryValueCell>
                                  <SummaryCellInput
                                    type="number"
                                    min="0"
                                    inputMode="numeric"
                                    value={editPrepaidContent.approvalAmount}
                                    onChange={(event) =>
                                      updateEditPrepaidContent({
                                        approvalAmount: event.target.value,
                                      })
                                    }
                                  />
                                </SummaryValueCell>
                              </tr>
                            </tbody>
                          </SummaryTable>
                        </ResponsiveTableWrap>
                      </Section>

                      <Section>
                        <SectionTitle>예산 내역</SectionTitle>
                        <ResponsiveTableWrap>
                          <BudgetTable>
                            <thead>
                              <tr>
                                <BudgetHeadCell>순번</BudgetHeadCell>
                                <BudgetHeadCell>세부 사업</BudgetHeadCell>
                                <BudgetHeadCell>
                                  세부 항목<RequiredMarker aria-hidden="true">*</RequiredMarker>
                                </BudgetHeadCell>
                                <BudgetHeadCell>
                                  산출 내역<RequiredMarker aria-hidden="true">*</RequiredMarker>
                                </BudgetHeadCell>
                                <BudgetHeadCell>품의 금액</BudgetHeadCell>
                                <BudgetHeadCell>예산 잔액</BudgetHeadCell>
                                <BudgetHeadCell>사업 잔액</BudgetHeadCell>
                              </tr>
                            </thead>
                            <tbody>
                              {editPrepaidContent.budgetItems.map((item, index) => (
                                <tr key={item.id}>
                                  <BudgetBodyCell>{index + 1}</BudgetBodyCell>
                                  <BudgetBodyCell>
                                    <BudgetInlineSelect
                                      value={editPrepaidContent.detailBusiness}
                                      onChange={(event) =>
                                        syncEditPrepaidDetailBusiness(event.target.value)
                                      }
                                    >
                                      <option value="">세부 사업 선택</option>
                                      {detailBusinessOptions.map((option) => (
                                        <option
                                          key={`${item.id}-detail-business-${option}`}
                                          value={option}
                                        >
                                          {option}
                                        </option>
                                      ))}
                                      {editPrepaidContent.detailBusiness &&
                                      !detailBusinessOptions.some(
                                        (option) => option === editPrepaidContent.detailBusiness,
                                      ) ? (
                                        <option value={editPrepaidContent.detailBusiness}>
                                          {editPrepaidContent.detailBusiness}
                                        </option>
                                      ) : null}
                                    </BudgetInlineSelect>
                                  </BudgetBodyCell>
                                  <BudgetBodyCell>
                                    {areRequiredFieldsLocked ? (
                                      <BudgetInlineValue>{item.reason || "-"}</BudgetInlineValue>
                                    ) : (
                                      <BudgetInlineSelect
                                        value={item.reason}
                                        onChange={(event) =>
                                          updateEditPrepaidBudgetItem(item.id, {
                                            reason: event.target.value,
                                          })
                                        }
                                      >
                                        <option value="">세부 항목 선택</option>
                                        {budgetItemReasonOptions.map((option) => (
                                          <option key={`${item.id}-${option}`} value={option}>
                                            {option}
                                          </option>
                                        ))}
                                        {item.reason &&
                                        !budgetItemReasonOptions.some(
                                          (option) => option === item.reason,
                                        ) ? (
                                          <option value={item.reason}>{item.reason}</option>
                                        ) : null}
                                      </BudgetInlineSelect>
                                    )}
                                  </BudgetBodyCell>
                                  <BudgetBodyCell>
                                    {areRequiredFieldsLocked ? (
                                      <BudgetInlineValue>{item.name || "-"}</BudgetInlineValue>
                                    ) : (
                                      <BudgetInlineSelect
                                        value={item.name}
                                        onChange={(event) =>
                                          updateEditPrepaidBudgetItem(item.id, {
                                            name: event.target.value,
                                          })
                                        }
                                      >
                                        <option value="">산출 내역 선택</option>
                                        {budgetItemNameOptions.map((option) => (
                                          <option key={`${item.id}-name-${option}`} value={option}>
                                            {option}
                                          </option>
                                        ))}
                                        {item.name &&
                                        !budgetItemNameOptions.some(
                                          (option) => option === item.name,
                                        ) ? (
                                          <option value={item.name}>{item.name}</option>
                                        ) : null}
                                      </BudgetInlineSelect>
                                    )}
                                  </BudgetBodyCell>
                                  <BudgetBodyCell>
                                    <BudgetInlineInput
                                      type="number"
                                      min="0"
                                      inputMode="numeric"
                                      value={editPrepaidContent.approvalAmount}
                                      onChange={(event) =>
                                        updateEditPrepaidContent({
                                          approvalAmount: event.target.value,
                                        })
                                      }
                                    />
                                  </BudgetBodyCell>
                                  <BudgetBodyCell>-</BudgetBodyCell>
                                  <BudgetBodyCell>-</BudgetBodyCell>
                                </tr>
                              ))}
                              <tr>
                                <BudgetTotalLabelCell colSpan={4}>합계</BudgetTotalLabelCell>
                                <BudgetTotalValueCell>
                                  {editPrepaidContent.approvalAmount || "-"}
                                </BudgetTotalValueCell>
                                <BudgetTotalValueCell>-</BudgetTotalValueCell>
                                <BudgetTotalValueCell>-</BudgetTotalValueCell>
                              </tr>
                            </tbody>
                          </BudgetTable>
                        </ResponsiveTableWrap>
                      </Section>

                      <Section>
                        <SectionTitle>품목 내역</SectionTitle>
                        <ResponsiveTableWrap>
                          <BudgetTable>
                            <thead>
                              <tr>
                                <BudgetHeadCell>순번</BudgetHeadCell>
                                <BudgetHeadCell>내용</BudgetHeadCell>
                                <BudgetHeadCell>규격</BudgetHeadCell>
                                <BudgetHeadCell>수량</BudgetHeadCell>
                                <BudgetHeadCell>예상 단가</BudgetHeadCell>
                                <BudgetHeadCell>예상 금액</BudgetHeadCell>
                                {editPrepaidContent.products.length > 1 ? (
                                  <BudgetHeadCell>삭제</BudgetHeadCell>
                                ) : null}
                              </tr>
                            </thead>
                            <tbody>
                              {editPrepaidContent.products.map((product, index) => (
                                <tr key={product.id}>
                                  <BudgetBodyCell>{index + 1}</BudgetBodyCell>
                                  <BudgetBodyCell>
                                    <BudgetInlineInput
                                      value={product.description}
                                      onChange={(event) =>
                                        updateEditPrepaidProduct(product.id, {
                                          description: event.target.value,
                                        })
                                      }
                                      placeholder="내용"
                                    />
                                  </BudgetBodyCell>
                                  <BudgetBodyCell>
                                    <BudgetInlineInput
                                      value={product.specification}
                                      onChange={(event) =>
                                        updateEditPrepaidProduct(product.id, {
                                          specification: event.target.value,
                                        })
                                      }
                                      placeholder="규격"
                                    />
                                  </BudgetBodyCell>
                                  <BudgetBodyCell>
                                    <BudgetInlineInput
                                      type="number"
                                      min="0"
                                      inputMode="numeric"
                                      value={product.quantity}
                                      onChange={(event) =>
                                        updateEditPrepaidProductCalculated(
                                          product.id,
                                          "quantity",
                                          event.target.value,
                                        )
                                      }
                                      placeholder="0"
                                    />
                                  </BudgetBodyCell>
                                  <BudgetBodyCell>
                                    <BudgetInlineInput
                                      type="number"
                                      min="0"
                                      inputMode="numeric"
                                      value={product.unitPrice}
                                      onChange={(event) =>
                                        updateEditPrepaidProductCalculated(
                                          product.id,
                                          "unitPrice",
                                          event.target.value,
                                        )
                                      }
                                      placeholder="0"
                                    />
                                  </BudgetBodyCell>
                                  <BudgetBodyCell>
                                    <BudgetInlineInput value={product.amount} readOnly />
                                  </BudgetBodyCell>
                                  {editPrepaidContent.products.length > 1 ? (
                                    <BudgetBodyCell>
                                      <MiniDeleteButton
                                        type="button"
                                        aria-label={`${index + 1}번 품목 삭제`}
                                        onClick={() => removeEditPrepaidProduct(product.id)}
                                      >
                                        <IconX aria-hidden="true" size={16} stroke={2.4} />
                                      </MiniDeleteButton>
                                    </BudgetBodyCell>
                                  ) : null}
                                </tr>
                              ))}
                              <tr>
                                <BudgetTotalLabelCell colSpan={3}>합계</BudgetTotalLabelCell>
                                <BudgetTotalValueCell>
                                  {prepaidQuantityTotal.toLocaleString()}
                                </BudgetTotalValueCell>
                                <BudgetTotalValueCell>-</BudgetTotalValueCell>
                                <BudgetTotalValueCell>
                                  {prepaidAmountTotal.toLocaleString()}
                                </BudgetTotalValueCell>
                                {editPrepaidContent.products.length > 1 ? (
                                  <BudgetBodyCell>-</BudgetBodyCell>
                                ) : null}
                              </tr>
                            </tbody>
                          </BudgetTable>
                        </ResponsiveTableWrap>
                        <AddItemButton type="button" onClick={addEditPrepaidProduct}>
                          품목 추가하기
                        </AddItemButton>
                      </Section>

                      <Section>
                        <SectionTitle>결재 & 협조</SectionTitle>
                        <ResponsiveTableWrap>
                          <ApprovalTable>
                            <tbody>
                              <tr>
                                <ApprovalTypeCell rowSpan={2}>결재</ApprovalTypeCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                              </tr>
                              <tr>
                                {editPrepaidContent.approvalEntries.map((entry, index) => (
                                  <Fragment key={`edit-approval-${index}`}>
                                    <ApprovalBodyCell>
                                      <ApprovalEditableInput
                                        value={entry.position}
                                        onChange={(event) =>
                                          updateEditApprovalEntry("approval", index, {
                                            position: event.target.value,
                                          })
                                        }
                                      />
                                    </ApprovalBodyCell>
                                    <ApprovalBodyCell>
                                      <ApprovalEditableInput
                                        value={entry.name}
                                        onChange={(event) =>
                                          updateEditApprovalEntry("approval", index, {
                                            name: event.target.value,
                                          })
                                        }
                                      />
                                    </ApprovalBodyCell>
                                  </Fragment>
                                ))}
                              </tr>
                              <tr>
                                <ApprovalTypeCell rowSpan={2}>협조</ApprovalTypeCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                              </tr>
                              <tr>
                                {editPrepaidContent.cooperationEntries.map((entry, index) => (
                                  <Fragment key={`edit-cooperation-${index}`}>
                                    <ApprovalBodyCell>
                                      <ApprovalEditableInput
                                        value={entry.position}
                                        onChange={(event) =>
                                          updateEditApprovalEntry("cooperation", index, {
                                            position: event.target.value,
                                          })
                                        }
                                      />
                                    </ApprovalBodyCell>
                                    <ApprovalBodyCell>
                                      <ApprovalEditableInput
                                        value={entry.name}
                                        onChange={(event) =>
                                          updateEditApprovalEntry("cooperation", index, {
                                            name: event.target.value,
                                          })
                                        }
                                      />
                                    </ApprovalBodyCell>
                                  </Fragment>
                                ))}
                              </tr>
                            </tbody>
                          </ApprovalTable>
                        </ResponsiveTableWrap>
                      </Section>

                      <Section>
                        <SectionTitle>영수증</SectionTitle>
                        <AttachmentEditorPanel
                          existingAttachments={
                            editReceiptFiles.length > 0 ? [] : prepaidReceiptAttachments
                          }
                          selectedFiles={editReceiptFiles}
                          onSelectFiles={addEditReceiptFiles}
                          onRemoveSelected={(file) =>
                            setEditReceiptFiles((current) =>
                              current.filter(
                                (currentFile) =>
                                  !(
                                    currentFile.name === file.name &&
                                    currentFile.lastModified === file.lastModified
                                  ),
                              ),
                            )
                          }
                          selectLabel="영수증 첨부"
                          emptyText="첨부된 영수증 이미지가 없습니다."
                          accept={proposalReceiptImageAccept}
                        />
                      </Section>
                    </>
                  ) : activePrepaidContent ? (
                    <>
                      <Section>
                        <SectionTitle>품의 번호</SectionTitle>
                        <ApprovalNumberRow>
                          <ApprovalNumberField>
                            {activePrepaidContent.approvalNumber || "-"}
                          </ApprovalNumberField>
                        </ApprovalNumberRow>
                      </Section>

                      <Section>
                        <SectionTitle>품의 개요</SectionTitle>
                        <ResponsiveTableWrap>
                          <SummaryTable>
                            <tbody>
                              <tr>
                                <SummaryLabelCell>품의 개요</SummaryLabelCell>
                                <SummaryWideCell colSpan={3}>
                                  <SummaryReadOnlyBlock>
                                    {activePrepaidContent.summary || "-"}
                                  </SummaryReadOnlyBlock>
                                </SummaryWideCell>
                              </tr>
                              <tr>
                                <SummaryLabelCell>정책 사업</SummaryLabelCell>
                                <SummaryValueCell>
                                  {activePrepaidContent.policyProject || "-"}
                                </SummaryValueCell>
                                <SummaryLabelCell>요구 부서</SummaryLabelCell>
                                <SummaryValueCell>
                                  {activePrepaidContent.requestDepartmentName || "-"}
                                </SummaryValueCell>
                              </tr>
                              <tr>
                                <SummaryLabelCell>단위 사업</SummaryLabelCell>
                                <SummaryValueCell>{unitBusinessLabel}</SummaryValueCell>
                                <SummaryLabelCell>품의 일자</SummaryLabelCell>
                                <SummaryValueCell>
                                  {activePrepaidContent.approvalDate || "-"}
                                </SummaryValueCell>
                              </tr>
                              <tr>
                                <SummaryLabelCell>세부 사업</SummaryLabelCell>
                                <SummaryValueCell>
                                  {activePrepaidContent.detailBusiness || "-"}
                                </SummaryValueCell>
                                <SummaryLabelCell>품의 금액</SummaryLabelCell>
                                <SummaryValueCell>
                                  {activePrepaidContent.approvalAmount || "-"}
                                </SummaryValueCell>
                              </tr>
                            </tbody>
                          </SummaryTable>
                        </ResponsiveTableWrap>
                      </Section>

                      <Section>
                        <SectionTitle>예산 내역</SectionTitle>
                        <ResponsiveTableWrap>
                          <BudgetTable>
                            <thead>
                              <tr>
                                <BudgetHeadCell>순번</BudgetHeadCell>
                                <BudgetHeadCell>세부 사업</BudgetHeadCell>
                                <BudgetHeadCell>세부 항목</BudgetHeadCell>
                                <BudgetHeadCell>산출 내역</BudgetHeadCell>
                                <BudgetHeadCell>품의 금액</BudgetHeadCell>
                                <BudgetHeadCell>예산 잔액</BudgetHeadCell>
                                <BudgetHeadCell>사업 잔액</BudgetHeadCell>
                              </tr>
                            </thead>
                            <tbody>
                              {activePrepaidContent.budgetItems.map((item, index) => (
                                <tr key={item.id}>
                                  <BudgetBodyCell>{index + 1}</BudgetBodyCell>
                                  <BudgetBodyCell>{item.detailBusiness || "-"}</BudgetBodyCell>
                                  <BudgetBodyCell>{item.reason || "-"}</BudgetBodyCell>
                                  <BudgetBodyCell>{item.name || "-"}</BudgetBodyCell>
                                  <BudgetBodyCell>
                                    {activePrepaidContent.approvalAmount || "-"}
                                  </BudgetBodyCell>
                                  <BudgetBodyCell>-</BudgetBodyCell>
                                  <BudgetBodyCell>-</BudgetBodyCell>
                                </tr>
                              ))}
                              <tr>
                                <BudgetTotalLabelCell colSpan={4}>합계</BudgetTotalLabelCell>
                                <BudgetTotalValueCell>
                                  {activePrepaidContent.approvalAmount || "-"}
                                </BudgetTotalValueCell>
                                <BudgetTotalValueCell>-</BudgetTotalValueCell>
                                <BudgetTotalValueCell>-</BudgetTotalValueCell>
                              </tr>
                            </tbody>
                          </BudgetTable>
                        </ResponsiveTableWrap>
                      </Section>

                      <Section>
                        <SectionTitle>품목 내역</SectionTitle>
                        <ResponsiveTableWrap>
                          <BudgetTable>
                            <thead>
                              <tr>
                                <BudgetHeadCell>순번</BudgetHeadCell>
                                <BudgetHeadCell>내용</BudgetHeadCell>
                                <BudgetHeadCell>규격</BudgetHeadCell>
                                <BudgetHeadCell>수량</BudgetHeadCell>
                                <BudgetHeadCell>예상 단가</BudgetHeadCell>
                                <BudgetHeadCell>예상 금액</BudgetHeadCell>
                              </tr>
                            </thead>
                            <tbody>
                              {activePrepaidContent.products.length > 0 ? (
                                activePrepaidContent.products.map((product, index) => (
                                  <tr key={product.id}>
                                    <BudgetBodyCell>{index + 1}</BudgetBodyCell>
                                    <BudgetBodyCell>{product.description || "-"}</BudgetBodyCell>
                                    <BudgetBodyCell>{product.specification || "-"}</BudgetBodyCell>
                                    <BudgetBodyCell>{product.quantity || "0"}</BudgetBodyCell>
                                    <BudgetBodyCell>{product.unitPrice || "0"}</BudgetBodyCell>
                                    <BudgetBodyCell>{product.amount || "0"}</BudgetBodyCell>
                                  </tr>
                                ))
                              ) : (
                                <tr>
                                  <BudgetBodyCell colSpan={6}>-</BudgetBodyCell>
                                </tr>
                              )}
                              <tr>
                                <BudgetTotalLabelCell colSpan={3}>합계</BudgetTotalLabelCell>
                                <BudgetTotalValueCell>
                                  {prepaidQuantityTotal.toLocaleString()}
                                </BudgetTotalValueCell>
                                <BudgetTotalValueCell>-</BudgetTotalValueCell>
                                <BudgetTotalValueCell>
                                  {prepaidAmountTotal.toLocaleString()}
                                </BudgetTotalValueCell>
                              </tr>
                            </tbody>
                          </BudgetTable>
                        </ResponsiveTableWrap>
                      </Section>

                      <Section>
                        <SectionTitle>결재 & 협조</SectionTitle>
                        <ResponsiveTableWrap>
                          <ApprovalTable>
                            <tbody>
                              <tr>
                                <ApprovalTypeCell rowSpan={2}>결재</ApprovalTypeCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                              </tr>
                              <tr>
                                {activePrepaidContent.approvalEntries.map((entry, index) => (
                                  <Fragment key={`detail-approval-${index}`}>
                                    <ApprovalBodyCell>{entry.position || "-"}</ApprovalBodyCell>
                                    <ApprovalBodyCell>{entry.name || "-"}</ApprovalBodyCell>
                                  </Fragment>
                                ))}
                              </tr>
                              <tr>
                                <ApprovalTypeCell rowSpan={2}>협조</ApprovalTypeCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                              </tr>
                              <tr>
                                {activePrepaidContent.cooperationEntries.map((entry, index) => (
                                  <Fragment key={`detail-cooperation-${index}`}>
                                    <ApprovalBodyCell>{entry.position || "-"}</ApprovalBodyCell>
                                    <ApprovalBodyCell>{entry.name || "-"}</ApprovalBodyCell>
                                  </Fragment>
                                ))}
                              </tr>
                            </tbody>
                          </ApprovalTable>
                        </ResponsiveTableWrap>
                      </Section>

                      <Section>
                        <SectionTitle>영수증</SectionTitle>
                        <AttachmentDownloadList
                          attachments={prepaidReceiptAttachments}
                          emptyText="첨부된 파일이 없습니다."
                        />
                      </Section>
                    </>
                  ) : null}
                </>
              ) : (
                <Section>
                  <DetailSectionHeader>
                    <SectionTitle>
                      상세 품목
                      {isEditing ? <RequiredMarker aria-hidden="true">*</RequiredMarker> : null}
                    </SectionTitle>
                    {canEditPurchaseReport && !isReportEditing ? (
                      <ReportEditTextButton type="button" onClick={startReportEditing}>
                        수정
                      </ReportEditTextButton>
                    ) : null}
                  </DetailSectionHeader>
                  {isEditing ? (
                    <>
                      <EditItemList>
                        {(editItems.length ? editItems : initialEditItems).map((item, index) => (
                          <EditItemBlock key={item.id}>
                            <ItemFieldRow>
                              <ItemLabel htmlFor={`editItemName-${item.id}`}>
                                {(editItems.length ? editItems : initialEditItems).length > 1
                                  ? `품목 ${index + 1}`
                                  : "품목"}
                                <RequiredMarker aria-hidden="true">*</RequiredMarker>
                              </ItemLabel>
                              <EditInput
                                id={`editItemName-${item.id}`}
                                value={item.name}
                                readOnly={areRequiredFieldsLocked}
                                disabled={areRequiredFieldsLocked}
                                onChange={(event) =>
                                  updateEditItem(item.id, { name: event.target.value })
                                }
                              />
                            </ItemFieldRow>
                            <ItemFieldRow>
                              <ItemLabel htmlFor={`editQuantity-${item.id}`}>
                                개수<RequiredMarker aria-hidden="true">*</RequiredMarker>
                              </ItemLabel>
                              <EditInput
                                id={`editQuantity-${item.id}`}
                                type="number"
                                min="1"
                                step="1"
                                inputMode="numeric"
                                value={item.quantity}
                                readOnly={areRequiredFieldsLocked}
                                disabled={areRequiredFieldsLocked}
                                onChange={(event) =>
                                  updateEditItem(item.id, { quantity: event.target.value })
                                }
                              />
                            </ItemFieldRow>
                            <ItemFieldRow>
                              <ItemLabel htmlFor={`editReason-${item.id}`}>결제 사유</ItemLabel>
                              <EditInput
                                id={`editReason-${item.id}`}
                                value={item.reason}
                                onChange={(event) =>
                                  updateEditItem(item.id, { reason: event.target.value })
                                }
                              />
                            </ItemFieldRow>
                            {(editItems.length ? editItems : initialEditItems).length > 1 ? (
                              <EditItemActionRow>
                                <DeleteItemButton
                                  type="button"
                                  disabled={areRequiredFieldsLocked}
                                  onClick={() => removeEditItem(item.id)}
                                >
                                  품목 삭제
                                </DeleteItemButton>
                              </EditItemActionRow>
                            ) : null}
                          </EditItemBlock>
                        ))}
                      </EditItemList>
                      <AddItemButton
                        type="button"
                        disabled={areRequiredFieldsLocked}
                        onClick={addEditItem}
                      >
                        품목 추가하기
                      </AddItemButton>
                    </>
                  ) : activePrepaidContent ? (
                    <>
                      <Section>
                        <SectionTitle>품의 번호</SectionTitle>
                        <ApprovalNumberRow>
                          <ApprovalNumberField>
                            {activePrepaidContent.approvalNumber || "-"}
                          </ApprovalNumberField>
                        </ApprovalNumberRow>
                      </Section>

                      <Section>
                        <SectionTitle>품의 개요</SectionTitle>
                        <ResponsiveTableWrap>
                          <SummaryTable>
                            <tbody>
                              <tr>
                                <SummaryLabelCell>품의 개요</SummaryLabelCell>
                                <SummaryWideCell colSpan={3}>
                                  <SummaryReadOnlyBlock>
                                    {activePrepaidContent.summary || "-"}
                                  </SummaryReadOnlyBlock>
                                </SummaryWideCell>
                              </tr>
                              <tr>
                                <SummaryLabelCell>정책 사업</SummaryLabelCell>
                                <SummaryValueCell>
                                  {activePrepaidContent.policyProject || "-"}
                                </SummaryValueCell>
                                <SummaryLabelCell>요구 부서</SummaryLabelCell>
                                <SummaryValueCell>
                                  {activePrepaidContent.requestDepartmentName || "-"}
                                </SummaryValueCell>
                              </tr>
                              <tr>
                                <SummaryLabelCell>단위 사업</SummaryLabelCell>
                                <SummaryValueCell>{unitBusinessLabel}</SummaryValueCell>
                                <SummaryLabelCell>품의 일자</SummaryLabelCell>
                                <SummaryValueCell>
                                  {activePrepaidContent.approvalDate || "-"}
                                </SummaryValueCell>
                              </tr>
                              <tr>
                                <SummaryLabelCell>세부 사업</SummaryLabelCell>
                                <SummaryValueCell>
                                  {activePrepaidContent.detailBusiness || "-"}
                                </SummaryValueCell>
                                <SummaryLabelCell>품의 금액</SummaryLabelCell>
                                <SummaryValueCell>
                                  {activePrepaidContent.approvalAmount || "-"}
                                </SummaryValueCell>
                              </tr>
                            </tbody>
                          </SummaryTable>
                        </ResponsiveTableWrap>
                      </Section>

                      <Section>
                        <SectionTitle>예산 내역</SectionTitle>
                        <ResponsiveTableWrap>
                          <BudgetTable>
                            <thead>
                              <tr>
                                <BudgetHeadCell>순번</BudgetHeadCell>
                                <BudgetHeadCell>세부 사업</BudgetHeadCell>
                                <BudgetHeadCell>세부 항목</BudgetHeadCell>
                                <BudgetHeadCell>산출 내역</BudgetHeadCell>
                                <BudgetHeadCell>품의 금액</BudgetHeadCell>
                                <BudgetHeadCell>예산 잔액</BudgetHeadCell>
                                <BudgetHeadCell>사업 잔액</BudgetHeadCell>
                              </tr>
                            </thead>
                            <tbody>
                              {activePrepaidContent.budgetItems.map((item, index) => (
                                <tr key={item.id}>
                                  <BudgetBodyCell>{index + 1}</BudgetBodyCell>
                                  <BudgetBodyCell>{item.detailBusiness || "-"}</BudgetBodyCell>
                                  <BudgetBodyCell>{item.reason || "-"}</BudgetBodyCell>
                                  <BudgetBodyCell>{item.name || "-"}</BudgetBodyCell>
                                  <BudgetBodyCell>
                                    {activePrepaidContent.approvalAmount
                                      ? `${activePrepaidContent.approvalAmount}`
                                      : "-"}
                                  </BudgetBodyCell>
                                  <BudgetBodyCell>-</BudgetBodyCell>
                                  <BudgetBodyCell>-</BudgetBodyCell>
                                </tr>
                              ))}
                              <tr>
                                <BudgetTotalLabelCell colSpan={4}>합계</BudgetTotalLabelCell>
                                <BudgetTotalValueCell>
                                  {activePrepaidContent.approvalAmount
                                    ? `${activePrepaidContent.approvalAmount}`
                                    : "-"}
                                </BudgetTotalValueCell>
                                <BudgetTotalValueCell>-</BudgetTotalValueCell>
                                <BudgetTotalValueCell>-</BudgetTotalValueCell>
                              </tr>
                            </tbody>
                          </BudgetTable>
                        </ResponsiveTableWrap>
                      </Section>

                      <Section>
                        <SectionTitle>품목 내역</SectionTitle>
                        <ResponsiveTableWrap>
                          <BudgetTable>
                            <thead>
                              <tr>
                                <BudgetHeadCell>순번</BudgetHeadCell>
                                <BudgetHeadCell>내용</BudgetHeadCell>
                                <BudgetHeadCell>규격</BudgetHeadCell>
                                <BudgetHeadCell>수량</BudgetHeadCell>
                                <BudgetHeadCell>예상 단가</BudgetHeadCell>
                                <BudgetHeadCell>예상 금액</BudgetHeadCell>
                              </tr>
                            </thead>
                            <tbody>
                              {activePrepaidContent.products.length > 0 ? (
                                activePrepaidContent.products.map((product, index) => (
                                  <tr key={product.id}>
                                    <BudgetBodyCell>{index + 1}</BudgetBodyCell>
                                    <BudgetBodyCell>{product.description || "-"}</BudgetBodyCell>
                                    <BudgetBodyCell>{product.specification || "-"}</BudgetBodyCell>
                                    <BudgetBodyCell>{product.quantity || "0"}</BudgetBodyCell>
                                    <BudgetBodyCell>{product.unitPrice || "0"}</BudgetBodyCell>
                                    <BudgetBodyCell>{product.amount || "0"}</BudgetBodyCell>
                                  </tr>
                                ))
                              ) : (
                                <tr>
                                  <BudgetBodyCell colSpan={6}>-</BudgetBodyCell>
                                </tr>
                              )}
                              <tr>
                                <BudgetTotalLabelCell colSpan={3}>합계</BudgetTotalLabelCell>
                                <BudgetTotalValueCell>
                                  {prepaidQuantityTotal.toLocaleString()}
                                </BudgetTotalValueCell>
                                <BudgetTotalValueCell>-</BudgetTotalValueCell>
                                <BudgetTotalValueCell>
                                  {prepaidAmountTotal.toLocaleString()}
                                </BudgetTotalValueCell>
                              </tr>
                            </tbody>
                          </BudgetTable>
                        </ResponsiveTableWrap>
                      </Section>

                      <Section>
                        <SectionTitle>결재 & 협조</SectionTitle>
                        <ResponsiveTableWrap>
                          <ApprovalTable>
                            <tbody>
                              <tr>
                                <ApprovalTypeCell rowSpan={2}>결재</ApprovalTypeCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                              </tr>
                              <tr>
                                {activePrepaidContent.approvalEntries.map((entry, index) => (
                                  <Fragment key={`detail-approval-${index}`}>
                                    <ApprovalBodyCell>{entry.position || "-"}</ApprovalBodyCell>
                                    <ApprovalBodyCell>{entry.name || "-"}</ApprovalBodyCell>
                                  </Fragment>
                                ))}
                              </tr>
                              <tr>
                                <ApprovalTypeCell rowSpan={2}>협조</ApprovalTypeCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                              </tr>
                              <tr>
                                {activePrepaidContent.cooperationEntries.map((entry, index) => (
                                  <Fragment key={`detail-cooperation-${index}`}>
                                    <ApprovalBodyCell>{entry.position || "-"}</ApprovalBodyCell>
                                    <ApprovalBodyCell>{entry.name || "-"}</ApprovalBodyCell>
                                  </Fragment>
                                ))}
                              </tr>
                            </tbody>
                          </ApprovalTable>
                        </ResponsiveTableWrap>
                      </Section>

                      <Section>
                        <SectionTitle>영수증</SectionTitle>
                        <AttachmentDownloadList
                          attachments={prepaidReceiptAttachments}
                          emptyText="첨부된 파일이 없습니다."
                        />
                      </Section>
                    </>
                  ) : (
                    <DetailTable>
                      <thead>
                        <tr>
                          <th>거래처</th>
                          <th>품목</th>
                          <th>개수</th>
                          <th>결제 사유</th>
                          <th>결제 금액</th>
                          <th>영수증</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detailItems.map((item, index) => (
                          <tr key={`${item.id}-${index}`}>
                            <td>{item.vendorName ?? "-"}</td>
                            <td>{item.name}</td>
                            <td>{typeof item.quantity === "number" ? item.quantity : "-"}</td>
                            <td>{item.reason}</td>
                            <td>{formatAmount(item.price)}</td>
                            <td>
                              {item.receipt ? (
                                <InlineReceiptLink
                                  href={item.receipt.fileUrl ?? "#"}
                                  download={getReceiptName(item.receipt)}
                                >
                                  {getReceiptName(item.receipt)}
                                  <ReceiptIcon aria-hidden="true">
                                    <IconDownload size={12} stroke={2.25} />
                                  </ReceiptIcon>
                                </InlineReceiptLink>
                              ) : (
                                "-"
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </DetailTable>
                  )}
                </Section>
              )}

              <Section>
                <SectionTitle>현재 거래처별 잔액</SectionTitle>
                <VendorBalanceTable>
                  <tbody>
                    {vendorNames.map((vendorName) => {
                      const balance = vendorBalances.find((item) => item.vendorName === vendorName);

                      return (
                        <tr key={vendorName}>
                          <th scope="row">{vendorName}</th>
                          <td>{formatAmount(balance?.balance)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </VendorBalanceTable>
              </Section>

              <Section>
                <SectionTitle>신청 현황</SectionTitle>
                <StatusField $status={request.status}>{getStatusLabel(request.status)}</StatusField>
                {request.status === "REJECTED" ? (
                  <RejectReason>거절 사유: {request.note?.trim() || "-"}</RejectReason>
                ) : null}
              </Section>

              {canShowReportSection ? (
                <ReportForm onSubmit={handleReportSubmit}>
                  {requestPaymentType === "PREPAID" ? (
                    <DetailSectionHeader>
                      <SectionTitle>
                        {isReportEditing ? "구매 완료 보고 수정" : "구매 완료 보고"}
                      </SectionTitle>
                      {canEditPurchaseReport &&
                      request?.status !== "CONFIRMED" &&
                      !isReportEditing ? (
                        <ReportEditTextButton type="button" onClick={startReportEditing}>
                          수정
                        </ReportEditTextButton>
                      ) : null}
                    </DetailSectionHeader>
                  ) : (
                    <SectionTitle>
                      {isReportEditing ? "구매 완료 보고 수정" : "구매 완료 보고"}
                    </SectionTitle>
                  )}
                  <ResponsiveTableWrap>
                    <ReportTable>
                      <thead>
                        <tr>
                          <ReportHeadCell>품목</ReportHeadCell>
                          <ReportHeadCell>거래처</ReportHeadCell>
                          <ReportHeadCell>결제 금액</ReportHeadCell>
                          {requestPaymentType === "PREPAID" ? (
                            <ReportHeadCell>지급 구분</ReportHeadCell>
                          ) : null}
                          <ReportHeadCell>영수증</ReportHeadCell>
                        </tr>
                      </thead>
                      <tbody>
                        {displayedReportItems.map((item, index) => (
                          <tr key={item.itemId}>
                            <ReportBodyCell>
                              <ReportInlineText id={`reportName-${item.itemId}`}>
                                {item.name ||
                                  (activeReportItems.length > 1 ? `품목 ${index + 1}` : "품목")}
                              </ReportInlineText>
                            </ReportBodyCell>
                            <ReportBodyCell>
                              {isPrepaidReportReadOnly ? (
                                <ReportInlineText>{item.vendorName || "-"}</ReportInlineText>
                              ) : (
                                <ReportSelect
                                  id={`vendor-${item.itemId}`}
                                  value={
                                    item.vendorId && item.vendorId !== reportCustomOptionValue
                                      ? item.vendorId
                                      : item.vendorName.trim().length > 0
                                        ? reportCustomOptionValue
                                        : ""
                                  }
                                  onChange={(event) => {
                                    if (event.target.value === reportCustomOptionValue) {
                                      openCustomReportFieldModal("vendor", item.itemId);
                                      return;
                                    }

                                    const vendor = vendorOptions.find(
                                      (option) => String(option.id) === event.target.value,
                                    );

                                    updateReportItem(item.itemId, {
                                      vendorId: event.target.value,
                                      vendorName: vendor?.name ?? "",
                                    });
                                  }}
                                >
                                  <option value="">거래처 선택</option>
                                  {vendorOptions.map((vendor) => (
                                    <option key={vendor.id} value={vendor.id}>
                                      {vendor.name}
                                    </option>
                                  ))}
                                  <option value={reportCustomOptionValue}>직접 입력</option>
                                </ReportSelect>
                              )}
                            </ReportBodyCell>
                            <ReportBodyCell>
                              {isPrepaidReportReadOnly ? (
                                <ReportInlineText>
                                  {item.price.trim().length > 0
                                    ? `${Number(item.price).toLocaleString()}원`
                                    : "-"}
                                </ReportInlineText>
                              ) : (
                                <ReportInput
                                  id={`price-${item.itemId}`}
                                  type="number"
                                  min="1"
                                  inputMode="numeric"
                                  placeholder="0"
                                  value={item.price}
                                  onChange={(event) =>
                                    updateReportItem(item.itemId, { price: event.target.value })
                                  }
                                />
                              )}
                            </ReportBodyCell>
                            {requestPaymentType === "PREPAID" ? (
                              <ReportBodyCell>
                                {isPrepaidReportReadOnly ? (
                                  <ReportInlineText>{item.paymentMethod || "-"}</ReportInlineText>
                                ) : (
                                  <ReportSelect
                                    value={
                                      item.paymentMethod &&
                                      !paymentMethodOptions.includes(
                                        item.paymentMethod as (typeof paymentMethodOptions)[number],
                                      )
                                        ? reportCustomOptionValue
                                        : item.paymentMethod
                                    }
                                    onChange={(event) => {
                                      if (event.target.value === reportCustomOptionValue) {
                                        openCustomReportFieldModal("paymentMethod", item.itemId);
                                        return;
                                      }

                                      updateReportItem(item.itemId, {
                                        paymentMethod: event.target.value,
                                      });
                                    }}
                                  >
                                    <option value="">지급 구분 선택</option>
                                    {paymentMethodOptions.map((option) => (
                                      <option key={option} value={option}>
                                        {option}
                                      </option>
                                    ))}
                                  </ReportSelect>
                                )}
                              </ReportBodyCell>
                            ) : null}
                            <ReportBodyCell>
                              {isPrepaidReportReadOnly ? (
                                item.receiptFileUrl || item.receiptPreviewUrl ? (
                                  <InlineReceiptLink
                                    href={item.receiptFileUrl ?? item.receiptPreviewUrl ?? "#"}
                                    download={item.receiptFileName || "영수증"}
                                  >
                                    {item.receiptFileName || "영수증"}
                                    <ReceiptIcon aria-hidden="true">
                                      <IconDownload size={12} stroke={2.25} />
                                    </ReceiptIcon>
                                  </InlineReceiptLink>
                                ) : (
                                  <ReportInlineText>{item.receiptFileName || "-"}</ReportInlineText>
                                )
                              ) : (
                                <UploadControl>
                                  <UploadInput
                                    id={`receipt-${item.itemId}`}
                                    type="file"
                                    onChange={(event) => handleReceiptChange(item.itemId, event)}
                                  />
                                  <UploadBox htmlFor={`receipt-${item.itemId}`}>
                                    <IconFilePlus size={20} stroke={1.8} aria-hidden="true" />
                                    <span>{item.receiptFileName || "파일 추가하기"}</span>
                                  </UploadBox>
                                </UploadControl>
                              )}
                            </ReportBodyCell>
                          </tr>
                        ))}
                      </tbody>
                    </ReportTable>
                  </ResponsiveTableWrap>
                  {!isPrepaidReportReadOnly ? (
                    <ReportActionRow>
                      <ReportSubmitButton type="submit" disabled={!canSubmitReport}>
                        {reportMutation.isPending
                          ? isReportEditing
                            ? "수정 중"
                            : "보고 중"
                          : isReportEditing
                            ? "수정 완료"
                            : "구매 완료 보고하기"}
                      </ReportSubmitButton>
                      {isReportEditing ? (
                        <CancelEditButton
                          type="button"
                          disabled={reportMutation.isPending}
                          onClick={cancelReportEditing}
                        >
                          취소
                        </CancelEditButton>
                      ) : null}
                    </ReportActionRow>
                  ) : null}
                </ReportForm>
              ) : null}

              {customReportFieldModal ? (
                <ModalOverlay role="presentation">
                  <ModalCard
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="report-custom-input-modal-title"
                  >
                    <ModalTitle id="report-custom-input-modal-title">
                      {customReportFieldModal.field === "vendor"
                        ? "거래처 직접 입력"
                        : "지급 구분 직접 입력"}
                    </ModalTitle>
                    <ModalInput
                      value={customReportFieldDraft}
                      onChange={(event) => setCustomReportFieldDraft(event.target.value)}
                      placeholder={
                        customReportFieldModal.field === "vendor" ? "거래처 입력" : "지급 구분 입력"
                      }
                      autoFocus
                    />
                    <ModalActionRow>
                      <ModalButton type="button" onClick={closeCustomReportFieldModal}>
                        취소
                      </ModalButton>
                      <ModalButton
                        type="button"
                        $variant="primary"
                        onClick={confirmCustomReportFieldModal}
                        disabled={customReportFieldDraft.trim().length === 0}
                      >
                        확인
                      </ModalButton>
                    </ModalActionRow>
                  </ModalCard>
                </ModalOverlay>
              ) : null}
            </ContentColumn>
          ) : null}
        </Content>
      </Stage>
    </Main>
  );
}

const Main = styled.main`
  min-height: calc(100vh - ${layout.headerHeight});
  background-color: ${colors.white};
`;

const Stage = styled.div`
  display: flex;
  width: 100%;
  max-width: 80rem;
  min-height: calc(100vh - ${layout.headerHeight});
  margin: 0 auto;
  background-color: ${colors.white};

  @media (min-width: 120rem) {
    max-width: 120rem;
    min-height: calc(100vh - 7.1875rem);
  }

  @media (max-width: ${layout.breakpointTablet}) {
    flex-direction: column;
  }
`;

const Content = styled.section`
  flex: 1;
  min-width: 0;
  padding: 1.8125rem 3.125rem 4rem;

  @media (min-width: 120rem) {
    padding: 2.75rem 4.6875rem 6rem;
  }

  @media (max-width: ${layout.breakpointTablet}) {
    padding: ${spacing.space32} ${spacing.space20} ${spacing.space40};
  }

  @media (max-width: ${layout.breakpointMobile}) {
    padding-inline: ${spacing.space16};
  }
`;

const Actions = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: ${spacing.space20};
  margin-bottom: 2.25rem;

  @media (min-width: 120rem) {
    gap: 1.875rem;
    margin-bottom: 3rem;
  }

  @media (max-width: ${layout.breakpointMobile}) {
    flex-wrap: wrap;
  }
`;

const ActionGroup = styled.div`
  display: flex;
  align-items: center;
  gap: ${spacing.space20};

  @media (max-width: ${layout.breakpointMobile}) {
    flex-wrap: wrap;
  }
`;

const ContentColumn = styled.article`
  display: flex;
  flex-direction: column;
  gap: ${spacing.space20};

  @media (min-width: 120rem) {
    gap: 1.875rem;
  }
`;

const DateBar = styled.div`
  display: flex;
  justify-content: flex-end;
  min-height: 2.6875rem;
  padding: 0.8125rem ${spacing.space12};
  border-bottom: 1px solid #a9a9a9;
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 400;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    min-height: 4rem;
    padding: ${spacing.space20};
    font-size: ${typography.fontSize20};
  }
`;

const BaseAction = styled.button<{ $variant?: "default" | "danger" | "edit" }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 3.9375rem;
  min-height: 2.6875rem;
  border: 1px solid
    ${({ $variant }) =>
      $variant === "danger" ? colors.notice : $variant === "edit" ? colors.point : "transparent"};
  border-radius: ${radii.radius15};
  background-color: ${({ $variant }) =>
    $variant === "danger" || $variant === "edit" ? colors.white : colors.point};
  padding: 0.8125rem ${spacing.space20};
  color: ${({ $variant }) =>
    $variant === "danger" ? colors.notice : $variant === "edit" ? colors.point : colors.white};
  font-size: ${typography.fontSize14};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
  text-decoration: none;
  cursor: pointer;

  &:disabled {
    opacity: 0.45;
    filter: saturate(0.7);
    cursor: not-allowed;
  }

  &:not(:disabled):hover {
    background-color: ${({ $variant }) =>
      $variant === "danger"
        ? colors.noticeSoft
        : $variant === "edit"
          ? colors.pointSoft
          : "#76bd49"};
  }

  @media (min-width: 120rem) {
    min-width: 5.9375rem;
    min-height: 4rem;
    padding: ${spacing.space20} 1.875rem;
    font-size: ${typography.fontSize20};
  }
`;

const ActionButton = styled(BaseAction)``;

const ListButton = styled(Link)`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 3.9375rem;
  min-height: 2.6875rem;
  border: 1px solid ${colors.border};
  border-radius: ${radii.radius15};
  background-color: ${colors.background};
  padding: 0.8125rem ${spacing.space20};
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
  text-decoration: none;

  &:hover {
    filter: brightness(0.97);
  }

  @media (min-width: 120rem) {
    min-width: 5.9375rem;
    min-height: 4rem;
    padding: ${spacing.space20} 1.875rem;
    font-size: ${typography.fontSize20};
  }
`;

const CancelTopButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 3.9375rem;
  min-height: 2.6875rem;
  border: 1px solid ${colors.border};
  border-radius: ${radii.radius15};
  background-color: ${colors.background};
  padding: 0.8125rem ${spacing.space20};
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
  cursor: pointer;

  &:hover {
    filter: brightness(0.97);
  }

  @media (min-width: 120rem) {
    min-width: 5.9375rem;
    min-height: 4rem;
    padding: ${spacing.space20} 1.875rem;
    font-size: ${typography.fontSize20};
  }
`;

const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${spacing.space12};

  @media (min-width: 120rem) {
    gap: ${spacing.space20};
  }
`;

const Label = styled.h2`
  margin: 0;
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

const SectionTitle = styled.h2`
  margin: 0;
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

const RequiredMarker = styled.span`
  margin-left: ${spacing.space4};
  color: ${colors.notice};
`;

const RequiredFieldGuide = styled.p`
  margin: 0;
  color: ${colors.notice};
  font-size: ${typography.fontSize13};
  line-height: ${typography.lineHeight150};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize18};
  }
`;

const ReceiptSectionDescription = styled.p`
  margin: 0;
  color: ${colors.placeholder};
  font-size: ${typography.fontSize13};
  line-height: ${typography.lineHeight150};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize18};
  }
`;

const DetailSectionHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${spacing.space20};
`;

const ReportEditTextButton = styled.button`
  border: 0;
  padding: 0;
  background: transparent;
  color: #b3b3b3;
  font-size: ${typography.fontSize14};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
  text-decoration: underline;
  text-underline-offset: 0.125rem;
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    color: ${colors.point};
  }

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

const Field = styled.div`
  display: flex;
  align-items: center;
  min-height: 2.6875rem;
  min-width: 0;
  background-color: #f7f7f7;
  padding: 0.8125rem ${spacing.space12};
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 400;
  line-height: ${typography.lineHeight130};
  overflow-wrap: anywhere;

  @media (min-width: 120rem) {
    min-height: 4rem;
    padding: ${spacing.space20};
    font-size: ${typography.fontSize20};
  }
`;

const InfoRow = styled.div`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: ${spacing.space12};

  @media (min-width: 120rem) {
    gap: ${spacing.space20};
  }

  @media (max-width: ${layout.breakpointMobile}) {
    grid-template-columns: 1fr;
  }
`;

const InlineLabel = styled.span`
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};
  white-space: nowrap;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

const InlineField = styled(Field)``;

const ApprovalNumberRow = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
  gap: ${spacing.space12};

  @media (min-width: 120rem) {
    gap: ${spacing.space20};
  }

  @media (max-width: ${layout.breakpointMobile}) {
    grid-template-columns: 1fr;
  }
`;

const ApprovalNumberField = styled(Field)``;

const ResponsiveTableWrap = styled.div`
  width: 100%;
  overflow-x: auto;
`;

const tableCellBase = `
  border: 1px solid ${colors.borderStrong};
  padding: ${spacing.space12};
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};
  vertical-align: middle;

  @media (min-width: 120rem) {
    padding: ${spacing.space20};
    font-size: ${typography.fontSize20};
  }
`;

const SummaryTable = styled.table`
  width: 100%;
  min-width: 48rem;
  border-collapse: collapse;
  table-layout: fixed;
`;

const SummaryLabelCell = styled.th`
  ${tableCellBase}
  width: 10rem;
  background-color: ${colors.background};
  font-weight: 600;
  text-align: center;
`;

const SummaryValueCell = styled.td`
  ${tableCellBase}
  background-color: ${colors.white};
`;

const SummaryWideCell = styled(SummaryValueCell)`
  min-height: 10rem;
`;

const SummaryReadOnlyBlock = styled.pre`
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-height: 9rem;
  margin: 0;
  padding: 0;
  white-space: pre-wrap;
  word-break: break-word;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};
  font-family: inherit;

  @media (min-width: 120rem) {
    min-height: 12rem;
    font-size: ${typography.fontSize20};
  }
`;

const SummaryTextareaInput = styled.textarea`
  width: 100%;
  min-height: 9rem;
  border: 0;
  resize: vertical;
  background-color: transparent;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight150};
  outline: none;

  @media (min-width: 120rem) {
    min-height: 12rem;
    font-size: ${typography.fontSize20};
  }
`;

const SummaryCellInput = styled.input`
  width: 100%;
  border: 0;
  background-color: transparent;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  outline: none;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

const SummaryCellSelect = styled.select`
  width: 100%;
  border: 0;
  background-color: transparent;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  outline: none;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

const BudgetTable = styled.table`
  width: 100%;
  min-width: 58rem;
  border-collapse: collapse;
  table-layout: fixed;
`;

const BudgetHeadCell = styled.th`
  ${tableCellBase}
  background-color: ${colors.background};
  font-weight: 600;
  text-align: center;
`;

const BudgetBodyCell = styled.td`
  ${tableCellBase}
  text-align: center;
`;

const BudgetTotalLabelCell = styled(BudgetBodyCell)`
  background-color: ${colors.background};
  font-weight: 600;
`;

const BudgetTotalValueCell = styled(BudgetBodyCell)`
  font-weight: 600;
`;

const BudgetInlineInput = styled.input`
  width: 100%;
  border: 0;
  background-color: transparent;
  text-align: center;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  outline: none;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

const BudgetInlineSelect = styled.select`
  width: 100%;
  border: 0;
  background-color: transparent;
  text-align: center;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  outline: none;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

const BudgetInlineValue = styled.span`
  display: block;
  width: 100%;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  text-align: center;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

const ApprovalTable = styled.table`
  width: 100%;
  min-width: 46rem;
  border-collapse: collapse;
  table-layout: fixed;
`;

const ApprovalTypeCell = styled.th`
  ${tableCellBase}
  width: 6rem;
  background-color: ${colors.background};
  font-weight: 600;
  text-align: center;
`;

const ApprovalHeadCell = styled.th`
  ${tableCellBase}
  background-color: ${colors.background};
  font-weight: 600;
  text-align: center;
`;

const ApprovalBodyCell = styled.td`
  ${tableCellBase}
  text-align: center;
`;

const ApprovalEditableInput = styled.input`
  width: 100%;
  border: 0;
  background-color: transparent;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  text-align: center;
  outline: none;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

const DetailTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  border: 1px solid ${colors.muted};
  color: #000000;
  table-layout: fixed;

  th,
  td {
    padding: ${spacing.space12};
    border: 1px solid ${colors.muted};
    font-size: ${typography.fontSize14};
    line-height: ${typography.lineHeight150};
    overflow-wrap: anywhere;
    vertical-align: middle;
  }

  th {
    background-color: ${colors.background};
    font-weight: 600;
    text-align: center;
  }

  td {
    font-weight: 400;
    text-align: center;
  }

  td:nth-child(4) {
    text-align: left;
  }

  th:nth-child(1),
  th:nth-child(2),
  th:nth-child(5),
  th:nth-child(6) {
    width: 8.25rem;
  }

  th:nth-child(3) {
    width: 6rem;
  }

  @media (min-width: 120rem) {
    th,
    td {
      padding: ${spacing.space20};
      font-size: ${typography.fontSize20};
    }

    th:nth-child(1),
    th:nth-child(2),
    th:nth-child(5),
    th:nth-child(6) {
      width: 12rem;
    }

    th:nth-child(3) {
      width: 8.25rem;
    }
  }
`;

const EditInput = styled.input`
  min-width: 0;
  min-height: 2.6875rem;
  border: 1px solid ${colors.muted};
  background-color: ${colors.white};
  padding: 0.8125rem ${spacing.space12};
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  outline: none;

  @media (min-width: 120rem) {
    min-height: 4rem;
    padding: ${spacing.space20};
    font-size: ${typography.fontSize20};
  }
`;

const EditSelect = styled.select`
  min-width: 0;
  border: 1px solid #c0c0c0;
  background-color: ${colors.white};
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  outline: none;
  appearance: none;
  padding: 0.8125rem ${spacing.space32} 0.8125rem ${spacing.space12};
  background-image: url("data:image/svg+xml,%3Csvg width='12' height='8' viewBox='0 0 12 8' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1.5L6 6.5L11 1.5' stroke='%23000000' stroke-width='1.5' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-position: right ${spacing.space12} center;
  background-repeat: no-repeat;

  @media (min-width: 120rem) {
    min-height: 4rem;
    padding: ${spacing.space20} 3rem ${spacing.space20} ${spacing.space20};
    font-size: ${typography.fontSize20};
    background-position: right ${spacing.space20} center;
  }
`;

const EditItemList = styled.div`
  display: flex;
  flex-direction: column;
  margin-top: -${spacing.space8};
`;

const EditItemBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${spacing.space12};
  padding: ${spacing.space20} 0;
  border-bottom: 1px solid #bcbcbc;

  &:first-child {
    padding-top: ${spacing.space8};
  }

  @media (min-width: 120rem) {
    gap: ${spacing.space20};
    padding-top: ${spacing.space20};
    padding-bottom: 1.875rem;

    &:first-child {
      padding-top: ${spacing.space12};
    }
  }
`;

const ItemFieldRow = styled.div`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: ${spacing.space12};

  @media (min-width: 120rem) {
    gap: ${spacing.space20};
  }

  @media (max-width: ${layout.breakpointMobile}) {
    grid-template-columns: 1fr;
  }
`;

const ItemLabel = styled.label`
  min-width: 4rem;
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};
  white-space: nowrap;

  @media (min-width: 120rem) {
    min-width: 6.125rem;
    font-size: ${typography.fontSize20};
  }
`;

const PaymentTypeGroup = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${spacing.space8};
`;

const PaymentTypeOption = styled.label`
  display: inline-flex;
  align-items: center;
  gap: ${spacing.space8};
  min-height: 1rem;
  background-color: ${colors.white};
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};
  cursor: pointer;
  margin-right: 1rem;

  input {
    accent-color: ${colors.point};
  }

  @media (min-width: 120rem) {
    min-height: 2rem;
    font-size: ${typography.fontSize20};
    margin-right: 2rem;
  }
`;

const EditItemActionRow = styled.div`
  display: flex;
  justify-content: flex-end;
`;

const AddItemButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 2.125rem;
  border: 0;
  background-color: ${colors.background};
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};
  cursor: pointer;

  @media (min-width: 120rem) {
    min-height: 3.125rem;
    font-size: ${typography.fontSize20};
  }
`;

const DeleteItemButton = styled(AddItemButton)`
  width: 9rem;
  border-color: #e45a52;
  background-color: #fde4e2;
  color: #da3a30;

  @media (min-width: 120rem) {
    width: 12rem;
  }
`;

const MiniDeleteButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border: 0;
  border-radius: 50%;
  background-color: ${colors.noticeSoft};
  color: ${colors.notice};
  cursor: pointer;

  @media (min-width: 120rem) {
    width: 3rem;
    height: 3rem;
  }
`;

const VendorBalanceTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  border: 1px solid ${colors.muted};
  table-layout: fixed;

  th,
  td {
    width: 50%;
    padding: ${spacing.space12};
    border: 1px solid ${colors.muted};
    color: #000000;
    font-size: ${typography.fontSize14};
    line-height: ${typography.lineHeight130};
  }

  th {
    background-color: ${colors.background};
    font-weight: 600;
    text-align: left;
  }

  td {
    font-weight: 600;
    text-align: right;
  }

  @media (min-width: 120rem) {
    th,
    td {
      padding: ${spacing.space20};
      font-size: ${typography.fontSize20};
    }
  }
`;

const StateMessage = styled.p`
  margin: 0 0 ${spacing.space20};
  color: ${colors.muted};
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight150};
`;

const ReceiptIcon = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 1.25rem;
  height: 1.25rem;
  border-radius: 50%;
  background-color: ${colors.point};
  color: ${colors.white};

  svg {
    width: 0.75rem;
    height: 0.75rem;
  }

  @media (min-width: 120rem) {
    width: 2rem;
    height: 2rem;

    svg {
      width: 1.25rem;
      height: 1.25rem;
    }
  }
`;

const StatusField = styled(Field)<{ $status?: PurchaseRequestStatus }>`
  width: fit-content;
  justify-content: center;
  border-radius: ${radii.radius15};
  background-color: #fbf4d7;
  padding-inline: ${spacing.space20};
  color: ${({ $status }) => getStatusTone($status)};
  font-weight: 600;

  @media (min-width: 120rem) {
    padding-inline: 1.875rem;
  }
`;

const RejectReason = styled.p`
  margin: 0;
  color: ${colors.notice};
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight150};

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

const InlineReceiptLink = styled.a`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${spacing.space8};
  color: #000000;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 0.125rem;

  @media (min-width: 120rem) {
    gap: ${spacing.space12};
  }
`;

const ReportForm = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${spacing.space12};
  padding-top: ${spacing.space20};
  border-top: 1px solid ${colors.borderStrong};

  @media (min-width: 120rem) {
    gap: ${spacing.space20};
    padding-top: 1.875rem;
  }
`;

const ReportTable = styled.table`
  width: 100%;
  min-width: 44rem;
  border-collapse: collapse;
  table-layout: fixed;
`;

const ReportHeadCell = styled.th`
  ${tableCellBase}
  background-color: ${colors.background};
  font-weight: 600;
  text-align: center;
`;

const ReportBodyCell = styled.td`
  ${tableCellBase}
  text-align: center;
`;

const ReportInput = styled.input`
  width: 100%;
  border: 0;
  background-color: transparent;
  padding: 0;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  text-align: center;
  outline: none;

  &::placeholder {
    color: #b1b1b1;
  }

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

const ReportInlineText = styled.div`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: transparent;
  padding: 0;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  overflow-wrap: anywhere;

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};
  }
`;

const ReportActionRow = styled.div`
  display: flex;
  align-items: center;
  gap: ${spacing.space12};
  flex-wrap: wrap;
`;

const ReportSelect = styled.select`
  width: 100%;
  border: 0;
  background-color: transparent;
  appearance: none;
  padding: 0 ${spacing.space24} 0 0;
  color: #000000;
  font-size: ${typography.fontSize14};
  line-height: ${typography.lineHeight130};
  text-align: center;
  text-align-last: center;
  outline: none;
  background-image: url("data:image/svg+xml,%3Csvg width='12' height='8' viewBox='0 0 12 8' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1.5L6 6.5L11 1.5' stroke='%23000000' stroke-width='1.5' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-position: right ${spacing.space8} center;
  background-repeat: no-repeat;

  @media (min-width: 120rem) {
    padding-right: 2rem;
    font-size: ${typography.fontSize20};
    background-position: right ${spacing.space12} center;
  }
`;

const UploadControl = styled.div`
  display: flex;
  justify-content: center;
`;

const UploadInput = styled.input`
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
`;

const UploadBox = styled.label`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${spacing.space8};
  padding: 0;
  background-color: transparent;
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
  cursor: pointer;

  span {
    max-width: 10rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize20};

    svg {
      width: 1.5rem;
      height: 1.5rem;
    }
  }
`;

const ModalOverlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: ${spacing.space20};
  background-color: rgba(0, 0, 0, 0.4);
`;

const ModalCard = styled.div`
  width: min(100%, 28rem);
  display: flex;
  flex-direction: column;
  gap: ${spacing.space16};
  border-radius: ${radii.radius20};
  background-color: ${colors.white};
  padding: ${spacing.space24};
  box-shadow: 0 1rem 2rem rgba(0, 0, 0, 0.16);
`;

const ModalTitle = styled.h3`
  margin: 0;
  color: #000000;
  font-size: ${typography.fontSize18};
  font-weight: 700;
  line-height: ${typography.lineHeight130};
`;

const ModalInput = styled.input`
  width: 100%;
  min-width: 0;
  border: 1px solid #c0c0c0;
  background-color: ${colors.white};
  padding: 0.8125rem ${spacing.space12};
  color: #000000;
  font-size: ${typography.fontSize14};
  font-weight: 400;
  line-height: ${typography.lineHeight130};
  outline: none;

  &::placeholder {
    color: #b1b1b1;
  }

  @media (min-width: 120rem) {
    font-size: ${typography.fontSize18};
  }
`;

const ModalActionRow = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: ${spacing.space12};
`;

const ModalButton = styled.button<{ $variant?: "primary" }>`
  min-width: 5rem;
  min-height: 2.5rem;
  border: 1px solid ${({ $variant }) => ($variant === "primary" ? colors.point : colors.border)};
  border-radius: ${radii.radius12};
  background-color: ${({ $variant }) => ($variant === "primary" ? colors.point : colors.white)};
  color: ${({ $variant }) => ($variant === "primary" ? colors.white : colors.text)};
  font-size: ${typography.fontSize14};
  font-weight: 600;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const ReportSubmitButton = styled.button`
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 2.6875rem;
  border: 1px solid ${colors.point};
  border-radius: ${radii.radius15};
  background-color: ${colors.white};
  padding: 0.8125rem ${spacing.space20};
  color: ${colors.point};
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};
  cursor: pointer;

  &:disabled {
    opacity: 0.45;
    filter: saturate(0.7);
    cursor: not-allowed;
  }

  &:not(:disabled):hover {
    background-color: ${colors.pointSoft};
  }

  @media (min-width: 120rem) {
    min-height: 4rem;
    padding: ${spacing.space20} 1.875rem;
    font-size: ${typography.fontSize20};
  }
`;

const CancelEditButton = styled(ReportSubmitButton)`
  border: 1px solid ${colors.border};
  background-color: ${colors.background};
  color: ${colors.text};

  &:not(:disabled):hover {
    background-color: ${colors.border};
  }
`;
