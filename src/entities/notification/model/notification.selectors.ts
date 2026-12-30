import { getNotificationRecords } from "./notification.store";

export function getUnreadNotificationCount() {
  return getNotificationRecords().filter((record) => !record.read).length;
}
