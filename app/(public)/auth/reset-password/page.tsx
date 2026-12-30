import { PasswordResetPage as PasswordResetForm } from "@fsd/_pages/auth/password-reset";

type PageProps = {
  searchParams?: Promise<{ email?: string; code?: string }>;
};

export default async function Page({ searchParams }: PageProps) {
  const { email = "", code = "" } = (await searchParams) ?? {};

  return (
    <PasswordResetForm email={decodeURIComponent(email)} resetCode={decodeURIComponent(code)} />
  );
}
