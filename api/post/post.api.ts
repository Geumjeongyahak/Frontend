import { configureAuth } from "@fsd/_app/bootstrap";

configureAuth();

export {
  getPosts,
  getPublicPosts,
  getChannelPosts,
  createPost,
  getPost,
  getPublicPost,
  updatePost,
  deletePost,
  createDraft,
  getMyDrafts,
  saveDraft,
  publishPost,
  pinPost,
  attachPostImage,
  attachPostFile,
  attachPostAttachment,
  detachPostAttachment,
  attachAdminPostImage,
  attachAdminPostAttachment,
  detachAdminPostAttachment,
} from "@fsd/entities/content/post";
