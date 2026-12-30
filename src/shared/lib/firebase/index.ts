export { getApps as getFirebaseApps, initializeApp as initializeFirebaseApp } from "firebase/app";
export {
  getMessaging as getFirebaseMessaging,
  getToken as getFirebaseToken,
  isSupported as isFirebaseMessagingSupported,
  onMessage as onFirebaseMessage,
} from "firebase/messaging";
export type { MessagePayload as FirebaseMessagePayload } from "firebase/messaging";
