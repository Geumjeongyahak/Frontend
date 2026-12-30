"use client";

import { type CSSProperties, type FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconEdit, IconPlus, IconX } from "@tabler/icons-react";
import {
  createDepartmentInfo,
  deleteDepartmentInfo,
  getDepartmentInfos,
  updateDepartmentInfo,
} from "@fsd/entities/content/site-content";
import { siteContentQueryKeys } from "@fsd/entities/content/site-content";

import {
  type OrganizationMember,
  type DepartmentFormState,
  sidebarItems,
  emptyDepartmentForm,
  toForm,
  toResponsibilities,
  mapOrganizationMember,
} from "../model/school-departments";
import {
  Shell,
  Stage,
  InfoSidebar,
  SidebarHeader,
  SidebarContent,
  SidebarList,
  SidebarItem,
  SidebarLink,
  Content,
  HeaderRow,
  HeaderActions,
  Title,
  ActionButton,
  OrganizationChart,
  PrincipalGroup,
  ConnectorRow,
  ConnectorBranch,
  DepartmentGrid,
  Member,
  MemberTitle,
  MemberContent,
  MemberName,
  ResponsibilityList,
  ItemEditButton,
  EmptyState,
  EditorBackdrop,
  EditorDialog,
  EditorHeader,
  EditorTitle,
  CloseButton,
  EditorForm,
  Field,
  FieldLabel,
  Input,
  Textarea,
  EditorActions,
  SecondaryButton,
  DeleteButton,
} from "./SchoolDepartmentsPage.styles";

export type SchoolDepartmentsPageProps = { isAdmin: boolean };

