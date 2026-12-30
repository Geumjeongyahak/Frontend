import { redirect } from "next/navigation";
import ArchiveDocumentListPage from "@fsd/_app/routes/staff-archive-document-list-page";
import { archiveDocumentConfigs } from "@fsd/entities/content/channel";

type PageProps = {
  searchParams?: Promise<{
    page?: string;
  }>;
};

const config = archiveDocumentConfigs.handover;

export default async function Page({ searchParams }: PageProps) {
  const resolvedSearchParams = await searchParams;
  const parsedPage = resolvedSearchParams?.page ? Number(resolvedSearchParams.page) : 1;

  if (!Number.isInteger(parsedPage) || parsedPage < 1) {
    redirect(config.listPath);
  }

  return <ArchiveDocumentListPage config={config} initialPage={parsedPage} />;
}
