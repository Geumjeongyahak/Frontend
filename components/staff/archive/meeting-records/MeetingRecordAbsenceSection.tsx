"use client";

import type { ComponentProps } from "react";
import { MeetingRecordAbsenceSection } from "@fsd/_pages/archive/meeting-records";
import MeetingRecordAdapter from "./MeetingRecordAdapter";

export default function MeetingRecordAbsenceSectionAdapter(
  props: ComponentProps<typeof MeetingRecordAbsenceSection>,
) {
  return (
    <MeetingRecordAdapter>
      <MeetingRecordAbsenceSection {...props} />
    </MeetingRecordAdapter>
  );
}
