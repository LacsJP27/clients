import { Observable } from "rxjs";

import type { SupportStatus } from "../misc/support-status";

/** Documented reasons a client reports for system notifications that are not ready to use. */
export const SystemNotificationsStatusReason = Object.freeze({
  /** The client cannot show operating-system notifications. */
  NoSystemNotifications: "no-system-notifications",
} as const);

export type SystemNotificationsStatusReason =
  (typeof SystemNotificationsStatusReason)[keyof typeof SystemNotificationsStatusReason];

// This is currently tailored for Chrome extension's api, if Safari works
// differently where clicking a notification button produces a different
// identifier we need to reconcile that here.
export const ButtonLocation = Object.freeze({
  FirstOptionalButton: 0, // this is the first optional button we can set
  SecondOptionalButton: 1, // this is the second optional button we can set
  NotificationButton: 2, // this is when you click the notification as a whole
});

export type ButtonLocationKeys = (typeof ButtonLocation)[keyof typeof ButtonLocation];

export type SystemNotificationsButton = {
  title: string;
};

export type SystemNotificationCreateInfo = {
  id?: string;
  title: string;
  body: string;
  buttons: SystemNotificationsButton[];
};

export type SystemNotificationClearInfo = {
  id: string;
};

export type SystemNotificationEvent = {
  id: string;
  buttonIdentifier: number;
};

/**
 * A service responsible for displaying operating system level server notifications.
 */
export abstract class SystemNotificationsService {
  /**
   * Describes whether system notifications are supported and, if so, provides this service.
   */
  abstract status(): SupportStatus<SystemNotificationsService>;

  /**
   * Used to know if a given platform supports system notifications. This check should
   * be used to guard any usage of the other members in this service.
   */
  abstract isSupported(): boolean;

  abstract notificationClicked$: Observable<SystemNotificationEvent>;

  /**
   * Creates a notification.
   * @param createInfo
   * @returns If a notification is successfully created it will respond back with an
   *          id that refers to a notification.
   */
  abstract create(createInfo: SystemNotificationCreateInfo): Promise<string>;

  /**
   * Clears a notification.
   * @param clearInfo Any info needed required to clear a notification.
   */
  abstract clear(clearInfo: SystemNotificationClearInfo): Promise<void>;
}
