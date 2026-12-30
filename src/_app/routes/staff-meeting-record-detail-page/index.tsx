"use client";

import type { ComponentProps } from "react";
import { MeetingRecordDetailPage } from "@fsd/_pages/archive/meeting-records";
import MeetingRecordAdapter from "../staff-meeting-record-adapter";

export default function MeetingRecordDetailPageAdapter(
  props: ComponentProps<typeof MeetingRecordDetailPage>,
) {
  return (
    <MeetingRecordAdapter>
      <MeetingRecordDetailPage {...props} />
    </MeetingRecordAdapter>
  );
}
