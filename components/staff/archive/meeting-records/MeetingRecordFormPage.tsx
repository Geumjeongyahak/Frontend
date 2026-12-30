"use client";

import type { ComponentProps } from "react";
import { MeetingRecordFormPage } from "@fsd/_pages/archive/meeting-records";
import MeetingRecordAdapter from "./MeetingRecordAdapter";

export default function MeetingRecordFormPageAdapter(
  props: ComponentProps<typeof MeetingRecordFormPage>,
) {
  return (
    <MeetingRecordAdapter>
      <MeetingRecordFormPage {...props} />
    </MeetingRecordAdapter>
  );
}
