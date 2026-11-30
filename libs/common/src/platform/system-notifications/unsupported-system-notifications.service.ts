import { throwError } from "rxjs";

import { CapabilityStatus } from "../capabilities/platform-capability";
import type { SupportStatus } from "../misc/support-status";

import {
  SystemNotificationClearInfo,
  SystemNotificationCreateInfo,
  SystemNotificationsService,
  SystemNotificationsStatusReason,
} from "./system-notifications.service";

export class UnsupportedSystemNotificationsService implements SystemNotificationsService {
  notificationClicked$ = throwError(() => new Error("Notification clicked is not supported."));

  status(): SupportStatus<SystemNotificationsService> {
    return CapabilityStatus.notSupported(SystemNotificationsStatusReason.NoSystemNotifications);
  }

  async create(createInfo: SystemNotificationCreateInfo): Promise<string> {
    throw new Error("Create OS Notification unsupported.");
  }

  clear(clearInfo: SystemNotificationClearInfo): Promise<undefined> {
    throw new Error("Clear OS Notification unsupported.");
  }

  isSupported(): boolean {
    return false;
  }
}
