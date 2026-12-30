import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AdminPostCreateDialog } from "./AdminPostCreateDialog";
import type { PostCreateState } from "../model/useAdminPosts";

vi.mock("@fsd/shared/ui/rich-text", () => ({ ToastEditorField: () => null }));
afterEach(cleanup);

it("게시글 작성에서 반을 바꾸면 해당 채널을 선택하고 제출한다", () => {
  const mutate = vi.fn();
  const close = vi.fn();
  function Harness() {
    const [postCreate, setPostCreate] = useState<PostCreateState>({
      channelScope: "",
      channelTargetId: "",
      channelId: "",
      title: "",
      status: "PUBLISHED",
      allowComment: true,
      isPinned: false,
      thumbnailUrl: "",
      contentHtml: "",
    });
    return (
      <AdminPostCreateDialog
        isOpen
        postCreate={postCreate}
        setPostCreate={setPostCreate}
        noticeChannelId={1}
        classroomChannelOptions={[{ targetId: "2", channelId: "9", label: "테스트 반" }]}
        departmentChannelOptions={[]}
        createPostMutation={{ isPending: false, mutate }}
        closeCreateModal={close}
      />
    );
  }
  render(<Harness />);
  fireEvent.change(screen.getByLabelText("채널 구분"), { target: { value: "CLASSROOM" } });
  fireEvent.change(screen.getByLabelText("반/부서 선택"), { target: { value: "2" } });
  fireEvent.change(screen.getByLabelText("제목"), { target: { value: "테스트 게시글" } });
  const submit = screen.getByRole("button", { name: "게시글 작성" });
  expect(submit.hasAttribute("disabled")).toBe(false);
  fireEvent.click(submit);
  expect(mutate).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "취소" }));
  expect(close).toHaveBeenCalledOnce();
});
