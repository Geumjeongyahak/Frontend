import { configureAuth } from "@fsd/_app/bootstrap";

configureAuth();

export {
  getComments,
  createComment,
  updateComment,
  deleteComment,
} from "@fsd/entities/content/post";
