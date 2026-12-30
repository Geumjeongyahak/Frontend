import { getNotificationRecords } from "./notificationStorage";

export function getUnreadNotificationCount() {
  return getNotificationRecords().filter((record) => !record.read).length;
}
