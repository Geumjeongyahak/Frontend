"use client";

import type { ComponentType } from "react";
import {
  SchoolRulesEditAction,
  SchoolRulesEditorProvider,
  SchoolRulesContentPanel,
  type SchoolRulesSession,
} from "../model/SchoolRulesEditor";
import { HeaderRow, PageSection, Title } from "./SchoolRulesPage.styles";

export type SchoolRulesPageProps = {
  session: SchoolRulesSession;
  EditorField: ComponentType<{ initialValue: string; onChange: (value: string) => void }>;
  ViewerField: ComponentType<{ value: string }>;
};

export function SchoolRulesPage({ session, EditorField, ViewerField }: SchoolRulesPageProps) {
  return (
    <PageSection>
      <SchoolRulesEditorProvider session={session}>
        <HeaderRow>
          <Title>교칙</Title>
          <SchoolRulesEditAction />
        </HeaderRow>
        <SchoolRulesContentPanel EditorField={EditorField} ViewerField={ViewerField} />
      </SchoolRulesEditorProvider>
    </PageSection>
  );
}
