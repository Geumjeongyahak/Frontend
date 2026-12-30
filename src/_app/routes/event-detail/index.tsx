"use client";
import { useAuthSession } from "../../session";
import {
  EventDetailPageClient as View,
  type EventDetailPageClientProps,
} from "@fsd/_pages/public/school-events";
export default function EventDetailPageClient(props: Omit<EventDetailPageClientProps, "session">) {
  const session = useAuthSession();
  return <View {...props} session={session} />;
}
