import { configureAuth } from "@fsd/_app/bootstrap";

configureAuth();

export {
  getLessonExchangeRequests,
  createLessonExchangeRequest,
  getLessonExchangeRequestDetail,
  updateLessonExchangeRequest,
  rejectLessonExchangeRequest,
  cancelLessonExchangeRequest,
  approveLessonExchangeRequest,
  getLessonExchangeProposals,
  createLessonExchangeProposal,
  updateLessonExchangeProposal,
  withdrawLessonExchangeProposal,
  acceptLessonExchangeProposal,
} from "@fsd/entities/requests/lesson-exchange";
