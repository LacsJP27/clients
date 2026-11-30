import { Observable, defer, of } from "rxjs";

import { SupportStatus } from "../misc/support-status";
import { SystemNotificationsService } from "../system-notifications/system-notifications.service";

import { PlatformCapability } from "./platform-capability";

export { SystemNotificationsStatusReason } from "../system-notifications/system-notifications.service";

/** The system notifications capability and its runtime token. */
export abstract class SystemNotificationsCapability extends PlatformCapability<SystemNotificationsService> {}

/**
 * Reports the capability from the notifications service a client already registers, so feature
 * code reads a status instead of guarding every call with `isSupported()` or catching the
 * unsupported implementation's errors.
 */
export class DefaultSystemNotificationsCapability extends SystemNotificationsCapability {
  readonly status$: Observable<SupportStatus<SystemNotificationsService>>;

  constructor(service: SystemNotificationsService) {
    super();
    this.status$ = defer(() => of(service.status()));
  }
}
