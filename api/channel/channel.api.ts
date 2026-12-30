import { configureAuth } from "@fsd/_app/bootstrap";

configureAuth();

export {
  getChannels,
  createChannel,
  getChannel,
  updateChannel,
  deleteChannel,
} from "@fsd/entities/content/channel";
