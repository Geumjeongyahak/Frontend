"use client";

import {
  UserListSection,
  UserListFrame,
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
  PermissionBlock,
  PermissionTitle,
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
  EmptyPermissionItem,
  UserSelect,
  ModalBackdrop,
  ModalDialog,
  ModalHeader,
  ConfirmDialog,
  ConfirmTitle,
  ConfirmMessage,
  UserActionButton,
} from "./AdminUsersSection.styles";
import { UserFields } from "./AdminUsersSectionFields";
import {
  getUserFormStateFromUser,
  getDepartmentLabel,
  getClassroomLabel,
  getPermissionActions,
  getPermissionDefinition,
  getDefaultPermissionScope,
} from "../model/userSectionDisplay";

import type { Dispatch, MouseEvent, SetStateAction } from "react";
import type { ClassroomListItemDto } from "@fsd/entities/organization/classroom";
import type { DepartmentListItemDto } from "@fsd/entities/organization/department";
import type {
  PermissionDefinitionDto,
  PermissionResponseDto,
  UserListItemDto,
  UserResponseDto,
} from "@fsd/entities/organization/user";
import { ADMIN_USERS_PER_PAGE } from "../model/userPagination";
import type { PermissionFormState, UserFormState } from "../model/userFormTypes";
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
import { getPermissionDescription } from "@fsd/entities/organization/user";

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

export type AdminUsersSectionProps = {
  filteredUsers: UserListItemDto[];
  departments: DepartmentListItemDto[];
  classrooms: ClassroomListItemDto[];
  selectedUserId: number | null;
  isUserEditing: boolean;
  isUserCreateModalOpen: boolean;
  isUserDeleteConfirmOpen: boolean;
  userSearch: string;
  userForm: UserFormState;
  permissionForm: PermissionFormState;
  permissionOptions: PermissionDefinitionDto[];
  availableActions: string[];
  canUseGlobalPermission: boolean;
  canUseTargetPermission: boolean;
  usersQuery: QueryState<unknown>;
  currentPage: number;
  totalPages: number;
  userDetailQuery: QueryState<UserResponseDto>;
  userPermissionsQuery: QueryState<PermissionResponseDto[]>;
  createUserMutation: VoidMutationAction;
  updateUserMutation: VoidMutationAction;
  deleteUserMutation: VoidMutationAction;
  addPermissionMutation: VoidMutationAction;
  removePermissionMutation: ValueMutationAction<string>;
  setSelectedUserId: (value: number | null) => void;
  setIsUserEditing: (value: boolean) => void;
  setIsUserCreateModalOpen: Dispatch<SetStateAction<boolean>>;
  setIsUserDeleteConfirmOpen: (value: boolean) => void;
  setUserSearch: Dispatch<SetStateAction<string>>;
  setUserForm: Dispatch<SetStateAction<UserFormState>>;
  setPermissionForm: Dispatch<SetStateAction<PermissionFormState>>;
  onPageChange: (page: number) => void;
  selectUser: (item: UserListItemDto) => void;
  emptyUserForm: UserFormState;
};

