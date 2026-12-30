import type { GoogleCallbackRedirectQueryParamsDto } from "@fsd/features/auth/auth-by-google";
import { GoogleSignupForm } from "@fsd/_pages/auth/google-signup";

type PageProps = {
  searchParams?: Promise<GoogleCallbackRedirectQueryParamsDto>;
};

export default async function Page({ searchParams }: PageProps) {
  const resolvedSearchParams = (await searchParams) ?? {};

  return <GoogleSignupForm searchParams={resolvedSearchParams} />;
}