export function SchoolDepartmentsPage({ isAdmin }: SchoolDepartmentsPageProps) {
  const queryClient = useQueryClient();
  const departmentsQuery = useQuery({
    queryKey: siteContentQueryKeys.departments(),
    queryFn: getDepartmentInfos,
  });
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyDepartmentForm);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  const principal = useMemo(
    () => mapOrganizationMember(departmentsQuery.data?.principal, true),
    [departmentsQuery.data],
  );

  const departments = useMemo(
    () =>
      departmentsQuery.data?.departments
        ?.map((item) => mapOrganizationMember(item))
        .filter((item): item is OrganizationMember => item !== null) ?? [],
    [departmentsQuery.data],
  );

  const editingItem = useMemo(() => {
    if (editingId === principal?.id) return principal;
    return departments.find((item) => item.id === editingId) ?? null;
  }, [departments, editingId, principal]);

  const refreshDepartments = () =>
    queryClient.invalidateQueries({ queryKey: siteContentQueryKeys.departments() });

  const createMutation = useMutation({
    mutationFn: createDepartmentInfo,
    onSuccess: refreshDepartments,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: number; body: Parameters<typeof updateDepartmentInfo>[1] }) =>
      updateDepartmentInfo({ departmentInfoId: id }, body),
    onSuccess: refreshDepartments,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteDepartmentInfo({ departmentInfoId: id }),
    onSuccess: refreshDepartments,
  });

  function openCreateEditor() {
    setEditingId(null);
    setForm(emptyDepartmentForm);
    setIsEditorOpen(true);
  }

  function openEditEditor(item: OrganizationMember) {
    setEditingId(item.id);
    setForm(toForm(item));
    setIsEditorOpen(true);
  }

  function closeEditor() {
    setEditingId(null);
    setForm(emptyDepartmentForm);
    setIsEditorOpen(false);
  }

  function finishEditMode() {
    closeEditor();
    setIsEditMode(false);
  }

  function updateForm(name: keyof DepartmentFormState, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function handleDeleteItem() {
    if (!editingId || editingId === principal?.id) return;
    await deleteMutation.mutateAsync(editingId);
    closeEditor();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const title = form.title.trim();
    if (!title) return;

    const body = {
      title,
      name: form.name.trim(),
      responsibilities: toResponsibilities(form.responsibilities),
    };

    if (editingId) {
      await updateMutation.mutateAsync({ id: editingId, body });
    } else {
      await createMutation.mutateAsync(body);
    }

    closeEditor();
  }

  return (
    <Shell>
      <Stage>
        <InfoSidebar>
          <SidebarHeader>기관 정보</SidebarHeader>
          <SidebarContent>
            <SidebarList>
              {sidebarItems.map((item) => {
                const isCurrent = item.href === "/info/departments";
                return (
                  <SidebarItem key={item.href}>
                    <SidebarLink
                      href={item.href}
                      $isCurrent={isCurrent}
                      aria-current={isCurrent ? "page" : undefined}
                    >
                      {item.label}
                    </SidebarLink>
                  </SidebarItem>
                );
              })}
            </SidebarList>
          </SidebarContent>
        </InfoSidebar>

        <Content>
          <HeaderRow>
            <Title>부서 정보</Title>
            {isAdmin ? (
              isEditMode ? (
                <HeaderActions>
                  <ActionButton type="button" onClick={openCreateEditor}>
                    <span>추가</span>
                    <IconPlus aria-hidden="true" size={16} stroke={2} />
                  </ActionButton>
                  <ActionButton type="button" onClick={finishEditMode}>
                    <span>수정 완료</span>
                    <IconEdit aria-hidden="true" size={16} stroke={2} />
                  </ActionButton>
                </HeaderActions>
              ) : (
                <ActionButton type="button" onClick={() => setIsEditMode(true)}>
                  <span>수정</span>
                  <IconEdit aria-hidden="true" size={16} stroke={2} />
                </ActionButton>
              )
            ) : null}
          </HeaderRow>

          {departmentsQuery.isLoading ? (
            <EmptyState>부서 정보를 불러오는 중입니다.</EmptyState>
          ) : departmentsQuery.isError ? (
            <EmptyState>부서 정보를 불러오지 못했습니다.</EmptyState>
          ) : (
            <OrganizationChart aria-label="금정열린배움터 조직 구성도">
              {principal ? (
                <PrincipalGroup>
                  <MemberCard
                    item={principal}
                    isEditMode={isAdmin && isEditMode}
                    onEdit={openEditEditor}
                  />
                </PrincipalGroup>
              ) : null}

              {departments.length > 0 ? (
                <>
                  <ConnectorRow
                    aria-hidden="true"
                    style={{ "--department-count": departments.length } as CSSProperties}
                  >
                    {departments.map((item) => (
                      <ConnectorBranch key={item.id} />
                    ))}
                  </ConnectorRow>
                  <DepartmentGrid
                    style={{ "--department-count": departments.length } as CSSProperties}
                  >
                    {departments.map((item) => (
                      <MemberCard
                        key={item.id}
                        item={item}
                        isEditMode={isAdmin && isEditMode}
                        onEdit={openEditEditor}
                      />
                    ))}
                  </DepartmentGrid>
                </>
              ) : (
                <EmptyState>등록된 부서가 없습니다.</EmptyState>
              )}
            </OrganizationChart>
          )}
        </Content>
      </Stage>

      {isEditorOpen && isAdmin ? (
        <EditorBackdrop role="presentation" onMouseDown={closeEditor}>
          <EditorDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="department-editor-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <EditorHeader>
              <EditorTitle id="department-editor-title">
                {editingId ? `${editingItem?.title ?? "부서"} 수정` : "부서 추가"}
              </EditorTitle>
              <CloseButton type="button" onClick={closeEditor} aria-label="닫기">
                <IconX aria-hidden="true" size={20} stroke={2} />
              </CloseButton>
            </EditorHeader>

            <EditorForm onSubmit={handleSubmit}>
              <Field>
                <FieldLabel htmlFor="department-title">조직명</FieldLabel>
                <Input
                  id="department-title"
                  value={form.title}
                  onChange={(event) => updateForm("title", event.target.value)}
                  placeholder="예: 교육연구부"
                  required
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="department-name">담당자</FieldLabel>
                <Input
                  id="department-name"
                  value={form.name}
                  onChange={(event) => updateForm("name", event.target.value)}
                  placeholder="담당자 이름을 입력하세요"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="department-responsibilities">주요 업무</FieldLabel>
                <Textarea
                  id="department-responsibilities"
                  value={form.responsibilities}
                  onChange={(event) => updateForm("responsibilities", event.target.value)}
                  placeholder={"한 줄에 하나씩 입력하세요\n예: 야학 재정 관리"}
                />
              </Field>

              <EditorActions>
                <SecondaryButton type="button" onClick={closeEditor}>
                  취소
                </SecondaryButton>
                {editingId && editingId !== principal?.id ? (
                  <DeleteButton type="button" onClick={handleDeleteItem}>
                    삭제
                  </DeleteButton>
                ) : null}
                <ActionButton type="submit">
                  <span>{editingId ? "수정 완료" : "추가 완료"}</span>
                  <IconEdit aria-hidden="true" size={16} stroke={2} />
                </ActionButton>
              </EditorActions>
            </EditorForm>
          </EditorDialog>
        </EditorBackdrop>
      ) : null}
    </Shell>
  );
}

function MemberCard({
  isEditMode,
  item,
  onEdit,
}: {
  isEditMode: boolean;
  item: OrganizationMember;
  onEdit: (item: OrganizationMember) => void;
}) {
  return (
    <Member>
      <MemberTitle>{item.title}</MemberTitle>
      <MemberContent>
        {item.name ? <MemberName>{item.name}</MemberName> : null}
        {item.responsibilities.length > 0 ? (
          <ResponsibilityList $isSingleItem={item.responsibilities.length === 1}>
            {item.responsibilities.map((responsibility) => (
              <li key={responsibility}>{responsibility}</li>
            ))}
          </ResponsibilityList>
        ) : null}
      </MemberContent>
      {isEditMode ? (
        <ItemEditButton type="button" onClick={() => onEdit(item)}>
          <span>수정</span>
          <IconEdit aria-hidden="true" size={16} stroke={2} />
        </ItemEditButton>
      ) : null}
    </Member>
  );
}
