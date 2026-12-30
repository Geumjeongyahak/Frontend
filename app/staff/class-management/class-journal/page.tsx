import { Suspense } from "react";
import ClassJournalListPageClient from "@fsd/_app/routes/class-journal-list";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ClassJournalListPageClient />
    </Suspense>
  );
}
