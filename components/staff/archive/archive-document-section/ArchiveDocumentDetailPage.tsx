"use client";

import {
  ArchiveDocumentDetailPage as ArchiveDocumentDetailPageView,
  type ArchiveDocumentDetailPageProps,
} from "@fsd/_pages/archive/documents";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function ArchiveDocumentDetailPage(
  props: Omit<ArchiveDocumentDetailPageProps, "session">,
) {
  const session = useAuthSession();
  return <ArchiveDocumentDetailPageView {...props} session={session} />;
}