export function AdminUsersSection({
  filteredUsers,
  departments,
  classrooms,
  selectedUserId,
  isUserEditing,
  isUserCreateModalOpen,
  isUserDeleteConfirmOpen,
  userSearch,
  userForm,
  permissionForm,
  permissionOptions,
  availableActions,
  usersQuery,
  currentPage,
  totalPages,
  userDetailQuery,
  userPermissionsQuery,
  createUserMutation,
  updateUserMutation,
  deleteUserMutation,
  addPermissionMutation,
  removePermissionMutation,
  setSelectedUserId,
  setIsUserEditing,
  setIsUserCreateModalOpen,
  setIsUserDeleteConfirmOpen,
  setUserSearch,
  setUserForm,
  setPermissionForm,
  onPageChange,
  selectUser,
  emptyUserForm,
}: AdminUsersSectionProps) {
  const isDetailOpen = selectedUserId !== null;
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const pagedUsers = filteredUsers;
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

  function closeUserDetail() {
    setSelectedUserId(null);
    setIsUserEditing(false);
    setIsUserDeleteConfirmOpen(false);
  }

  function openCreateModal() {
    setSelectedUserId(null);
    setIsUserEditing(false);
    setUserForm(emptyUserForm);
    setIsUserCreateModalOpen(true);
  }

  function closeCreateModal() {
    if (createUserMutation.isPending) {
      return;
    }

    setIsUserCreateModalOpen(false);
    setUserForm(emptyUserForm);
  }

  function cancelEditing() {
    setUserForm(getUserFormStateFromUser(userDetailQuery.data, userForm));
    setIsUserEditing(false);
  }

  function startEditing() {
    if (userDetailQuery.data) {
      setUserForm((current) => getUserFormStateFromUser(userDetailQuery.data, current));
    }

    setIsUserEditing(true);
  }

  const detailForm =
    userDetailQuery.data && !isUserEditing
      ? getUserFormStateFromUser(userDetailQuery.data, userForm)
      : userForm;

  function handleUserListSectionClick(event: MouseEvent<HTMLElement>) {
    if (!isDetailOpen) {
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const isLeftVisibleArea = event.clientX <= bounds.left + bounds.width * 0.25;
    const clickedUserRow = (event.target as HTMLElement).closest("tbody tr");

    if (isLeftVisibleArea && !clickedUserRow) {
      closeUserDetail();
    }
  }

  return (
    <>
      <UserListSection $isPanelOpen={isDetailOpen} onClick={handleUserListSectionClick}>
        <SectionHeaderRow>
          <SectionTitle>사용자 목록</SectionTitle>
          <SmallButton type="button" onClick={openCreateModal}>
            신규 생성
          </SmallButton>
        </SectionHeaderRow>

        <ControlRow>
          <TextInput
            value={userSearch}
            onChange={(event) => {
              setUserSearch(event.target.value);
              onPageChange(1);
            }}
            placeholder="이름 검색"
          />
        </ControlRow>

        <UserListFrame>
          <DataState
            isLoading={usersQuery.isLoading}
            isError={usersQuery.isError}
            isEmpty={filteredUsers.length === 0}
            loadingLabel="사용자 목록 불러오는 중"
            errorLabel="사용자 목록을 불러오지 못했습니다."
            emptyLabel="사용자가 없습니다."
          >
            <Table>
              <thead>
                <tr>
                  <th>이름</th>
                  <th>이메일</th>
                  <th>역할</th>
                  <th>부서</th>
                  <th>분반</th>
                </tr>
              </thead>
              <tbody>
                {pagedUsers.map((item) => (
                  <tr key={item.id} onClick={() => selectUser(item)}>
                    <td>{item.name ?? item.nickname ?? "-"}</td>
                    <td>{item.email ?? "-"}</td>
                    <td>{item.role ?? "-"}</td>
                    <td>{getDepartmentLabel(item, departments)}</td>
                    <td>{getClassroomLabel(item, classrooms)}</td>
                  </tr>
                ))}
                <TablePaddingRows
                  columnCount={5}
                  visibleRowCount={pagedUsers.length}
                  padTo={ADMIN_USERS_PER_PAGE}
                  keyPrefix="admin-users"
                />
              </tbody>
            </Table>
          </DataState>
        </UserListFrame>
        <Pagination aria-label="페이지 이동">
          <PageArrowButton
            type="button"
            aria-label="이전 페이지"
            disabled={safeCurrentPage === 1}
            onClick={() => onPageChange(Math.max(1, safeCurrentPage - 1))}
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
                onClick={() => onPageChange(pageNumber)}
              >
                {pageNumber}
              </PageNumberButton>
            );
          })}
          <PageArrowButton
            type="button"
            aria-label="다음 페이지"
            disabled={safeCurrentPage === totalPages}
            onClick={() => onPageChange(Math.min(totalPages, safeCurrentPage + 1))}
          >
            ▶
          </PageArrowButton>
        </Pagination>

        {isDetailOpen ? (
          <>
            <PanelBackdrop aria-hidden="true" />
            <SlidePanel aria-label="사용자 상세/수정" onClick={(event) => event.stopPropagation()}>
              <PanelHeader>
                <ClosePanelButton
                  type="button"
                  aria-label="사용자 상세 닫기"
                  onClick={closeUserDetail}
                >
                  <CloseIcon aria-hidden="true" />
                </ClosePanelButton>
                <SectionTitle>{isUserEditing ? "사용자 수정" : "사용자 상세"}</SectionTitle>
              </PanelHeader>

              <DataState
                isLoading={userDetailQuery.isLoading}
                isError={userDetailQuery.isError}
                isEmpty={!selectedUserId}
                loadingLabel="사용자 상세 불러오는 중"
                errorLabel="사용자 상세를 불러오지 못했습니다."
                emptyLabel="사용자를 선택하세요."
              >
                <PanelContent>
                  {isUserEditing ? (
                    <DetailFormView>
                      <UserFields
                        form={userForm}
                        departments={departments}
                        classrooms={classrooms}
                        disabled={updateUserMutation.isPending}
                        isClassroomReadOnly
                        showClassroomReadOnlyHint
                        setUserForm={setUserForm}
                      />
                    </DetailFormView>
                  ) : (
                    <DetailFormView>
                      <UserFields
                        form={detailForm}
                        departments={departments}
                        classrooms={classrooms}
                        disabled
                        isClassroomReadOnly
                        setUserForm={setUserForm}
                      />
                    </DetailFormView>
                  )}

                  <PermissionBlock>
                    <PermissionTitle>직접 권한</PermissionTitle>
                    {userPermissionsQuery.isLoading || userPermissionsQuery.isError ? (
                      <DataState
                        compact
                        isLoading={userPermissionsQuery.isLoading}
                        isError={userPermissionsQuery.isError}
                        isEmpty={false}
                        loadingLabel="권한 목록 불러오는 중"
                        errorLabel="권한 목록을 불러오지 못했습니다."
                        emptyLabel=""
                      >
                        <span />
                      </DataState>
                    ) : (
                      <List>
                        {userPermissionsQuery.data?.length ? (
                          userPermissionsQuery.data.map((permission) => {
                            const code = permission.permissionCode ?? permission.code ?? "";
                            return (
                              <ListItem key={code || permission.id}>
                                <PermissionItemContent>
                                  <PermissionCode>{code || permission.label || "-"}</PermissionCode>
                                  {getPermissionDescription(code, permissionOptions, permission) ? (
                                    <PermissionDescription>
                                      {getPermissionDescription(
                                        code,
                                        permissionOptions,
                                        permission,
                                      )}
                                    </PermissionDescription>
                                  ) : null}
                                </PermissionItemContent>
                                {code ? (
                                  <SmallButton
                                    type="button"
                                    disabled={removePermissionMutation.isPending}
                                    onClick={() => removePermissionMutation.mutate(code)}
                                  >
                                    제거
                                  </SmallButton>
                                ) : null}
                              </ListItem>
                            );
                          })
                        ) : (
                          <EmptyPermissionItem>직접 부여된 권한이 없습니다.</EmptyPermissionItem>
                        )}
                      </List>
                    )}

                    {isUserEditing ? (
                      <PermissionAddForm
                        onSubmit={(event) => {
                          event.preventDefault();
                          addPermissionMutation.mutate();
                        }}
                      >
                        <PermissionAddHeader>
                          <PermissionAddTitle>권한 추가</PermissionAddTitle>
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
                          <UserSelect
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
                          </UserSelect>
                        </Label>
                        <Label>
                          액션
                          <UserSelect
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
                          </UserSelect>
                        </Label>
                        <Label>
                          범위
                          <UserSelect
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
                          </UserSelect>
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
                        <UserActionButton
                          type="submit"
                          disabled={
                            !selectedUserId ||
                            addPermissionMutation.isPending ||
                            !permissionForm.resourceType ||
                            !permissionForm.actionType ||
                            (permissionForm.scope === "TARGET" && !permissionForm.target.trim())
                          }
                        >
                          권한 추가
                        </UserActionButton>
                      </PermissionAddForm>
                    ) : null}
                  </PermissionBlock>

                  <ButtonRow>
                    {isUserEditing ? (
                      <>
                        <UserActionButton
                          type="button"
                          onClick={() => updateUserMutation.mutate()}
                          disabled={
                            updateUserMutation.isPending ||
                            !userForm.name.trim() ||
                            !userForm.email.trim()
                          }
                        >
                          저장
                        </UserActionButton>
                        <SmallButton
                          type="button"
                          disabled={updateUserMutation.isPending}
                          onClick={cancelEditing}
                        >
                          취소
                        </SmallButton>
                      </>
                    ) : (
                      <>
                        <UserActionButton
                          type="button"
                          disabled={!selectedUserId}
                          onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            startEditing();
                          }}
                        >
                          수정
                        </UserActionButton>
                        <DangerButton
                          type="button"
                          disabled={deleteUserMutation.isPending}
                          onClick={() => setIsUserDeleteConfirmOpen(true)}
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
      </UserListSection>

      {isUserCreateModalOpen ? (
        <ModalBackdrop onMouseDown={closeCreateModal}>
          <ModalDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-create-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <ModalHeader>
              <SectionTitle id="user-create-modal-title">사용자 생성</SectionTitle>
              <SmallButton
                type="button"
                disabled={createUserMutation.isPending}
                onClick={closeCreateModal}
              >
                닫기
              </SmallButton>
            </ModalHeader>
            <FormGrid
              onSubmit={(event) => {
                event.preventDefault();
                if (!event.currentTarget.reportValidity()) {
                  return;
                }
                createUserMutation.mutate();
              }}
            >
              <UserFields
                form={userForm}
                departments={departments}
                classrooms={classrooms}
                disabled={createUserMutation.isPending}
                setUserForm={setUserForm}
                includePassword
              />
              <ButtonRow>
                <UserActionButton
                  type="submit"
                  disabled={
                    createUserMutation.isPending ||
                    !userForm.name.trim() ||
                    !userForm.email.trim() ||
                    !userForm.password ||
                    userForm.password !== userForm.confirmPassword ||
                    !userForm.birthDate
                  }
                >
                  생성
                </UserActionButton>
                <SmallButton
                  type="button"
                  disabled={createUserMutation.isPending}
                  onClick={closeCreateModal}
                >
                  취소
                </SmallButton>
              </ButtonRow>
            </FormGrid>
          </ModalDialog>
        </ModalBackdrop>
      ) : null}

      {isUserDeleteConfirmOpen ? (
        <ModalBackdrop onMouseDown={() => setIsUserDeleteConfirmOpen(false)}>
          <ConfirmDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-delete-confirm-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <ConfirmTitle id="user-delete-confirm-title">사용자 삭제</ConfirmTitle>
            <ConfirmMessage>삭제하시겠습니까?</ConfirmMessage>
            <ButtonRow>
              <DangerButton
                type="button"
                disabled={deleteUserMutation.isPending}
                onClick={() => deleteUserMutation.mutate()}
              >
                확인
              </DangerButton>
              <SmallButton
                type="button"
                disabled={deleteUserMutation.isPending}
                onClick={() => setIsUserDeleteConfirmOpen(false)}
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
