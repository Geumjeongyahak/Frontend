"use client";

import {
  ArchiveDocumentListPage as ArchiveDocumentListPageView,
  type ArchiveDocumentListPageProps,
} from "@fsd/_pages/archive/documents";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function ArchiveDocumentListPage(
  props: Omit<ArchiveDocumentListPageProps, "session">,
) {
  const session = useAuthSession();
  return <ArchiveDocumentListPageView {...props} session={session} />;
}
