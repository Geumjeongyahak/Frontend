import { configureAuth } from "@fsd/_app/bootstrap";
import { authClient } from "@fsd/shared/api";

configureAuth();

export default authClient;
