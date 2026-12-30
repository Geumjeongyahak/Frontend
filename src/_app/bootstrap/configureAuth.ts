import { refreshSession } from "@fsd/entities/organization/user";
import { configureAuthClient } from "@fsd/shared/api";

export function configureAuth() {
  configureAuthClient(refreshSession);
}
