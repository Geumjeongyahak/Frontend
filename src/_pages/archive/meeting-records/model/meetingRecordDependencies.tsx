"use client";

import { createContext, useContext, type ComponentType, type ReactNode } from "react";
import type { AuthSessionStatus, UserResponseDto } from "@fsd/entities/organization/user";

export type MeetingRecordSession = {
  status: AuthSessionStatus;
  user: Pick<UserResponseDto, "id" | "name" | "nickname" | "email" | "role"> | null;
};

type Dependencies = {
  session: MeetingRecordSession;
  Editor: ComponentType<{ initialValue: string; onChange: (value: string) => void }>;
  Viewer: ComponentType<{ value: string }>;
};

const MeetingRecordContext = createContext<Dependencies | null>(null);

export function MeetingRecordProvider({
  children,
  ...dependencies
}: Dependencies & { children: ReactNode }) {
  return (
    <MeetingRecordContext.Provider value={dependencies}>{children}</MeetingRecordContext.Provider>
  );
}

export function useMeetingRecordDependencies() {
  const dependencies = useContext(MeetingRecordContext);
  if (!dependencies) throw new Error("MeetingRecordProvider가 필요합니다.");
  return dependencies;
}
