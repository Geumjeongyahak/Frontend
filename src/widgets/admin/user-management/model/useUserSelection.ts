"use client";

import { useState } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

type UserSelection = {
  selectedUserId: number | null;
  isUserEditing: boolean;
  isUserDeleteConfirmOpen: boolean;
};

const initialSelection: UserSelection = {
  selectedUserId: null,
  isUserEditing: false,
  isUserDeleteConfirmOpen: false,
};

type UserSelectionStore = UserSelection & {
  setSelectedUserId: (id: number | null) => void;
  setIsUserEditing: (editing: boolean) => void;
  setIsUserDeleteConfirmOpen: (open: boolean) => void;
  resetSelection: () => void;
};

function createSelectionStore() {
  return createStore<UserSelectionStore>((set) => ({
    ...initialSelection,
    setSelectedUserId: (selectedUserId) => set({ selectedUserId }),
    setIsUserEditing: (isUserEditing) => set({ isUserEditing }),
    setIsUserDeleteConfirmOpen: (isUserDeleteConfirmOpen) => set({ isUserDeleteConfirmOpen }),
    resetSelection: () => set(initialSelection),
  }));
}

export function useUserSelection() {
  const [store] = useState(createSelectionStore);
  return useStore(store);
}
