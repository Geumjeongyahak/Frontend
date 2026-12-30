import { configureAuth } from "@fsd/_app/bootstrap";

configureAuth();

export {
  subscribePush,
  unsubscribePush,
  getAdminPushConfig,
  sendAdminPushDiagnostics,
  subscribeAdminPush,
  unsubscribeAdminPush,
} from "@fsd/features/notifications/subscribe-push";
