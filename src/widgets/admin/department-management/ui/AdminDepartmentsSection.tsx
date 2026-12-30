"use client";

import {
  DepartmentListSection,
  DepartmentListFrame,
  Pagination,
  PageArrowButton,
  PageNumberButton,
  PanelBackdrop,
  SlidePanel,
  PanelHeader,
  CloseIcon,
  ClosePanelButton,
  DetailFormView,
  PanelContent,
  DetailBlock,
  DetailBlockTitle,
  EmptyListItem,
  PermissionAddForm,
  PermissionAddHeader,
  PermissionAddTitle,
  PermissionItemContent,
  PermissionCode,
  PermissionDescription,
  PermissionPreview,
  PermissionPreviewLabel,
  PermissionPreviewCard,
  PermissionPreviewCode,
  PermissionPreviewDescription,
  DepartmentSelect,
  ModalBackdrop,
  ModalDialog,
  ModalHeader,
  ConfirmDialog,
  ConfirmTitle,
  ConfirmMessage,
  DepartmentActionButton,
} from "./AdminDepartmentsSection.styles";
import { DepartmentFields } from "./AdminDepartmentsSectionFields";
import {
  getPermissionActions,
  getPermissionDefinition,
  getDefaultPermissionScope,
  getPermissionCode,
  type DepartmentFormState,
  type PermissionFormState,
} from "../model/departmentSectionDisplay";

import { useState } from "react";
import type { Dispatch, MouseEvent, SetStateAction } from "react";
import type {
  DepartmentDetailResponseDto,
  DepartmentListItemDto,
} from "@fsd/entities/organization/department";
import {
  getPermissionDescription,
  type PermissionDefinitionDto,
} from "@fsd/entities/organization/user";
import {
  ButtonRow,
  ControlRow,
  DangerButton,
  DataState,
  FormGrid,
  Label,
  List,
  ListItem,
  SectionHeaderRow,
  SectionTitle,
  SmallButton,
  Table,
  TablePaddingRows,
  TextInput,
} from "@fsd/shared/ui/admin-controls";

const DEPARTMENTS_PER_PAGE = 11;

type QueryState<TData> = {
  data?: TData;
  isLoading: boolean;
  isError: boolean;
};

type VoidMutationAction = {
  isPending: boolean;
  mutate: () => void;
};

type ValueMutationAction<TVariables> = {
  isPending: boolean;
  mutate: (variables: TVariables) => void;
};

export type AdminDepartmentsSectionProps = {
  departments: DepartmentListItemDto[];
  selectedDepartmentId: number | null;
  isDepartmentEditing: boolean;
  isDepartmentCreateModalOpen: boolean;
  isDepartmentDeleteConfirmOpen: boolean;
  departmentSearch: string;
  departmentForm: DepartmentFormState;
  permissionForm: PermissionFormState;
  permissionOptions: PermissionDefinitionDto[];
  availableActions: string[];
  departmentsQuery: QueryState<unknown>;
  departmentDetailQuery: QueryState<DepartmentDetailResponseDto>;
  createDepartmentMutation: VoidMutationAction;
  updateDepartmentMutation: VoidMutationAction;
  deleteDepartmentMutation: VoidMutationAction;
  addDepartmentPermissionMutation: VoidMutationAction;
  removeDepartmentPermissionMutation: ValueMutationAction<string>;
  setSelectedDepartmentId: Dispatch<SetStateAction<number | null>>;
  setIsDepartmentEditing: Dispatch<SetStateAction<boolean>>;
  setIsDepartmentCreateModalOpen: Dispatch<SetStateAction<boolean>>;
  setIsDepartmentDeleteConfirmOpen: Dispatch<SetStateAction<boolean>>;
  setDepartmentSearch: Dispatch<SetStateAction<string>>;
  setDepartmentForm: Dispatch<SetStateAction<DepartmentFormState>>;
  setPermissionForm: Dispatch<SetStateAction<PermissionFormState>>;
  selectDepartment: (item: DepartmentListItemDto) => void;
  emptyDepartmentForm: DepartmentFormState;
};

