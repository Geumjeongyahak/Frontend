"use client";
import { useAuthSession } from "@fsd/_app/session";
import {
  EventListPageClient as View,
  type EventListPageClientProps,
} from "@fsd/_pages/public/school-events";
export default function EventListPageClient(props: Omit<EventListPageClientProps, "session">) {
  const session = useAuthSession();
  return <View {...props} session={session} />;
}
