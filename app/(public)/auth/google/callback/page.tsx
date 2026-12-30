import type { GoogleCallbackRedirectQueryParamsDto } from "@fsd/features/auth/auth-by-google";
import { GoogleCallbackPage } from "@fsd/_pages/auth/google-callback";

type PageProps = {
  searchParams?: Promise<GoogleCallbackRedirectQueryParamsDto>;
};

export default async function Page({ searchParams }: PageProps) {
  const resolvedSearchParams = (await searchParams) ?? {};

  return <GoogleCallbackPage searchParams={resolvedSearchParams} />;
}
