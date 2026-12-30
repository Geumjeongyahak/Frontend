"use client";

import { useState } from "react";
import type { Dispatch, MouseEvent, SetStateAction } from "react";
import type { ChannelListItemDto } from "@fsd/entities/content/channel";
import { ChannelFields } from "./ChannelFields";
import {
  ChannelListSection,
  ChannelListFrame,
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
  ModalBackdrop,
  ModalDialog,
  ModalHeader,
  ConfirmDialog,
  ConfirmTitle,
  ConfirmMessage,
  ChannelActionButton,
} from "./AdminChannelsSection.styles";
import type { ChannelFormState } from "../model/useAdminChannels";
import {
  ButtonRow,
  ControlRow,
  DangerButton,
  DataState,
  FormGrid,
  List,
  ListItem,
  SectionHeaderRow,
  SectionTitle,
  SmallButton,
  Table,
  TablePaddingRows,
  TextInput,
} from "@fsd/shared/ui/admin-controls";

const CHANNELS_PER_PAGE = 11;
type QueryState<TData = unknown> = {
  data?: TData;
  isLoading: boolean;
  isError: boolean;
};

type VoidMutationAction = {
  isPending: boolean;
  mutate: () => void;
};

type AdminChannelsSectionProps = {
  channels: ChannelListItemDto[];
  selectedChannelId: number | null;
  isChannelEditing: boolean;
  isChannelCreateModalOpen: boolean;
  isChannelDeleteConfirmOpen: boolean;
  channelSearch: string;
  channelForm: ChannelFormState;
  channelsQuery: QueryState;
  channelDetailQuery: QueryState<ChannelListItemDto>;
  createChannelMutation: VoidMutationAction;
  updateChannelMutation: VoidMutationAction;
  deleteChannelMutation: VoidMutationAction;
  setSelectedChannelId: Dispatch<SetStateAction<number | null>>;
  setIsChannelEditing: Dispatch<SetStateAction<boolean>>;
  setIsChannelCreateModalOpen: Dispatch<SetStateAction<boolean>>;
  setIsChannelDeleteConfirmOpen: Dispatch<SetStateAction<boolean>>;
  setChannelSearch: Dispatch<SetStateAction<string>>;
  setChannelForm: Dispatch<SetStateAction<ChannelFormState>>;
  selectChannel: (item: ChannelListItemDto) => void;
  emptyChannelForm: ChannelFormState;
};

function formatChannelStatus(isActive?: boolean) {
  return isActive === false ? "비활성" : "활성";
}

