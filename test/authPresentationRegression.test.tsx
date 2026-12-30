import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AuthShell } from "@fsd/shared/ui/auth-presentation";
import { AuthActionCard, ActionButton, ActionForm } from "@fsd/shared/ui/auth-presentation";
import { Field, Form, Input, Label, Status, SubmitButton } from "@fsd/shared/ui/auth-presentation";

afterEach(cleanup);

it("renders the supplied shell navigation and content", () => {
  render(
    <AuthShell switchText="계정 안내" switchLabel="로그인" switchHref="/login" panelSize="wide">
      <h1>합성 화면</h1>
    </AuthShell>,
  );
  expect(screen.getByRole("heading", { name: "합성 화면" })).toBeTruthy();
  expect(screen.getByText("계정 안내")).toBeTruthy();
  expect(screen.getByRole("link", { name: "로그인" }).getAttribute("href")).toBe("/login");
});

it("preserves form attributes, status visibility props and disabled submission", () => {
  const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
  render(
    <Form onSubmit={submit}>
      <Field>
        <Label htmlFor="email">이메일</Label>
        <Input id="email" type="email" required defaultValue="test@example.test" />
      </Field>
      <Status $tone="error" $visible>
        입력 오류
      </Status>
      <SubmitButton type="submit" disabled>
        제출
      </SubmitButton>
    </Form>,
  );
  expect((screen.getByLabelText("이메일") as HTMLInputElement).type).toBe("email");
  expect((screen.getByRole("button", { name: "제출" }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByText("입력 오류")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "제출" }));
  expect(submit).not.toHaveBeenCalled();
});

it("renders optional action card sections and forwards action button events", () => {
  const click = vi.fn();
  render(
    <AuthActionCard
      icon={<span>아이콘</span>}
      title="확인"
      description="설명"
      status="완료"
      statusTone="success"
      showProgress
      footer="하단"
    >
      <ActionForm>
        <ActionButton type="button" onClick={click}>
          다시 시도
        </ActionButton>
      </ActionForm>
    </AuthActionCard>,
  );
  expect(screen.getByRole("heading", { name: "확인" })).toBeTruthy();
  expect(screen.getByText("완료")).toBeTruthy();
  expect(screen.getByText("하단")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
  expect(click).toHaveBeenCalledOnce();
});
