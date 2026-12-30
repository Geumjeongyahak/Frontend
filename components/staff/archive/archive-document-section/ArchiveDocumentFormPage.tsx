"use client";

import {
  ArchiveDocumentFormPage as ArchiveDocumentFormPageView,
  type ArchiveDocumentFormPageProps,
} from "@fsd/_pages/archive/documents";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function ArchiveDocumentFormPage(
  props: Omit<ArchiveDocumentFormPageProps, "session">,
) {
  const session = useAuthSession();
  return <ArchiveDocumentFormPageView {...props} session={session} />;
}
