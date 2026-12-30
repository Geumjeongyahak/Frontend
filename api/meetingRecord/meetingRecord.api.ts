import { configureAuth } from "@fsd/_app/bootstrap";

configureAuth();

export {
  getMeetingRecords,
  createMeetingRecord,
  getMeetingRecord,
  updateMeetingRecord,
  deleteMeetingRecord,
  createAbsenceReport,
  updateAbsenceReport,
  deleteAbsenceReport,
  attachMeetingRecordFile,
  linkMeetingRecordAttachment,
  deleteMeetingRecordAttachment,
} from "@fsd/entities/meeting-record";