export function AdminDepartmentsSection({
  departments,
  selectedDepartmentId,
  isDepartmentEditing,
  isDepartmentCreateModalOpen,
  isDepartmentDeleteConfirmOpen,
  departmentSearch,
  departmentForm,
  permissionForm,
  permissionOptions,
  availableActions,
  departmentsQuery,
  departmentDetailQuery,
  createDepartmentMutation,
  updateDepartmentMutation,
  deleteDepartmentMutation,
  addDepartmentPermissionMutation,
  removeDepartmentPermissionMutation,
  setSelectedDepartmentId,
  setIsDepartmentEditing,
  setIsDepartmentCreateModalOpen,
  setIsDepartmentDeleteConfirmOpen,
  setDepartmentSearch,
  setDepartmentForm,
  setPermissionForm,
  selectDepartment,
  emptyDepartmentForm,
}: AdminDepartmentsSectionProps) {
  const isDetailOpen = selectedDepartmentId !== null;
  const [pagination, setPagination] = useState({ page: 1, search: "" });
  const totalPages = Math.max(1, Math.ceil(departments.length / DEPARTMENTS_PER_PAGE));
  const requestedPage = pagination.search === departmentSearch ? pagination.page : 1;
  const safeCurrentPage = Math.min(requestedPage, totalPages);
  const pagedDepartments = departments.slice(
    (safeCurrentPage - 1) * DEPARTMENTS_PER_PAGE,
    safeCurrentPage * DEPARTMENTS_PER_PAGE,
  );
  const permissionResources = Array.from(
    new Set(permissionOptions.map((option) => option.resourceCode).filter(Boolean)),
  );
  const permissionTarget = permissionForm.target.trim();
  const generatedPermissionCode = `${permissionForm.resourceType}:${permissionForm.actionType}:${
    permissionForm.scope === "GLOBAL" ? "*" : permissionTarget || "대상 ID"
  }`;
  const permissionPreviewDescription =
    permissionForm.scope === "TARGET" && !permissionTarget
      ? "특정 대상 권한을 추가하려면 대상 ID를 입력하세요."
      : getPermissionDescription(generatedPermissionCode, permissionOptions);

  function closeDepartmentDetail() {
    setSelectedDepartmentId(null);
    setIsDepartmentEditing(false);
    setIsDepartmentDeleteConfirmOpen(false);
  }

  function openCreateModal() {
    setSelectedDepartmentId(null);
    setIsDepartmentEditing(false);
    setDepartmentForm(emptyDepartmentForm);
    setIsDepartmentCreateModalOpen(true);
  }

  function closeCreateModal() {
    if (createDepartmentMutation.isPending) {
      return;
    }

    setIsDepartmentCreateModalOpen(false);
    setDepartmentForm(emptyDepartmentForm);
  }

  function cancelEditing() {
    const detail = departmentDetailQuery.data;

    setDepartmentForm({
      name: detail?.name ?? departmentForm.name,
      description: detail?.description ?? departmentForm.description,
    });
    setIsDepartmentEditing(false);
  }

  function handleDepartmentListSectionClick(event: MouseEvent<HTMLElement>) {
    if (!isDetailOpen) {
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const isLeftVisibleArea = event.clientX <= bounds.left + bounds.width * 0.25;
    const clickedDepartmentRow = (event.target as HTMLElement).closest("tbody tr");

    if (isLeftVisibleArea && !clickedDepartmentRow) {
      closeDepartmentDetail();
    }
  }

  return (
    <>
      <DepartmentListSection $isPanelOpen={isDetailOpen} onClick={handleDepartmentListSectionClick}>
        <SectionHeaderRow>
          <SectionTitle>부서 목록</SectionTitle>
          <SmallButton type="button" onClick={openCreateModal}>
            신규 개설
          </SmallButton>
        </SectionHeaderRow>

        <ControlRow>
          <TextInput
            value={departmentSearch}
            onChange={(event) => setDepartmentSearch(event.target.value)}
            placeholder="ID or 부서명 or 설명 검색"
          />
        </ControlRow>

        <DepartmentListFrame>
          <DataState
            isLoading={departmentsQuery.isLoading}
            isError={departmentsQuery.isError}
            isEmpty={departments.length === 0}
            loadingLabel="부서 목록 불러오는 중"
            errorLabel="부서 목록을 불러오지 못했습니다."
            emptyLabel="부서가 없습니다."
          >
            <Table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>이름</th>
                  <th>설명</th>
                </tr>
              </thead>
              <tbody>
                {pagedDepartments.map((item) => (
                  <tr key={item.id} onClick={() => selectDepartment(item)}>
                    <td>{item.id ?? "-"}</td>
                    <td>{item.name ?? "-"}</td>
                    <td>{item.description ?? "-"}</td>
                  </tr>
                ))}
                <TablePaddingRows
                  columnCount={3}
                  visibleRowCount={pagedDepartments.length}
                  padTo={DEPARTMENTS_PER_PAGE}
                  keyPrefix="admin-departments"
                />
              </tbody>
            </Table>
          </DataState>
        </DepartmentListFrame>

        <Pagination aria-label="페이지 이동">
          <PageArrowButton
            type="button"
            aria-label="이전 페이지"
            disabled={safeCurrentPage === 1}
            onClick={() =>
              setPagination({ page: Math.max(1, safeCurrentPage - 1), search: departmentSearch })
            }
          >
            ◀
          </PageArrowButton>
          {Array.from({ length: totalPages }, (_, index) => {
            const pageNumber = index + 1;

            return (
              <PageNumberButton
                key={pageNumber}
                type="button"
                $isActive={pageNumber === safeCurrentPage}
                aria-current={pageNumber === safeCurrentPage ? "page" : undefined}
                onClick={() => setPagination({ page: pageNumber, search: departmentSearch })}
              >
                {pageNumber}
              </PageNumberButton>
            );
          })}
          <PageArrowButton
            type="button"
            aria-label="다음 페이지"
            disabled={safeCurrentPage === totalPages}
            onClick={() =>
              setPagination({
                page: Math.min(totalPages, safeCurrentPage + 1),
                search: departmentSearch,
              })
            }
          >
            ▶
          </PageArrowButton>
        </Pagination>

        {isDetailOpen ? (
          <>
            <PanelBackdrop aria-hidden="true" />
            <SlidePanel aria-label="부서 상세/수정" onClick={(event) => event.stopPropagation()}>
              <PanelHeader>
                <ClosePanelButton
                  type="button"
                  aria-label="부서 상세 닫기"
                  onClick={closeDepartmentDetail}
                >
                  <CloseIcon aria-hidden="true" />
                </ClosePanelButton>
                <SectionTitle>{isDepartmentEditing ? "부서 수정" : "부서 상세"}</SectionTitle>
              </PanelHeader>

              <DataState
                isLoading={departmentDetailQuery.isLoading}
                isError={departmentDetailQuery.isError}
                isEmpty={!selectedDepartmentId}
                loadingLabel="부서 상세 불러오는 중"
                errorLabel="부서 상세를 불러오지 못했습니다."
                emptyLabel="부서를 선택하세요."
              >
                <PanelContent>
                  <DetailFormView>
                    <DepartmentFields
                      form={departmentForm}
                      disabled={!isDepartmentEditing || updateDepartmentMutation.isPending}
                      setDepartmentForm={setDepartmentForm}
                    />
                  </DetailFormView>

                  <DetailBlock>
                    <DetailBlockTitle>소속 사용자</DetailBlockTitle>
                    <List>
                      {departmentDetailQuery.data?.users?.length ? (
                        departmentDetailQuery.data.users.map((item) => (
                          <ListItem key={item.id ?? item.email}>
                            <span>{item.name ?? item.email ?? "-"}</span>
                            <span>{item.role ?? "-"}</span>
                          </ListItem>
                        ))
                      ) : (
                        <EmptyListItem>소속 사용자가 없습니다.</EmptyListItem>
                      )}
                    </List>
                  </DetailBlock>

                  <DetailBlock>
                    <DetailBlockTitle>부서 권한</DetailBlockTitle>
                    <List>
                      {departmentDetailQuery.data?.permissions?.length ? (
                        departmentDetailQuery.data.permissions.map((permission) => {
                          const code = getPermissionCode(permission);

                          return (
                            <ListItem key={code}>
                              <PermissionItemContent>
                                <PermissionCode>{code || "-"}</PermissionCode>
                                {getPermissionDescription(code, permissionOptions, permission) ? (
                                  <PermissionDescription>
                                    {getPermissionDescription(code, permissionOptions, permission)}
                                  </PermissionDescription>
                                ) : null}
                              </PermissionItemContent>
                              {code ? (
                                <SmallButton
                                  type="button"
                                  disabled={removeDepartmentPermissionMutation.isPending}
                                  onClick={() => removeDepartmentPermissionMutation.mutate(code)}
                                >
                                  제거
                                </SmallButton>
                              ) : null}
                            </ListItem>
                          );
                        })
                      ) : (
                        <EmptyListItem>부서 권한이 없습니다.</EmptyListItem>
                      )}
                    </List>

                    {isDepartmentEditing ? (
                      <PermissionAddForm
                        onSubmit={(event) => {
                          event.preventDefault();
                          addDepartmentPermissionMutation.mutate();
                        }}
                      >
                        <PermissionAddHeader>
                          <PermissionAddTitle>부서 권한 추가</PermissionAddTitle>
                        </PermissionAddHeader>
                        <PermissionPreview aria-live="polite">
                          <PermissionPreviewLabel>추가 예정 권한</PermissionPreviewLabel>
                          <PermissionPreviewCard>
                            <PermissionPreviewCode>{generatedPermissionCode}</PermissionPreviewCode>
                            <PermissionPreviewDescription>
                              {permissionPreviewDescription}
                            </PermissionPreviewDescription>
                          </PermissionPreviewCard>
                        </PermissionPreview>
                        <Label>
                          리소스
                          <DepartmentSelect
                            value={permissionForm.resourceType}
                            onChange={(event) => {
                              const resourceType = event.target.value;
                              const actions = getPermissionActions(permissionOptions, resourceType);
                              const actionType = actions[0] ?? "";
                              const definition = getPermissionDefinition(
                                permissionOptions,
                                resourceType,
                                actionType,
                              );
                              const scope = getDefaultPermissionScope(definition);

                              setPermissionForm((current) => ({
                                ...current,
                                resourceType,
                                actionType,
                                scope,
                                target: scope === "GLOBAL" ? "" : current.target,
                              }));
                            }}
                          >
                            {permissionResources.map((resource) => (
                              <option key={resource} value={resource}>
                                {resource}
                              </option>
                            ))}
                          </DepartmentSelect>
                        </Label>
                        <Label>
                          액션
                          <DepartmentSelect
                            value={permissionForm.actionType}
                            disabled={availableActions.length === 0}
                            onChange={(event) => {
                              const actionType = event.target.value;
                              const definition = getPermissionDefinition(
                                permissionOptions,
                                permissionForm.resourceType,
                                actionType,
                              );
                              const scope = getDefaultPermissionScope(definition);

                              setPermissionForm((current) => ({
                                ...current,
                                actionType,
                                scope,
                                target: scope === "GLOBAL" ? "" : current.target,
                              }));
                            }}
                          >
                            {availableActions.map((action) => (
                              <option key={action} value={action}>
                                {action}
                              </option>
                            ))}
                          </DepartmentSelect>
                        </Label>
                        <Label>
                          범위
                          <DepartmentSelect
                            value={permissionForm.scope}
                            onChange={(event) =>
                              setPermissionForm((current) => ({
                                ...current,
                                scope: event.target.value as PermissionFormState["scope"],
                                target: event.target.value === "GLOBAL" ? "" : current.target,
                              }))
                            }
                          >
                            <option value="GLOBAL">전체 권한</option>
                            <option value="TARGET">특정 대상 권한</option>
                          </DepartmentSelect>
                        </Label>
                        <Label>
                          대상 ID
                          <TextInput
                            value={permissionForm.target}
                            disabled={permissionForm.scope === "GLOBAL"}
                            onChange={(event) =>
                              setPermissionForm((current) => ({
                                ...current,
                                target: event.target.value,
                              }))
                            }
                          />
                        </Label>
                        <DepartmentActionButton
                          type="submit"
                          disabled={
                            !selectedDepartmentId ||
                            addDepartmentPermissionMutation.isPending ||
                            !permissionForm.resourceType ||
                            !permissionForm.actionType ||
                            (permissionForm.scope === "TARGET" && !permissionForm.target.trim())
                          }
                        >
                          권한 추가
                        </DepartmentActionButton>
                      </PermissionAddForm>
                    ) : null}
                  </DetailBlock>

                  <ButtonRow>
                    {isDepartmentEditing ? (
                      <>
                        <DepartmentActionButton
                          type="button"
                          onClick={() => updateDepartmentMutation.mutate()}
                          disabled={
                            updateDepartmentMutation.isPending || !departmentForm.name.trim()
                          }
                        >
                          저장
                        </DepartmentActionButton>
                        <SmallButton
                          type="button"
                          disabled={updateDepartmentMutation.isPending}
                          onClick={cancelEditing}
                        >
                          취소
                        </SmallButton>
                      </>
                    ) : (
                      <>
                        <DepartmentActionButton
                          type="button"
                          disabled={!selectedDepartmentId}
                          onClick={() => setIsDepartmentEditing(true)}
                        >
                          수정
                        </DepartmentActionButton>
                        <DangerButton
                          type="button"
                          disabled={deleteDepartmentMutation.isPending}
                          onClick={() => setIsDepartmentDeleteConfirmOpen(true)}
                        >
                          삭제
                        </DangerButton>
                      </>
                    )}
                  </ButtonRow>
                </PanelContent>
              </DataState>
            </SlidePanel>
          </>
        ) : null}
      </DepartmentListSection>

      {isDepartmentCreateModalOpen ? (
        <ModalBackdrop onMouseDown={closeCreateModal}>
          <ModalDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="department-create-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <ModalHeader>
              <SectionTitle id="department-create-modal-title">부서 생성</SectionTitle>
              <SmallButton
                type="button"
                disabled={createDepartmentMutation.isPending}
                onClick={closeCreateModal}
              >
                닫기
              </SmallButton>
            </ModalHeader>
            <FormGrid
              onSubmit={(event) => {
                event.preventDefault();
                createDepartmentMutation.mutate();
              }}
            >
              <DepartmentFields
                form={departmentForm}
                disabled={createDepartmentMutation.isPending}
                setDepartmentForm={setDepartmentForm}
              />
              <ButtonRow>
                <DepartmentActionButton
                  type="submit"
                  disabled={createDepartmentMutation.isPending || !departmentForm.name.trim()}
                >
                  생성
                </DepartmentActionButton>
                <SmallButton
                  type="button"
                  disabled={createDepartmentMutation.isPending}
                  onClick={closeCreateModal}
                >
                  취소
                </SmallButton>
              </ButtonRow>
            </FormGrid>
          </ModalDialog>
        </ModalBackdrop>
      ) : null}

      {isDepartmentDeleteConfirmOpen ? (
        <ModalBackdrop onMouseDown={() => setIsDepartmentDeleteConfirmOpen(false)}>
          <ConfirmDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="department-delete-confirm-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <ConfirmTitle id="department-delete-confirm-title">부서 삭제</ConfirmTitle>
            <ConfirmMessage>삭제하시겠습니까?</ConfirmMessage>
            <ButtonRow>
              <DangerButton
                type="button"
                disabled={deleteDepartmentMutation.isPending}
                onClick={() => deleteDepartmentMutation.mutate()}
              >
                확인
              </DangerButton>
              <SmallButton
                type="button"
                disabled={deleteDepartmentMutation.isPending}
                onClick={() => setIsDepartmentDeleteConfirmOpen(false)}
              >
                취소
              </SmallButton>
            </ButtonRow>
          </ConfirmDialog>
        </ModalBackdrop>
      ) : null}
    </>
  );
}
