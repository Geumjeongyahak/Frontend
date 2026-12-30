import { Suspense } from "react";
import ClassJournalDetailPageClient from "@fsd/_app/routes/class-journal-detail";

type PageProps = {
  params: Promise<{
    postId: string;
  }>;
};

export default async function StaffClassJournalPostPage({ params }: PageProps) {
  const { postId } = await params;
  const dailyScheduleId = Number(postId);

  return (
    <Suspense fallback={null}>
      <ClassJournalDetailPageClient dailyScheduleId={dailyScheduleId} />
    </Suspense>
  );
}
