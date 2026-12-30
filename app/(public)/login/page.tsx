import { LoginScreen } from "@fsd/_pages/auth/login";

type LoginPageProps = {
  searchParams?: Promise<{ returnTo?: string }>;
};

export default async function Page({ searchParams }: LoginPageProps) {
  const resolvedSearchParams = await searchParams;
  return <LoginScreen returnTo={resolvedSearchParams?.returnTo} />;
}
