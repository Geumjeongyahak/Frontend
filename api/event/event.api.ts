import { configureAuth } from "@fsd/_app/bootstrap";
configureAuth();
export {
  getEvents,
  getAllEvents,
  getEvent,
  createEvent,
  updateEvent,
  deleteEvent,
} from "@fsd/entities/learning/event";
