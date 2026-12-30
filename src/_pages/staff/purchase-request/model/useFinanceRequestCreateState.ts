"use client";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { getClassrooms } from "@fsd/entities/organization/classroom";
import { getDepartments } from "@fsd/entities/organization/department";
import { createPurchaseRequestWithProposal } from "@fsd/features/purchasing/create-purchase-request";
import type { CreatePurchaseRequestDto } from "@fsd/entities/requests/purchase-request";
import { getVendors, vendorQueryKeys } from "@fsd/entities/vendor";
import { getInvalidProposalReceiptImages } from "./proposalReceiptFiles";
import { extractApiErrorMessage } from "@fsd/shared/api";
import { purchaseRequestQueryKeys } from "@fsd/entities/requests/purchase-request";
import {
  fallbackVendorNames,
  unitBusinessLabel,
  paymentAccountValueMap,
  budgetCategoryValueMap,
  calculationDetailValueMap,
  autoResizeTextarea,
  PaymentType,
  FinanceItemForm,
  PrepaidProductForm,
  ApprovalEntry,
  AffiliationOption,
  initialItem,
  initialPrepaidProduct,
  initialApprovalEntries,
  initialCooperationEntries,
  getTodayInputValue,
  getPrepaidSummaryTemplate,
  parseAmount,
  getPolicyProjectLabel,
  isPresetDetailBusiness,
  isPresetPaymentAccount,
  FinanceRequestCreatePageProps,
} from "./FinanceRequestCreatePageConfig";

