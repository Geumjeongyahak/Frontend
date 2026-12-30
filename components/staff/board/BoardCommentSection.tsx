"use client";

import { PostComments } from "@fsd/widgets/content/post-comments";
import { useAuthSession } from "@fsd/_app/session";

export default function BoardCommentSection({
  channelId,
  postId,
}: {
  channelId: number;
  postId: number;
}) {
  const { status, user } = useAuthSession();
  return <PostComments channelId={channelId} postId={postId} authStatus={status} user={user} />;
}
