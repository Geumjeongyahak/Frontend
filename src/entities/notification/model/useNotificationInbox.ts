"use client";

import { useCallback, useEffect } from "react";
import { useStore } from "zustand";
import {
  markAllNotificationsAsRead,
  notificationStore,
  restoreNotificationStore,
  subscribeNotificationStore,
} from "./notification.store";

export function useNotificationInbox() {
  const notifications = useStore(notificationStore, (state) => state.notifications);

  useEffect(() => {
    const unsubscribe = subscribeNotificationStore(restoreNotificationStore);
    restoreNotificationStore();
    return unsubscribe;
  }, []);

  const markAllAsRead = useCallback(() => {
    markAllNotificationsAsRead();
  }, []);

  return {
    notifications,
    unreadCount: notifications.filter((record) => !record.read).length,
    markAllAsRead,
  };
}