export function useFinanceRequestCreateState({ user, authStatus }: FinanceRequestCreatePageProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [affiliationValue, setAffiliationValue] = useState("");
  const [paymentType, setPaymentType] = useState<PaymentType>("ACTUAL");
  const [items, setItems] = useState<FinanceItemForm[]>([initialItem]);
  const [prepaidSummary, setPrepaidSummary] = useState(() =>
    getPrepaidSummaryTemplate(getTodayInputValue()),
  );
  const prepaidSummaryRef = useRef<HTMLTextAreaElement | null>(null);
  const [paymentAccount, setPaymentAccount] = useState("");
  const [requestDepartmentId, setRequestDepartmentId] = useState("");
  const [approvalDate, setApprovalDate] = useState(getTodayInputValue);
  const [detailBusiness, setDetailBusiness] = useState<string>("");
  const [customFieldModal, setCustomFieldModal] = useState<{
    field: "topDetailBusiness" | "budgetReason" | "budgetName" | "paymentAccount";
    itemId?: number;
  } | null>(null);
  const [customFieldDraft, setCustomFieldDraft] = useState("");
  const [approvalAmount, setApprovalAmount] = useState("");
  const [prepaidProducts, setPrepaidProducts] = useState<PrepaidProductForm[]>([
    initialPrepaidProduct,
  ]);
  const [receiptFiles, setReceiptFiles] = useState<File[]>([]);
  const [approvalEntries, setApprovalEntries] = useState<ApprovalEntry[]>(initialApprovalEntries);
  const [cooperationEntries, setCooperationEntries] =
    useState<ApprovalEntry[]>(initialCooperationEntries);
  const previousApplicantNameRef = useRef("");
  const [previousDepartmentName, setPreviousDepartmentName] = useState<string | undefined>();

  function addReceiptFiles(files: File[]) {
    const invalidFiles = getInvalidProposalReceiptImages(files);

    if (invalidFiles.length > 0) {
      toast.error("영수증은 JPG, PNG, GIF, WEBP 이미지 파일만 첨부할 수 있습니다.");
    }

    const validFiles = files.filter((file) => !invalidFiles.includes(file));
    if (validFiles.length > 0) {
      setReceiptFiles((current) => [...current, ...validFiles]);
    }
  }

  useEffect(() => {
    autoResizeTextarea(prepaidSummaryRef.current);
  }, [prepaidSummary]);

  const { data: classroomData } = useQuery({
    queryKey: ["classrooms", "finance-request-create"],
    queryFn: () => getClassrooms({ page: 0, size: 100 }),
    retry: false,
  });
  const { data: departmentData } = useQuery({
    queryKey: ["departments", "finance-request-create"],
    queryFn: () => getDepartments(),
    retry: false,
  });
  const { data: vendorData } = useQuery({
    queryKey: vendorQueryKeys.list(),
    queryFn: () => getVendors(),
    retry: false,
  });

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
  const selectedAffiliation = affiliationOptions.find(
    (option) => option.value === affiliationValue,
  );
  const selectedDepartment = departments.find(
    (department) => String(department.id) === requestDepartmentId,
  );

  const departmentName = selectedDepartment?.name;
  if (previousDepartmentName !== departmentName) {
    setPreviousDepartmentName(departmentName);
    const position = departmentName && departmentName !== "총무부" ? `${departmentName}장` : "";
    setCooperationEntries((current) =>
      current.map((entry, index) => (index === 0 ? { ...entry, position } : entry)),
    );
  }
  const vendorBalances = useMemo(
    () =>
      vendorData?.length
        ? vendorData.map((vendor) => ({
            name: vendor.name ?? "-",
            balance: vendor.balance,
          }))
        : fallbackVendorNames.map((name) => ({ name, balance: undefined })),
    [vendorData],
  );

  const mutation = useMutation({
    mutationFn: (body: CreatePurchaseRequestDto) =>
      createPurchaseRequestWithProposal(
        body,
        paymentType === "PREPAID"
          ? {
              buildProposal: () => ({
                proposalTitle: body.title,
                resolutionTitle: body.title,
                completionDate: approvalDate,
                draftApprovals: approvalEntries,
                resolutionApprovals: approvalEntries,
                draftCooperations: cooperationEntries,
                overview: prepaidSummary.trim(),
                policyProject: getPolicyProjectLabel(approvalDate),
                unitProject: unitBusinessLabel,
                detailProject: detailBusiness,
                ...(selectedDepartment?.id != null
                  ? { requestDepartmentId: selectedDepartment.id }
                  : {}),
                proposalDate: approvalDate,
                proposalAmount: approvalAmountValue,
                ...(paymentAccountValueMap[paymentAccount as keyof typeof paymentAccountValueMap]
                  ? {
                      paymentAccount:
                        paymentAccountValueMap[
                          paymentAccount as keyof typeof paymentAccountValueMap
                        ],
                    }
                  : {}),
                budget: {
                  ...(budgetCategoryValueMap[
                    (normalizedItems[0]?.reason ?? "") as keyof typeof budgetCategoryValueMap
                  ]
                    ? {
                        itemCategory:
                          budgetCategoryValueMap[
                            (normalizedItems[0]?.reason ??
                              "") as keyof typeof budgetCategoryValueMap
                          ],
                      }
                    : {
                        itemCategory: "DIRECT_INPUT" as const,
                        customItemCategory: normalizedItems[0]?.reason,
                      }),
                  ...(calculationDetailValueMap[
                    (normalizedItems[0]?.name ?? "") as keyof typeof calculationDetailValueMap
                  ]
                    ? {
                        calculationDetail:
                          calculationDetailValueMap[
                            (normalizedItems[0]?.name ??
                              "") as keyof typeof calculationDetailValueMap
                          ],
                      }
                    : {
                        calculationDetail: "DIRECT_INPUT" as const,
                        customCalculationDetail: normalizedItems[0]?.name,
                      }),
                },
                items: normalizedPrepaidProducts.map((item) => ({
                  content: item.description,
                  specification: item.specification,
                  quantity: item.quantity,
                  estimatedUnitPrice: item.unitPrice,
                  expectedAmountWithinRange: item.amount <= approvalAmountValue,
                })),
              }),
              receiptFiles,
            }
          : undefined,
      ),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: purchaseRequestQueryKeys.list() });
      router.push("/staff/finance-management");
    },
    onError: (error) => {
      toast.error(extractApiErrorMessage(error, "결제 신청서 제출에 실패했습니다."));
    },
  });

  const normalizedItems = items
    .map((item) => ({
      detailBusiness: item.detailBusiness.trim() || undefined,
      name: item.name.trim(),
      quantity:
        paymentType === "PREPAID"
          ? 1
          : item.quantity.trim().length > 0
            ? Number(item.quantity)
            : undefined,
      reason: item.reason.trim() || undefined,
    }))
    .filter((item) => item.name.length > 0);

  const normalizedPrepaidProducts = prepaidProducts
    .map((item) => ({
      description: item.description.trim(),
      specification: item.specification.trim(),
      quantity: parseAmount(item.quantity),
      unitPrice: parseAmount(item.unitPrice),
      amount: parseAmount(item.amount),
    }))
    .filter(
      (item) =>
        item.description.length > 0 ||
        item.specification.length > 0 ||
        item.quantity > 0 ||
        item.unitPrice > 0 ||
        item.amount > 0,
    );

  const quantityTotal = normalizedPrepaidProducts.reduce((sum, item) => sum + item.quantity, 0);
  const amountTotal = normalizedPrepaidProducts.reduce((sum, item) => sum + item.amount, 0);
  const approvalAmountValue = parseAmount(approvalAmount);
  const budgetBalanceTotal = items.reduce((sum, item) => sum + parseAmount(item.budgetBalance), 0);
  const businessBalanceTotal = items.reduce(
    (sum, item) => sum + parseAmount(item.businessBalance),
    0,
  );

  const hasSelectedPaymentType = paymentType === "PREPAID" || paymentType === "ACTUAL";
  const hasRequiredPrepaidBudgetItem =
    items[0]?.name.trim().length > 0 && items[0]?.reason.trim().length > 0;
  const hasRequiredActualItems =
    items.length > 0 &&
    items.every(
      (item) =>
        item.name.trim().length > 0 &&
        item.quantity.trim().length > 0 &&
        Number.isInteger(Number(item.quantity)) &&
        Number(item.quantity) >= 1,
    );

  const canSubmit =
    title.trim().length > 0 &&
    Boolean(selectedAffiliation) &&
    hasSelectedPaymentType &&
    (paymentType === "PREPAID" ? hasRequiredPrepaidBudgetItem : hasRequiredActualItems) &&
    !mutation.isPending;

  const applicantName =
    user?.name ??
    user?.nickname ??
    user?.email ??
    (authStatus === "loading"
      ? "사용자 확인 중"
      : authStatus === "unauthenticated" || authStatus === "error"
        ? "로그인 필요"
        : "이름 정보 없음");
  const applicantNameForApproval =
    applicantName === "사용자 확인 중" ||
    applicantName === "로그인 필요" ||
    applicantName === "이름 정보 없음"
      ? ""
      : applicantName;

  useEffect(() => {
    setApprovalEntries((current) =>
      current.map((entry, index) => {
        if (index === 0) {
          const shouldUpdateName = !entry.name || entry.name === previousApplicantNameRef.current;

          return {
            position: entry.position || "총무",
            name: shouldUpdateName ? applicantNameForApproval : entry.name,
          };
        }

        if (index === 1) {
          return {
            position: entry.position || "교장",
            name: entry.name || "정해웅",
          };
        }

        return entry;
      }),
    );

    previousApplicantNameRef.current = applicantNameForApproval;
  }, [applicantNameForApproval]);

  function updateItem(itemId: number, patch: Partial<FinanceItemForm>) {
    setItems((current) =>
      current.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    );
  }

  function syncDetailBusiness(value: string) {
    setDetailBusiness(value);
    setItems((current) => current.map((item) => ({ ...item, detailBusiness: value })));
  }

  function addItem() {
    if (paymentType === "PREPAID") {
      return;
    }

    setItems((current) => [
      ...current,
      {
        ...initialItem,
        id: Math.max(...current.map((item) => item.id)) + 1,
      },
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

  function updatePrepaidProduct(itemId: number, patch: Partial<PrepaidProductForm>) {
    setPrepaidProducts((current) =>
      current.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    );
  }

  function updatePrepaidProductCalculated(
    itemId: number,
    field: "quantity" | "unitPrice",
    value: string,
  ) {
    setPrepaidProducts((current) =>
      current.map((item) => {
        if (item.id !== itemId) {
          return item;
        }

        const next = { ...item, [field]: value };
        const quantity = parseAmount(next.quantity);
        const unitPrice = parseAmount(next.unitPrice);

        return {
          ...next,
          amount: quantity > 0 && unitPrice > 0 ? String(quantity * unitPrice) : "",
        };
      }),
    );
  }

  function updateApprovalEntry(
    kind: "approval" | "cooperation",
    index: number,
    patch: Partial<ApprovalEntry>,
  ) {
    const setter = kind === "approval" ? setApprovalEntries : setCooperationEntries;

    setter((current) =>
      current.map((entry, entryIndex) => (entryIndex === index ? { ...entry, ...patch } : entry)),
    );
  }

  function openCustomFieldModal(
    field: "topDetailBusiness" | "budgetReason" | "budgetName" | "paymentAccount",
    itemId?: number,
  ) {
    const currentItem = itemId != null ? items.find((item) => item.id === itemId) : undefined;
    const draft =
      field === "topDetailBusiness"
        ? isPresetDetailBusiness(detailBusiness)
          ? ""
          : detailBusiness
        : field === "paymentAccount"
          ? isPresetPaymentAccount(paymentAccount)
            ? ""
            : paymentAccount
          : field === "budgetReason"
            ? (currentItem?.reason ?? "")
            : (currentItem?.name ?? "");

    setCustomFieldDraft(draft);
    setCustomFieldModal({ field, itemId });
  }

  function closeCustomFieldModal() {
    setCustomFieldModal(null);
    setCustomFieldDraft("");
  }

  function confirmCustomFieldModal() {
    const nextValue = customFieldDraft.trim();

    if (!nextValue || !customFieldModal) {
      return;
    }

    if (customFieldModal.field === "topDetailBusiness") {
      syncDetailBusiness(nextValue);
    }

    if (customFieldModal.field === "paymentAccount") {
      setPaymentAccount(nextValue);
    }

    if (customFieldModal.field === "budgetReason" && customFieldModal.itemId != null) {
      updateItem(customFieldModal.itemId, { reason: nextValue, name: "" });
    }

    if (customFieldModal.field === "budgetName" && customFieldModal.itemId != null) {
      updateItem(customFieldModal.itemId, { name: nextValue, quantity: "1" });
    }

    setCustomFieldModal(null);
    setCustomFieldDraft("");
  }

  function addPrepaidProduct() {
    setPrepaidProducts((current) => [
      ...current,
      {
        ...initialPrepaidProduct,
        id: Math.max(...current.map((item) => item.id)) + 1,
      },
    ]);
  }

  function removePrepaidProduct(itemId: number) {
    setPrepaidProducts((current) => {
      if (current.length <= 1) {
        return [{ ...initialPrepaidProduct, id: current[0]?.id ?? 1 }];
      }
      return current.filter((item) => item.id !== itemId);
    });
  }

  function buildActualContent() {
    const itemContent = normalizedItems
      .map((item, index) => {
        const reason = item.reason ? ` - ${item.reason}` : "";
        const quantity = typeof item.quantity === "number" ? ` ${item.quantity}개` : "";
        const paymentTypeLabel = paymentType === "PREPAID" ? "선금 결제" : "실 결제";

        return `${index + 1}. ${item.name}${quantity} / ${paymentTypeLabel}${reason}`;
      })
      .join("\n");

    return `분반: ${selectedAffiliation?.label ?? "-"}\n신청자: ${applicantName}\n결제 유형: 실 결제\n\n${itemContent}`;
  }

  function buildPrepaidContent() {
    const budgetContent = normalizedItems
      .map(
        (item, index) =>
          `${index + 1}. 세부사업: ${item.detailBusiness || detailBusiness || "-"} / 세부 항목: ${item.reason ?? "-"} / 산출 내역: ${item.name}`,
      )
      .join("\n");
    const productContent =
      normalizedPrepaidProducts.length > 0
        ? normalizedPrepaidProducts
            .map(
              (item, index) =>
                `${index + 1}. 내용: ${item.description || "-"} / 규격: ${item.specification || "-"} / 수량: ${item.quantity || 0} / 예상 단가: ${item.unitPrice || 0} / 예상 금액: ${item.amount || 0}`,
            )
            .join("\n")
        : "없음";

    return [
      `분반: ${selectedAffiliation?.label ?? "-"}`,
      `신청자: ${applicantName}`,
      "결제 유형: 선금 결제",
      "",
      `[품의 개요]`,
      prepaidSummary.trim(),
      "",
      `[예산 내역]`,
      budgetContent,
      "",
      `[품목 내역]`,
      productContent,
    ].join("\n");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const selectedOption = selectedAffiliation;

    if (!canSubmit || !selectedOption) {
      return;
    }

    mutation.mutate({
      title: title.trim(),
      content: paymentType === "PREPAID" ? buildPrepaidContent() : buildActualContent(),
      paymentType,
      ...(selectedOption.type === "classroom"
        ? { classroomId: selectedOption.id, departmentId: null }
        : { classroomId: null, departmentId: selectedOption.id }),
      items: normalizedItems.map((item) => ({
        name: item.name,
        quantity: paymentType === "PREPAID" ? 1 : (item.quantity ?? 1),
        reason: item.reason,
        paymentType,
      })),
    });
  }

  return {
    user,
    authStatus,
    title,
    setTitle,
    affiliationValue,
    setAffiliationValue,
    paymentType,
    setPaymentType,
    items,
    setItems,
    prepaidSummary,
    setPrepaidSummary,
    prepaidSummaryRef,
    paymentAccount,
    setPaymentAccount,
    requestDepartmentId,
    setRequestDepartmentId,
    approvalDate,
    setApprovalDate,
    detailBusiness,
    customFieldModal,
    customFieldDraft,
    setCustomFieldDraft,
    approvalAmount,
    setApprovalAmount,
    prepaidProducts,
    receiptFiles,
    setReceiptFiles,
    approvalEntries,
    cooperationEntries,
    addReceiptFiles,
    departments,
    affiliationOptions,
    vendorBalances,
    mutation,
    quantityTotal,
    amountTotal,
    approvalAmountValue,
    budgetBalanceTotal,
    businessBalanceTotal,
    canSubmit,
    applicantName,
    updateItem,
    syncDetailBusiness,
    addItem,
    removeItem,
    updatePrepaidProduct,
    updatePrepaidProductCalculated,
    updateApprovalEntry,
    openCustomFieldModal,
    closeCustomFieldModal,
    confirmCustomFieldModal,
    addPrepaidProduct,
    removePrepaidProduct,
    handleSubmit,
  };
}