export function AdminChannelsSection({
  channels,
  selectedChannelId,
  isChannelEditing,
  isChannelCreateModalOpen,
  isChannelDeleteConfirmOpen,
  channelSearch,
  channelForm,
  channelsQuery,
  channelDetailQuery,
  createChannelMutation,
  updateChannelMutation,
  deleteChannelMutation,
  setSelectedChannelId,
  setIsChannelEditing,
  setIsChannelCreateModalOpen,
  setIsChannelDeleteConfirmOpen,
  setChannelSearch,
  setChannelForm,
  selectChannel,
  emptyChannelForm,
}: AdminChannelsSectionProps) {
  const isDetailOpen = selectedChannelId !== null;
  const [pagination, setPagination] = useState({ page: 1, search: "" });
  const totalPages = Math.max(1, Math.ceil(channels.length / CHANNELS_PER_PAGE));
  const requestedPage = pagination.search === channelSearch ? pagination.page : 1;
  const safeCurrentPage = Math.min(requestedPage, totalPages);
  const pagedChannels = channels.slice(
    (safeCurrentPage - 1) * CHANNELS_PER_PAGE,
    safeCurrentPage * CHANNELS_PER_PAGE,
  );

  function closeChannelDetail() {
    setSelectedChannelId(null);
    setIsChannelEditing(false);
    setIsChannelDeleteConfirmOpen(false);
  }

  function openCreateModal() {
    setSelectedChannelId(null);
    setIsChannelEditing(false);
    setChannelForm(emptyChannelForm);
    setIsChannelCreateModalOpen(true);
  }

  function closeCreateModal() {
    if (createChannelMutation.isPending) {
      return;
    }

    setIsChannelCreateModalOpen(false);
    setChannelForm(emptyChannelForm);
  }

  function cancelEditing() {
    const detail = channelDetailQuery.data;

    setChannelForm({
      name: detail?.name ?? channelForm.name,
      description: detail?.description ?? channelForm.description,
      channelType: detail?.channelType ?? channelForm.channelType,
      accessLevel: detail?.accessLevel ?? channelForm.accessLevel,
      allowGuestRead: detail?.allowGuestRead ?? channelForm.allowGuestRead,
      isDefault: detail?.isDefault ?? channelForm.isDefault,
      isActive: detail?.isActive ?? channelForm.isActive,
    });
    setIsChannelEditing(false);
  }

  function handleChannelListSectionClick(event: MouseEvent<HTMLElement>) {
    if (!isDetailOpen) {
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const isLeftVisibleArea = event.clientX <= bounds.left + bounds.width * 0.25;
    const clickedChannelRow = (event.target as HTMLElement).closest("tbody tr");

    if (isLeftVisibleArea && !clickedChannelRow) {
      closeChannelDetail();
    }
  }

  return (
    <>
      <ChannelListSection $isPanelOpen={isDetailOpen} onClick={handleChannelListSectionClick}>
        <SectionHeaderRow>
          <SectionTitle>채널 목록</SectionTitle>
          <SmallButton type="button" onClick={openCreateModal}>
            신규 개설
          </SmallButton>
        </SectionHeaderRow>

        <ControlRow>
          <TextInput
            value={channelSearch}
            onChange={(event) => setChannelSearch(event.target.value)}
            placeholder="이름 검색"
          />
        </ControlRow>

        <ChannelListFrame>
          <DataState
            isLoading={channelsQuery.isLoading}
            isError={channelsQuery.isError}
            isEmpty={channels.length === 0}
            loadingLabel="채널 목록 불러오는 중"
            errorLabel="채널 목록을 불러오지 못했습니다."
            emptyLabel="채널이 없습니다."
          >
            <Table>
              <thead>
                <tr>
                  <th>채널 ID</th>
                  <th>이름</th>
                  <th>설명</th>
                  <th>유형</th>
                  <th>연결</th>
                  <th>상태</th>
                </tr>
              </thead>
              <tbody>
                {pagedChannels.map((item) => (
                  <tr key={item.id} onClick={() => selectChannel(item)}>
                    <td>{item.id ?? "-"}</td>
                    <td>{item.name ?? "-"}</td>
                    <td>{item.description?.trim() || "-"}</td>
                    <td>{item.channelType ?? "-"}</td>
                    <td>{item.refId ?? "-"}</td>
                    <td>{formatChannelStatus(item.isActive)}</td>
                  </tr>
                ))}
                <TablePaddingRows
                  columnCount={6}
                  visibleRowCount={pagedChannels.length}
                  padTo={CHANNELS_PER_PAGE}
                  keyPrefix="admin-channels"
                />
              </tbody>
            </Table>
          </DataState>
        </ChannelListFrame>

        <Pagination aria-label="페이지 이동">
          <PageArrowButton
            type="button"
            aria-label="이전 페이지"
            disabled={safeCurrentPage === 1}
            onClick={() =>
              setPagination({ page: Math.max(1, safeCurrentPage - 1), search: channelSearch })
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
                onClick={() => setPagination({ page: pageNumber, search: channelSearch })}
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
                search: channelSearch,
              })
            }
          >
            ▶
          </PageArrowButton>
        </Pagination>

        {isDetailOpen ? (
          <>
            <PanelBackdrop aria-hidden="true" />
            <SlidePanel aria-label="채널 상세/수정" onClick={(event) => event.stopPropagation()}>
              <PanelHeader>
                <ClosePanelButton
                  type="button"
                  aria-label="채널 상세 닫기"
                  onClick={closeChannelDetail}
                >
                  <CloseIcon aria-hidden="true" />
                </ClosePanelButton>
                <SectionTitle>{isChannelEditing ? "채널 수정" : "채널 상세"}</SectionTitle>
              </PanelHeader>

              <DataState
                isLoading={channelDetailQuery.isLoading}
                isError={channelDetailQuery.isError}
                isEmpty={!selectedChannelId}
                loadingLabel="채널 상세 불러오는 중"
                errorLabel="채널 상세를 불러오지 못했습니다."
                emptyLabel="채널을 선택하세요."
              >
                <PanelContent>
                  <DetailFormView>
                    <ChannelFields
                      form={channelForm}
                      disabled={!isChannelEditing || updateChannelMutation.isPending}
                      setChannelForm={setChannelForm}
                    />
                  </DetailFormView>

                  <DetailBlock>
                    <DetailBlockTitle>채널 정보</DetailBlockTitle>
                    <List>
                      <ListItem>
                        <span>채널 ID</span>
                        <span>{channelDetailQuery.data?.id ?? "-"}</span>
                      </ListItem>
                      <ListItem>
                        <span>설명</span>
                        <span>{channelDetailQuery.data?.description?.trim() || "-"}</span>
                      </ListItem>
                      <ListItem>
                        <span>유형</span>
                        <span>{channelDetailQuery.data?.channelType ?? "-"}</span>
                      </ListItem>
                      <ListItem>
                        <span>바인딩</span>
                        <span>{channelDetailQuery.data?.bindingType ?? "-"}</span>
                      </ListItem>
                      <ListItem>
                        <span>연결 대상</span>
                        <span>{channelDetailQuery.data?.refId ?? "-"}</span>
                      </ListItem>
                    </List>
                  </DetailBlock>

                  <ButtonRow>
                    {isChannelEditing ? (
                      <>
                        <ChannelActionButton
                          type="button"
                          onClick={() => updateChannelMutation.mutate()}
                          disabled={updateChannelMutation.isPending || !channelForm.name.trim()}
                        >
                          저장
                        </ChannelActionButton>
                        <SmallButton
                          type="button"
                          disabled={updateChannelMutation.isPending}
                          onClick={cancelEditing}
                        >
                          취소
                        </SmallButton>
                      </>
                    ) : (
                      <>
                        <ChannelActionButton
                          type="button"
                          disabled={!selectedChannelId}
                          onClick={() => setIsChannelEditing(true)}
                        >
                          수정
                        </ChannelActionButton>
                        <DangerButton
                          type="button"
                          disabled={deleteChannelMutation.isPending}
                          onClick={() => setIsChannelDeleteConfirmOpen(true)}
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
      </ChannelListSection>

      {isChannelCreateModalOpen ? (
        <ModalBackdrop onMouseDown={closeCreateModal}>
          <ModalDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="channel-create-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <ModalHeader>
              <SectionTitle id="channel-create-modal-title">채널 생성</SectionTitle>
              <SmallButton
                type="button"
                disabled={createChannelMutation.isPending}
                onClick={closeCreateModal}
              >
                닫기
              </SmallButton>
            </ModalHeader>
            <FormGrid
              onSubmit={(event) => {
                event.preventDefault();
                createChannelMutation.mutate();
              }}
            >
              <ChannelFields
                form={channelForm}
                disabled={createChannelMutation.isPending}
                setChannelForm={setChannelForm}
              />
              <ButtonRow>
                <ChannelActionButton
                  type="submit"
                  disabled={createChannelMutation.isPending || !channelForm.name.trim()}
                >
                  생성
                </ChannelActionButton>
                <SmallButton
                  type="button"
                  disabled={createChannelMutation.isPending}
                  onClick={closeCreateModal}
                >
                  취소
                </SmallButton>
              </ButtonRow>
            </FormGrid>
          </ModalDialog>
        </ModalBackdrop>
      ) : null}

      {isChannelDeleteConfirmOpen ? (
        <ModalBackdrop onMouseDown={() => setIsChannelDeleteConfirmOpen(false)}>
          <ConfirmDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="channel-delete-confirm-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <ConfirmTitle id="channel-delete-confirm-title">채널 삭제</ConfirmTitle>
            <ConfirmMessage>삭제하시겠습니까?</ConfirmMessage>
            <ButtonRow>
              <DangerButton
                type="button"
                disabled={deleteChannelMutation.isPending}
                onClick={() => deleteChannelMutation.mutate()}
              >
                확인
              </DangerButton>
              <SmallButton
                type="button"
                disabled={deleteChannelMutation.isPending}
                onClick={() => setIsChannelDeleteConfirmOpen(false)}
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
