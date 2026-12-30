"use client";
import { useAuthSession } from "@/hooks/useAuthSession";
import {
  EventFormPageClient as View,
  type EventFormPageClientProps,
} from "@fsd/_pages/public/school-events";
export default function EventFormPageClient(props: Omit<EventFormPageClientProps, "session">) {
  const session = useAuthSession();
  return <View {...props} session={session} />;
}
