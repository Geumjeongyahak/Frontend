import { PasswordResetRequestPage as PasswordResetRequestForm } from "@fsd/_pages/auth/password-reset";

type PageProps = {
  searchParams?: Promise<{ email?: string }>;
};

export default async function Page({ searchParams }: PageProps) {
  const { email = "" } = (await searchParams) ?? {};

  return <PasswordResetRequestForm initialEmail={decodeURIComponent(email)} />;
}
