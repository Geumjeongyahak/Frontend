import { configureAuth } from "@fsd/_app/bootstrap";

configureAuth();

export {
  PUSH_TOKEN_STORAGE_KEY,
  syncPushSubscription,
} from "@fsd/features/notifications/subscribe-push";
