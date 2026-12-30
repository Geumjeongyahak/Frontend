"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import styled, { keyframes } from "styled-components";
import { login } from "@fsd/features/auth/auth-by-email";
import { GoogleLoginButton, setGoogleOAuthIntent } from "@fsd/features/auth/auth-by-google";
import { baseURL } from "@fsd/shared/api";
import { clearLocalSession, logout } from "@fsd/features/auth/sign-out";
import { Input as AuthInput } from "@fsd/shared/ui/auth-presentation";
import { LoadingSpinner } from "@fsd/shared/ui/loading-spinner";
import { HomeCard } from "@fsd/shared/ui/home-card";
import { useAuthSession } from "@fsd/entities/organization/user";
import { colors, layout, radii, spacing, typography } from "@fsd/shared/config";

type LoginFormState = {
  email: string;
  password: string;
};

const initialLoginForm: LoginFormState = {
  email: "",
  password: "",
};

const sessionActions = { clearLocalSession, logout };

export default function LoginCard() {
  const router = useRouter();
  const { status, user, signOut } = useAuthSession(sessionActions);
  const [form, setForm] = useState(initialLoginForm);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const displayName = user?.name ?? "회원";
  const canSubmit = form.email.trim().length > 0 && form.password.length > 0;

  async function handleLogout() {
    await signOut();
    router.replace("/");
  }

  function handleGoogleLogin() {
    setGoogleOAuthIntent("login");
    window.location.assign(`${baseURL}/api/v1/auth/google`);
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canSubmit || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      await login({
        email: form.email.trim(),
        password: form.password,
      });
      setForm(initialLoginForm);
    } catch {
      setErrorMessage("입력하신 정보를 다시 확인해주세요.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (status === "loading") {
    return (
      <Card title="로그인">
        <PendingContent aria-label="로그인 상태 확인 중" aria-live="polite">
          <LoadingSpinner label="로그인 상태 확인 중" />
        </PendingContent>
      </Card>
    );
  }

  if (status === "authenticated") {
    return (
      <SignedInCard aria-label="로그인 사용자 정보">
        <Flower aria-hidden="true" />
        <WelcomeMessage>
          <GreetingText>안녕하세요</GreetingText>
          <NameText>
            <strong>{displayName}</strong>
            <span> 선생님</span>
          </NameText>
        </WelcomeMessage>
        <LogoutButton type="button" onClick={handleLogout}>
          로그아웃
        </LogoutButton>
      </SignedInCard>
    );
  }

  return (
    <Card title="로그인">
      <Form aria-label="로그인 폼" onSubmit={handleLogin}>
        <InputGroup>
          <Input
            type="email"
            placeholder="이메일"
            autoComplete="email"
            value={form.email}
            onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
          />
          <Input
            type="password"
            placeholder="비밀번호"
            autoComplete="current-password"
            value={form.password}
            onChange={(event) =>
              setForm((current) => ({ ...current, password: event.target.value }))
            }
          />
        </InputGroup>
        <ErrorText role="status" aria-live="polite" $visible={Boolean(errorMessage)}>
          {errorMessage}
        </ErrorText>
        <ButtonGroup>
          <SubmitButton type="submit" disabled={!canSubmit || isSubmitting}>
            {isSubmitting ? "로그인 중" : "로그인"}
          </SubmitButton>
          <GoogleLoginButton
            type="button"
            size="compact"
            onClick={handleGoogleLogin}
            disabled={isSubmitting}
          />
        </ButtonGroup>
      </Form>
    </Card>
  );
}

const Card = styled(HomeCard)`
  min-width: 0;
  height: 100%;
  min-height: 18.75rem;
  background-color: ${colors.background};
  border: 0.0625rem solid ${colors.border};
  display: flex;
  flex-direction: column;
  gap: ${spacing.space12};

  & > div:first-child {
    margin-bottom: 0;
  }

  & > div:last-child {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  @media (min-width: 120rem) {
    min-height: 26.5rem;

    & > div:first-child {
      margin-bottom: 8px;
    }
  }

  @media (max-width: ${layout.breakpointMobile}) {
    min-height: 16rem;
  }
`;

const SignedInCard = styled.section`
  position: relative;
  min-width: 0;
  height: 100%;
  min-height: 18.75rem;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding: 2.25rem 1.75rem;
  border-radius: ${radii.radius30};
  background: ${colors.point};

  @media (min-width: 120rem) {
    min-height: 26.5rem;
    padding: 3.75rem 2.5rem;
  }

  @media (max-width: ${layout.breakpointMobile}) {
    min-height: 16rem;
  }
`;

const Flower = styled.span`
  position: absolute;
  top: 2.25rem;
  right: 2.125rem;
  width: 2.375rem;
  height: 2.375rem;
  border-radius: 50%;
  background: ${colors.white};
  box-shadow:
    0 -0.6875rem 0 ${colors.white},
    0 0.6875rem 0 ${colors.white},
    -0.6875rem 0 0 ${colors.white},
    0.6875rem 0 0 ${colors.white},
    -0.5rem -0.5rem 0 ${colors.white},
    0.5rem -0.5rem 0 ${colors.white},
    -0.5rem 0.5rem 0 ${colors.white},
    0.5rem 0.5rem 0 ${colors.white};

  @media (min-width: 120rem) {
    top: 3.5rem;
    right: 3.125rem;
    width: 3.5rem;
    height: 3.5rem;
    box-shadow:
      0 -1rem 0 ${colors.white},
      0 1rem 0 ${colors.white},
      -1rem 0 0 ${colors.white},
      1rem 0 0 ${colors.white},
      -0.75rem -0.75rem 0 ${colors.white},
      0.75rem -0.75rem 0 ${colors.white},
      -0.75rem 0.75rem 0 ${colors.white},
      0.75rem 0.75rem 0 ${colors.white};
  }
`;

const slideFadeIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(0.75rem);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
`;

const WelcomeMessage = styled.p`
  margin: 0;
  color: ${colors.white};
  font-size: ${typography.fontSize32};
  font-weight: 300;
  line-height: 1.25;
  word-break: keep-all;

  strong {
    font-weight: 800;
  }

  @media (min-width: 120rem) {
    font-size: 3rem;
    line-height: 1.25;
  }

  @media (max-width: ${layout.breakpointMobile}) {
    font-size: ${typography.fontSize24};
  }
`;

const GreetingText = styled.span`
  display: block;
  opacity: 0;
  animation: ${slideFadeIn} 1.2s ease-out forwards;
`;

const NameText = styled.span`
  display: block;
  opacity: 0;
  animation: ${slideFadeIn} 1.6s ease-out 0.7s forwards;
`;

const Form = styled.form`
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: ${spacing.space20};

  @media (min-width: 120rem) {
    gap: ${spacing.space32};
  }
`;

const InputGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${spacing.space8};

  @media (min-width: 120rem) {
    gap: ${spacing.space12};
  }
`;

const ErrorText = styled.p<{ $visible: boolean }>`
  position: absolute;
  top: calc(5.75rem + ${spacing.space4});
  left: 0;
  right: 0;
  min-height: 1.375rem;
  color: #d97b7b;
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight150};
  visibility: ${({ $visible }) => ($visible ? "visible" : "hidden")};

  @media (min-width: 120rem) {
    top: calc(7.9rem + ${spacing.space8});
    font-size: ${typography.fontSize18};
  }
`;

const Input = styled(AuthInput)`
  font-family: ${typography.fontFamily};
  height: 2.75rem;
  border-radius: 8px;
  background-color: ${colors.white};
  font-size: ${typography.fontSize16};

  @media (min-width: 120rem) {
    height: 3.75rem;
    border-radius: 10px;
    font-size: ${typography.fontSize24};
  }

  &:focus::placeholder {
    color: transparent;
  }
`;

const SubmitButton = styled.button`
  width: 100%;
  height: 2.75rem;
  border: 0;
  border-radius: 8px;
  background-color: ${colors.point};
  color: ${colors.white};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-family: ${typography.fontFamily};
  font-size: ${typography.fontSize16};
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;

  @media (min-width: 120rem) {
    height: 3.75rem;
    border-radius: 10px;
    font-size: ${typography.fontSize24};
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.65;
  }
`;

const ButtonGroup = styled.div`
  display: grid;
  gap: ${spacing.space8};

  @media (min-width: 120rem) {
    gap: ${spacing.space12};
  }
`;

const PendingContent = styled.div`
  min-height: 100%;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
`;

const LogoutButton = styled.button`
  position: absolute;
  top: ${spacing.space20};
  left: ${spacing.space20};
  border: 1px solid rgba(255, 255, 255, 0.8);
  border-radius: ${radii.radius999};
  padding: ${spacing.space8} ${spacing.space16};
  background: transparent;
  color: ${colors.white};
  font-family: ${typography.fontFamily};
  font-size: ${typography.fontSize14};
  font-weight: 700;
  line-height: ${typography.lineHeight130};
  cursor: pointer;

  &:hover {
    background: rgba(255, 255, 255, 0.14);
  }
`;
