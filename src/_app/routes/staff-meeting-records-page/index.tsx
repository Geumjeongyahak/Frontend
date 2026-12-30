"use client";

import type { ComponentProps } from "react";
import { MeetingRecordsPage } from "@fsd/_pages/archive/meeting-records";
import MeetingRecordAdapter from "../staff-meeting-record-adapter";

export default function MeetingRecordsPageAdapter(
  props: ComponentProps<typeof MeetingRecordsPage>,
) {
  return (
    <MeetingRecordAdapter>
      <MeetingRecordsPage {...props} />
    </MeetingRecordAdapter>
  );
}
