"use client";

import { type ChangeEvent, type FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IconEdit,
  IconExternalLink,
  IconLink,
  IconPhoto,
  IconPlus,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import {
  createHistory,
  deleteHistory,
  getHistories,
  updateHistory,
} from "@fsd/entities/content/site-content";
import { uploadSiteContentImage } from "@fsd/entities/content/site-content";
import { siteContentQueryKeys } from "@fsd/entities/content/site-content";

import {
  type HistoryItem,
  type HistoryFormState,
  sidebarItems,
  emptyForm,
  normalizeHref,
  formatHistoryDateLabel,
  getHistorySortTime,
  mapHistoryItem,
  itemToForm,
  readFileAsDataUrl,
} from "../model/school-history";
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
  TimelineList,
  TimelineItem,
  TimelineMarker,
  TimelineBody,
  ItemHeader,
  ItemTitle,
  ItemEditButton,
  DetailText,
  EmptyState,
  AttachmentRow,
  LinkPill,
  PhotoGrid,
  PhotoPlaceholder,
  PhotoImage,
  EditorBackdrop,
  EditorDialog,
  EditorHeader,
  EditorTitle,
  CloseButton,
  EditorForm,
  Field,
  FieldLabel,
  Input,
  FileControl,
  TwoColumn,
  HiddenFileInput,
  FileButton,
  FileName,
  PreviewGrid,
  PreviewBox,
  PreviewImage,
  RemovePhotoButton,
  EditorActions,
  SecondaryButton,
  DeleteButton,
} from "./SchoolHistoryPage.styles";

export type SchoolHistoryPageProps = { isAdmin: boolean };

