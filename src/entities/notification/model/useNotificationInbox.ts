"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getNotificationRecords,
  markAllNotificationsAsRead,
  subscribeNotificationStore,
  type NotificationRecord,
} from "./notificationStorage";
import { getUnreadNotificationCount } from "./notification.selectors";

type NotificationInboxState = {
  notifications: NotificationRecord[];
  unreadCount: number;
};

function readInbox(): NotificationInboxState {
  return {
    notifications: getNotificationRecords(),
    unreadCount: getUnreadNotificationCount(),
  };
}

export function useNotificationInbox() {
  const [state, setState] = useState<NotificationInboxState>(() => readInbox());

  useEffect(() => {
    return subscribeNotificationStore(() => {
      setState(readInbox());
    });
  }, []);

  const markAllAsRead = useCallback(() => {
    markAllNotificationsAsRead();
    setState(readInbox());
  }, []);

  return {
    ...state,
    markAllAsRead,
  };
}
