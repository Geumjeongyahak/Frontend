import MeetingRecordDetailPage from "@fsd/_app/routes/staff-meeting-record-detail-page";

type PageProps = {
  params: Promise<{
    postId: string;
  }>;
};

export default async function Page({ params }: PageProps) {
  const { postId } = await params;
  return <MeetingRecordDetailPage recordId={Number(postId)} />;
}
