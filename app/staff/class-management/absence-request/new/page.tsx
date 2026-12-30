import { Suspense } from "react";
import { AbsenceRequestCreatePage as AbsenceRequestForm } from "@fsd/_pages/staff/absence-request";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AbsenceRequestForm />
    </Suspense>
  );
}
