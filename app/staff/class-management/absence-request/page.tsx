import { Suspense } from "react";
import AbsenceListPageClient from "@fsd/_app/routes/absence-list";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AbsenceListPageClient />
    </Suspense>
  );
}
