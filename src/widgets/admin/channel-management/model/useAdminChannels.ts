"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  channelQueryKeys,
  createChannel,
  deleteChannel,
  getChannel,
  updateChannel,
  type ChannelAccessLevel,
  type ChannelListItemDto,
  type ChannelType,
} from "@fsd/entities/content/channel";
import { extractApiErrorMessage } from "@fsd/shared/api";

export type ChannelFormState = {
  name: string;
  description: string;
  channelType: ChannelType;
  accessLevel: ChannelAccessLevel;
  allowGuestRead: boolean;
  isDefault: boolean;
  isActive: boolean;
};

const emptyChannelForm: ChannelFormState = {
  name: "",
  description: "",
  channelType: "NOTICE",
  accessLevel: "READ_WRITE",
  allowGuestRead: false,
  isDefault: false,
  isActive: true,
};

function mapChannelFormToPayload(form: ChannelFormState) {
  return {
    name: form.name.trim(),
    description: form.description.trim() || undefined,
    channelType: form.channelType,
    accessLevel: form.accessLevel,
    allowGuestRead: form.allowGuestRead,
    isDefault: form.isDefault,
    isActive: form.isActive,
  };
}

type Options = {
  enabled: boolean;
  channels: ChannelListItemDto[];
  notifySuccess: (message: string) => void;
  notifyError: (message: string) => void;
};

export function useAdminChannels({ enabled, channels, notifySuccess, notifyError }: Options) {
  const queryClient = useQueryClient();
  const [selectedChannelId, setSelectedChannelId] = useState<number | null>(null);
  const [channelSearch, setChannelSearch] = useState("");
  const [channelForm, setChannelForm] = useState(emptyChannelForm);
  const [isChannelEditing, setIsChannelEditing] = useState(false);
  const [isChannelCreateModalOpen, setIsChannelCreateModalOpen] = useState(false);
  const [isChannelDeleteConfirmOpen, setIsChannelDeleteConfirmOpen] = useState(false);

  const channelDetailQuery = useQuery({
    queryKey: selectedChannelId
      ? channelQueryKeys.admin.detail(selectedChannelId)
      : ["admin", "channels", "detail", "none"],
    queryFn: () => getChannel({ id: selectedChannelId ?? 0 }),
    enabled: enabled && selectedChannelId !== null,
  });

  const filteredChannels = useMemo(() => {
    const keyword = channelSearch.trim().toLowerCase();
    const searchedChannels = keyword
      ? channels.filter(
          (item) =>
            item.name?.toLowerCase().includes(keyword) ||
            item.description?.toLowerCase().includes(keyword) ||
            String(item.id ?? "").includes(keyword),
        )
      : channels;
    return [...searchedChannels].sort((first, second) => {
      const firstId = typeof first.id === "number" ? first.id : Number.POSITIVE_INFINITY;
      const secondId = typeof second.id === "number" ? second.id : Number.POSITIVE_INFINITY;
      return firstId - secondId;
    });
  }, [channelSearch, channels]);

  function resetSelection() {
    setSelectedChannelId(null);
    setIsChannelEditing(false);
    setIsChannelDeleteConfirmOpen(false);
  }

  function selectChannel(item: ChannelListItemDto) {
    if (!item.id) return;
    setSelectedChannelId(item.id);
    setIsChannelEditing(false);
    setIsChannelDeleteConfirmOpen(false);
    setChannelForm({
      name: item.name ?? "",
      description: item.description ?? "",
      channelType: item.channelType ?? "NOTICE",
      accessLevel: item.accessLevel ?? "READ_WRITE",
      allowGuestRead: item.allowGuestRead ?? false,
      isDefault: item.isDefault ?? false,
      isActive: item.isActive ?? true,
    });
  }

  const createChannelMutation = useMutation({
    mutationFn: () => createChannel(mapChannelFormToPayload(channelForm)),
    onSuccess: () => {
      notifySuccess("채널을 생성했습니다.");
      setIsChannelCreateModalOpen(false);
      setChannelForm(emptyChannelForm);
      queryClient.invalidateQueries({ queryKey: channelQueryKeys.admin.list() });
    },
    onError: (error) => notifyError(extractApiErrorMessage(error, "채널 생성에 실패했습니다.")),
  });
  const updateChannelMutation = useMutation({
    mutationFn: () =>
      updateChannel({ id: selectedChannelId ?? 0 }, mapChannelFormToPayload(channelForm)),
    onSuccess: () => {
      notifySuccess("채널을 수정했습니다.");
      setIsChannelEditing(false);
      queryClient.invalidateQueries({ queryKey: channelQueryKeys.admin.list() });
      if (selectedChannelId) {
        queryClient.invalidateQueries({
          queryKey: channelQueryKeys.admin.detail(selectedChannelId),
        });
      }
    },
    onError: (error) => notifyError(extractApiErrorMessage(error, "채널 수정에 실패했습니다.")),
  });
  const deleteChannelMutation = useMutation({
    mutationFn: () => deleteChannel({ id: selectedChannelId ?? 0 }),
    onSuccess: () => {
      notifySuccess("채널을 삭제했습니다.");
      resetSelection();
      setChannelForm(emptyChannelForm);
      queryClient.invalidateQueries({ queryKey: channelQueryKeys.admin.list() });
    },
    onError: (error) => notifyError(extractApiErrorMessage(error, "채널 삭제에 실패했습니다.")),
  });

  return {
    channels: filteredChannels,
    selectedChannelId,
    isChannelEditing,
    isChannelCreateModalOpen,
    isChannelDeleteConfirmOpen,
    channelSearch,
    channelForm,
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
    resetSelection,
  };
}