export function SchoolHistoryPage({ isAdmin }: SchoolHistoryPageProps) {
  const queryClient = useQueryClient();
  const historiesQuery = useQuery({
    queryKey: siteContentQueryKeys.history(),
    queryFn: getHistories,
  });
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [form, setForm] = useState<HistoryFormState>(emptyForm);
  const [photoFileNames, setPhotoFileNames] = useState<string[]>([]);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  const items = useMemo(
    () =>
      [...(historiesQuery.data?.history ?? [])]
        .sort((left, right) => getHistorySortTime(left) - getHistorySortTime(right))
        .map(mapHistoryItem)
        .filter((item): item is HistoryItem => item !== null) ?? [],
    [historiesQuery.data],
  );

  const refreshHistory = () =>
    queryClient.invalidateQueries({ queryKey: siteContentQueryKeys.history() });

  const createMutation = useMutation({
    mutationFn: createHistory,
    onSuccess: refreshHistory,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: number; body: Parameters<typeof updateHistory>[1] }) =>
      updateHistory({ historyId: id }, body),
    onSuccess: refreshHistory,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteHistory({ historyId: id }),
    onSuccess: refreshHistory,
  });

  function openCreateEditor() {
    setEditingItemId(null);
    setForm(emptyForm);
    setPhotoFileNames([]);
    setIsEditorOpen(true);
  }

  function openEditEditor(item: HistoryItem) {
    setEditingItemId(item.id);
    setForm(itemToForm(item));
    setPhotoFileNames([]);
    setIsEditorOpen(true);
  }

  function closeEditor() {
    setIsEditorOpen(false);
    setEditingItemId(null);
    setForm(emptyForm);
    setPhotoFileNames([]);
  }

  function finishEditMode() {
    closeEditor();
    setIsEditMode(false);
  }

  function updateForm(name: keyof HistoryFormState, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function handlePhotoFileChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;

    const nextPhotos = await Promise.all(
      files.map(async (file) => {
        const [previewSrc, uploaded] = await Promise.all([
          readFileAsDataUrl(file),
          uploadSiteContentImage(file, file.name),
        ]);

        return {
          id: uploaded.fileId ?? `${file.name}-${Date.now()}`,
          fileId: uploaded.fileId,
          alt: file.name,
          src: uploaded.url ?? previewSrc,
        };
      }),
    );

    setPhotoFileNames(files.map((file) => file.name));
    setForm((current) => ({
      ...current,
      photos: [...current.photos, ...nextPhotos],
    }));
    event.target.value = "";
  }

  function removePhoto(photoId: string) {
    setForm((current) => ({
      ...current,
      photos: current.photos.filter((photo) => photo.id !== photoId),
    }));
  }

  async function handleDeleteItem() {
    if (!editingItemId) return;

    await deleteMutation.mutateAsync(editingItemId);
    closeEditor();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const historyDate = form.historyDate.trim();
    if (!historyDate) return;

    const linkHref = normalizeHref(form.linkHref);
    const title = formatHistoryDateLabel(historyDate);
    const body = {
      title,
      historyDate,
      detail: form.detail.trim() || undefined,
      links: linkHref ? [{ label: form.linkLabel.trim(), href: linkHref }] : undefined,
      photos:
        form.photos.length > 0
          ? form.photos
              .filter((photo) => photo.src)
              .map((photo) => ({
                fileId: photo.fileId,
                src: photo.src,
                alt: photo.alt || title,
              }))
          : undefined,
    };

    if (editingItemId) {
      await updateMutation.mutateAsync({ id: editingItemId, body });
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
                const isCurrent = item.href === "/info/history";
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
            <Title>연혁</Title>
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

          {historiesQuery.isLoading ? (
            <EmptyState>연혁 정보를 불러오는 중입니다.</EmptyState>
          ) : historiesQuery.isError ? (
            <EmptyState>연혁 정보를 불러오지 못했습니다.</EmptyState>
          ) : items.length === 0 ? (
            <EmptyState>등록된 연혁이 없습니다.</EmptyState>
          ) : (
            <TimelineList>
              {items.map((item) => (
                <TimelineItem key={item.id}>
                  <TimelineMarker aria-hidden="true" />
                  <TimelineBody>
                    <ItemHeader>
                      <ItemTitle>{item.title}</ItemTitle>
                      {isAdmin && isEditMode ? (
                        <ItemEditButton type="button" onClick={() => openEditEditor(item)}>
                          <span>수정</span>
                          <IconEdit aria-hidden="true" size={16} stroke={2} />
                        </ItemEditButton>
                      ) : null}
                    </ItemHeader>

                    {item.detail ? <DetailText>{item.detail}</DetailText> : null}

                    {item.photos?.length ? (
                      <PhotoGrid>
                        {item.photos.map((photo) =>
                          photo.src ? (
                            <PhotoImage key={photo.id} src={photo.src} alt={photo.alt} />
                          ) : (
                            <PhotoPlaceholder key={photo.id} aria-label={photo.alt}>
                              <IconPhoto aria-hidden="true" size={22} stroke={1.8} />
                            </PhotoPlaceholder>
                          ),
                        )}
                      </PhotoGrid>
                    ) : null}

                    {item.links?.length ? (
                      <AttachmentRow aria-label="관련 링크">
                        {item.links.map((link) => (
                          <LinkPill
                            key={link.id}
                            href={link.href}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={link.label || "관련 링크"}
                            $iconOnly={!link.label}
                          >
                            <IconLink aria-hidden="true" size={18} stroke={2} />
                            {link.label ? <span>{link.label}</span> : null}
                          </LinkPill>
                        ))}
                      </AttachmentRow>
                    ) : null}
                  </TimelineBody>
                </TimelineItem>
              ))}
            </TimelineList>
          )}
        </Content>
      </Stage>

      {isEditorOpen && isAdmin ? (
        <EditorBackdrop role="presentation" onMouseDown={closeEditor}>
          <EditorDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="history-editor-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <EditorHeader>
              <EditorTitle id="history-editor-title">
                {editingItemId ? "연혁 수정" : "연혁 추가"}
              </EditorTitle>
              <CloseButton type="button" onClick={closeEditor} aria-label="닫기">
                <IconX aria-hidden="true" size={20} stroke={2} />
              </CloseButton>
            </EditorHeader>

            <EditorForm onSubmit={handleSubmit}>
              <Field>
                <FieldLabel htmlFor="history-title">날짜</FieldLabel>
                <Input
                  id="history-title"
                  type="date"
                  value={form.historyDate}
                  onChange={(event) => updateForm("historyDate", event.target.value)}
                  required
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="history-detail">세부 내용</FieldLabel>
                <Input
                  id="history-detail"
                  value={form.detail}
                  onChange={(event) => updateForm("detail", event.target.value)}
                  placeholder="추가 설명을 입력하세요"
                />
              </Field>

              <TwoColumn>
                <Field>
                  <FieldLabel htmlFor="history-link-label">링크 이름</FieldLabel>
                  <Input
                    id="history-link-label"
                    value={form.linkLabel}
                    onChange={(event) => updateForm("linkLabel", event.target.value)}
                    placeholder="관련 링크"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="history-link-href">링크 URL</FieldLabel>
                  <Input
                    id="history-link-href"
                    value={form.linkHref}
                    onChange={(event) => updateForm("linkHref", event.target.value)}
                    placeholder="https://..."
                  />
                </Field>
              </TwoColumn>

              <Field>
                <FieldLabel htmlFor="history-photo-file">사진 첨부</FieldLabel>
                <FileControl>
                  <HiddenFileInput
                    id="history-photo-file"
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotoFileChange}
                  />
                  <FileButton htmlFor="history-photo-file">파일 선택</FileButton>
                  <FileName>
                    {photoFileNames.length > 0
                      ? photoFileNames.join(", ")
                      : form.photos.length > 0
                        ? `${form.photos.length}장 첨부됨`
                        : "선택된 파일 없음"}
                  </FileName>
                </FileControl>
              </Field>

              {form.photos.length > 0 ? (
                <PreviewGrid>
                  {form.photos.map((photo) => (
                    <PreviewBox key={photo.id}>
                      <PreviewImage src={photo.src} alt={photo.alt || "첨부 사진 미리보기"} />
                      <RemovePhotoButton
                        type="button"
                        onClick={() => removePhoto(photo.id)}
                        aria-label={`${photo.alt || "첨부 사진"} 제거`}
                      >
                        <IconTrash aria-hidden="true" size={16} stroke={2} />
                        <span>사진 제거</span>
                      </RemovePhotoButton>
                    </PreviewBox>
                  ))}
                </PreviewGrid>
              ) : null}

              <EditorActions>
                <SecondaryButton type="button" onClick={closeEditor}>
                  취소
                </SecondaryButton>
                {editingItemId ? (
                  <DeleteButton type="button" onClick={handleDeleteItem}>
                    삭제
                  </DeleteButton>
                ) : null}
                <ActionButton type="submit">
                  <span>{editingItemId ? "수정 완료" : "추가 완료"}</span>
                  <IconExternalLink aria-hidden="true" size={16} stroke={2} />
                </ActionButton>
              </EditorActions>
            </EditorForm>
          </EditorDialog>
        </EditorBackdrop>
      ) : null}
    </Shell>
  );
}
