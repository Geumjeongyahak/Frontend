"use client";

import { type FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconEdit, IconPlus, IconX } from "@tabler/icons-react";
import {
  createClassInfo,
  deleteClassInfo,
  getClassInfos,
  updateClassInfo,
} from "@fsd/entities/content/site-content";
import { siteContentQueryKeys } from "@fsd/entities/content/site-content";

import {
  type ClassGroupId,
  type ClassItem,
  type ClassGroup,
  type ClassFormState,
  sidebarItems,
  classGroups,
  emptyForm,
  toForm,
  toDescriptionItems,
  mapClassItems,
} from "../model/school-classes";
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
  ClassLayout,
  ClassColumn,
  ColumnDivider,
  Section,
  SectionTitle,
  TimeTable,
  TimeRow,
  ClassList,
  ClassCard,
  ClassName,
  ClassDescriptionList,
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
  Select,
  Textarea,
  EditorActions,
  SecondaryButton,
  DeleteButton,
} from "./SchoolClassesPage.styles";

export type SchoolClassesPageProps = { isAdmin: boolean };

export function SchoolClassesPage({ isAdmin }: SchoolClassesPageProps) {
  const queryClient = useQueryClient();
  const classesQuery = useQuery({
    queryKey: siteContentQueryKeys.classes(),
    queryFn: getClassInfos,
  });
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<ClassFormState>(emptyForm);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  const classes = useMemo(
    () => [
      ...mapClassItems("weekday", classesQuery.data?.weekday),
      ...mapClassItems("weekendMorning", classesQuery.data?.weekendMorning),
      ...mapClassItems("weekendAfternoon", classesQuery.data?.weekendAfternoon),
    ],
    [classesQuery.data],
  );

  const editingItem = useMemo(
    () => classes.find((item) => item.id === editingId) ?? null,
    [classes, editingId],
  );

  const refreshClasses = () =>
    queryClient.invalidateQueries({ queryKey: siteContentQueryKeys.classes() });

  const createMutation = useMutation({
    mutationFn: createClassInfo,
    onSuccess: refreshClasses,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: number; body: Parameters<typeof updateClassInfo>[1] }) =>
      updateClassInfo({ classInfoId: id }, body),
    onSuccess: refreshClasses,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteClassInfo({ classInfoId: id }),
    onSuccess: refreshClasses,
  });

  function openCreateEditor() {
    setEditingId(null);
    setForm(emptyForm);
    setIsEditorOpen(true);
  }

  function openEditEditor(item: ClassItem) {
    setEditingId(item.id);
    setForm(toForm(item));
    setIsEditorOpen(true);
  }

  function closeEditor() {
    setEditingId(null);
    setForm(emptyForm);
    setIsEditorOpen(false);
  }

  function finishEditMode() {
    closeEditor();
    setIsEditMode(false);
  }

  function updateForm(name: keyof ClassFormState, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function handleDeleteItem() {
    if (!editingId) return;
    await deleteMutation.mutateAsync(editingId);
    closeEditor();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = form.name.trim();
    const descriptionItems = toDescriptionItems(form.description);
    if (!name || descriptionItems.length === 0) return;

    const body = {
      groupId: form.groupId,
      name,
      description: descriptionItems,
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
                const isCurrent = item.href === "/info/classes";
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
            <Title>반 정보</Title>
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

          {classesQuery.isLoading ? (
            <EmptyState>반 정보를 불러오는 중입니다.</EmptyState>
          ) : classesQuery.isError ? (
            <EmptyState>반 정보를 불러오지 못했습니다.</EmptyState>
          ) : (
            <ClassLayout aria-label="금정열린배움터 반 정보">
              <ClassColumn>
                <ClassSection
                  group={classGroups[0]}
                  items={classes.filter((item) => item.groupId === "weekday")}
                  isEditMode={isAdmin && isEditMode}
                  onEdit={openEditEditor}
                />
              </ClassColumn>
              <ColumnDivider aria-hidden="true" />
              <ClassColumn>
                <ClassSection
                  group={classGroups[1]}
                  items={classes.filter((item) => item.groupId === "weekendMorning")}
                  isEditMode={isAdmin && isEditMode}
                  onEdit={openEditEditor}
                />
                <ClassSection
                  group={classGroups[2]}
                  items={classes.filter((item) => item.groupId === "weekendAfternoon")}
                  isEditMode={isAdmin && isEditMode}
                  onEdit={openEditEditor}
                />
              </ClassColumn>
            </ClassLayout>
          )}
        </Content>
      </Stage>

      {isEditorOpen && isAdmin ? (
        <EditorBackdrop role="presentation" onMouseDown={closeEditor}>
          <EditorDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="class-editor-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <EditorHeader>
              <EditorTitle id="class-editor-title">
                {editingId ? `${editingItem?.name ?? "반"} 수정` : "반 추가"}
              </EditorTitle>
              <CloseButton type="button" onClick={closeEditor} aria-label="닫기">
                <IconX aria-hidden="true" size={20} stroke={2} />
              </CloseButton>
            </EditorHeader>

            <EditorForm onSubmit={handleSubmit}>
              <Field>
                <FieldLabel htmlFor="class-group">구분</FieldLabel>
                <Select
                  id="class-group"
                  value={form.groupId}
                  onChange={(event) => updateForm("groupId", event.target.value as ClassGroupId)}
                >
                  <option value="weekday">주중반</option>
                  <option value="weekendMorning">주말 오전반</option>
                  <option value="weekendAfternoon">주말 오후반</option>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="class-name">반 이름</FieldLabel>
                <Input
                  id="class-name"
                  value={form.name}
                  onChange={(event) => updateForm("name", event.target.value)}
                  placeholder="예: 벚꽃반"
                  required
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="class-description">학습 내용</FieldLabel>
                <Textarea
                  id="class-description"
                  value={form.description}
                  onChange={(event) => updateForm("description", event.target.value)}
                  placeholder="예: 한글 기초 학습"
                  required
                />
              </Field>

              <EditorActions>
                <SecondaryButton type="button" onClick={closeEditor}>
                  취소
                </SecondaryButton>
                {editingId ? (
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

function ClassSection({
  group,
  isEditMode,
  items,
  onEdit,
}: {
  group: ClassGroup;
  isEditMode: boolean;
  items: ClassItem[];
  onEdit: (item: ClassItem) => void;
}) {
  return (
    <Section>
      <SectionTitle>{group.label}</SectionTitle>
      <TimeTable aria-label={`${group.label} 시간표`}>
        {group.times.map((time) => (
          <TimeRow key={time}>{time}</TimeRow>
        ))}
      </TimeTable>

      <ClassList>
        {items.length > 0 ? (
          items.map((item) => (
            <ClassCard key={item.id}>
              <ClassName>{item.name}</ClassName>
              <ClassDescriptionList>
                {toDescriptionItems(item.description).map((description) => (
                  <li key={description}>{description}</li>
                ))}
              </ClassDescriptionList>
              {isEditMode ? (
                <ItemEditButton type="button" onClick={() => onEdit(item)}>
                  <span>수정</span>
                  <IconEdit aria-hidden="true" size={16} stroke={2} />
                </ItemEditButton>
              ) : null}
            </ClassCard>
          ))
        ) : (
          <EmptyState>등록된 반이 없습니다.</EmptyState>
        )}
      </ClassList>
    </Section>
  );
}
