# Platform contracts

What [ADR-0001](./adr/0001-shared-platform-contracts.md) looks like in the code: which contracts
exist, where each client's adapter lives, where it is registered, and how each piece is tested.

## The pieces

```text
feature code ──► contract (shared, platform-neutral)
                    ▲
                    │ implemented by
     shared adapter core (all platform-independent rules, once)
                    ▲
                    │ configured by
     client adapter (the client's existing service + its error translation)
                    ▲
                    │ constructed in
     client bootstrap (and checked by validatePlatformContracts)
```

A client adapter is a few lines: it names the client's existing storage service as the backend and
translates that platform's failures into the contract's error codes. Everything else the contract
promises (validation, isolation, ordering, notifications, the error model) is in the shared core,
so it cannot drift between clients.

## Contracts

| Contract                         | Kind       | Defined in                                                                 | Shared suite               |
| -------------------------------- | ---------- | -------------------------------------------------------------------------- | -------------------------- |
| `VaultStorage`                   | Required   | `libs/storage-core/src/vault-storage/`                                     | `runVaultStorageContract`  |
| `SecureStorage`                  | Capability | `libs/storage-core/src/secure-storage/`                                    | `runSecureStorageContract` |
| `SecureStorageCapability`        | Status     | `libs/common/src/platform/capabilities/secure-storage.capability.ts`       | `capabilities.spec.ts`     |
| `SystemNotificationsCapability`  | Status     | `libs/common/src/platform/capabilities/system-notifications.capability.ts` | `capabilities.spec.ts`     |
| `SystemAuthenticationCapability` | Status     | `libs/key-management/src/biometrics/system-authentication.capability.ts`   | its own spec               |

Every contract is an abstract class, which is also its runtime token.

A capability reports one of four states through `SupportStatus` (`supported`,
`needs-configuration`, `unavailable`, `not-supported`), and feature code receives the service only
from a `supported` status. See `PlatformCapability` in
`libs/common/src/platform/capabilities/platform-capability.ts`.

Autofill has no contract yet. Its existing abstraction is specific to the extension and still
exposes browser tab types in places; a neutral contract needs a design agreed with its owners
first. One step is done: `FillTarget` (`libs/common/src/autofill/types/fill-target.ts`) is a
platform-neutral type for the destination of page-detail collection and filling, and the
extension's `collectPageDetailsFromTab$` and `AutoFillOptions.tab` accept it. It is a data type, not
a contract, so it has no adapter, registration, or shared suite. See
`apps/browser/src/autofill/chrome-dependencies.md`.

## Adapters and registration

| Client                 | `VaultStorage`                                            | Secure storage                                         | Registered in                                         |
| ---------------------- | --------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------- |
| Web                    | `WebVaultStorage` over session storage                    | not supported                                          | `apps/web/src/app/core/core.module.ts`                |
| Extension (popup)      | `BrowserVaultStorage` over extension local storage        | not supported                                          | `apps/browser/src/popup/services/services.module.ts`  |
| Extension (background) | same                                                      | not supported                                          | `apps/browser/src/background/main.background.ts`      |
| Desktop (renderer)     | `DesktopVaultStorage` over the bridge to the main process | `DesktopSecureStorageCapability` (OS credential store) | `apps/desktop/src/app/services/services.module.ts`    |
| Desktop (main)         | `DesktopVaultStorage` over the store                      | not registered in this process                         | `apps/desktop/src/main.ts`                            |
| CLI                    | `CliVaultStorage` over the data file                      | `CliSecureStorageCapability` (session-protected)       | `apps/cli/src/service-container/service-container.ts` |

The system notifications and system authentication capabilities report on services every client
already registers, so one implementation serves all clients. The Angular clients get it from
`libs/angular/src/services/jslib-services.module.ts`; the extension background and the CLI
construct it in the files above.

Each bootstrap ends its registration with `validatePlatformContracts`, which stops startup with a
`MissingPlatformContractError` naming any contract left unregistered.

One feature consumes `VaultStorage` so far: `AppIdService`
(`libs/common/src/platform/services/app-id.service.ts`), which reads and creates the installation's
application id in every client. It uses the same key and stored format as before, so no data was
migrated. The web vault gives it a `WebVaultStorage` over local storage, where the id has always
lived, rather than the session-backed registration.

Other features still use the previous storage services, which the adapters wrap, so both paths
read and write the same data in the same format.

Two capabilities are consumed so far:

- `TokenService` (`libs/common/src/auth/services/token.service.ts`) reads secure storage support
  from `SecureStorageCapability`. It uses secure storage only on a `supported` status and falls back
  to disk on the other three. Where tokens are stored did not change.
- `SystemNotificationsService` has a `status()` method that returns a `SupportStatus`, and
  `SystemNotificationsCapability` delegates to it. The extension's auth request handling
  (`extension-auth-request-answering.service.ts`) checks that status before it creates a
  notification.

`supportSwitch` in `libs/common/src/platform/misc/support-status.ts` takes an optional
`unavailable` selector, so a caller can treat a temporary condition differently from a permanent
one. Without it, `unavailable` goes to `notSupported`, as `needs-configuration` always does. No
production caller passes the selector yet.

## Testing

- **Shared suites** (`libs/storage-test-utils`) run against the reference implementation, the
  shared adapter core over a deliberately badly behaved backend, and every client adapter over a
  double of that client's platform API. Each client's run lives beside its adapter as
  `*.contract.spec.ts`.
- **Failure scenarios** are driven through the platform double, so they prove each adapter
  translates its own platform's errors. A scenario a platform cannot produce is skipped and shows
  in the output as `[needs simulateFailure.<scenario>]`.
- **Existing-data compatibility** has a test per client: data in the client's current stored format
  is read through the adapter, and data written through the adapter is in that same format.
- **Platform neutrality** of the shared code is enforced by `npm run lint:platform-neutral`.

To add an adapter, write the class, then a spec that calls the suite with a factory:

```ts
runVaultStorageContract("MyVaultStorage", () => new MyVaultStorage(platformDouble()));
```

## Differences the contracts surfaced

Recorded here because the ADR asks for them, and because each is a behavior the previous services
left implicit.

- **Desktop durability.** A resolved write is visible to reads but reaches disk on a debounced
  flush, and a failed flush is not reported to the writer. `VaultStorage` promises visibility only.
- **Desktop main process isolation.** The store holds and returns the caller's own object. The
  adapter copies on the way in and out.
- **Extension notifications.** The platform's change event is asynchronous and also reports other
  contexts' writes. The adapter emits its own notifications, for its own writes only.
- **CLI secure storage accepts Base64 only**, and its underlying service answers "absent" when the
  session cannot unlock a stored value. The adapter rejects other values with `INVALID_VALUE` and
  reports the second case as `ACCESS_DENIED`.
- **CLI keys are paths** in the data file, so a key containing `.` or `[` addresses a nested value.
- **`Set` values.** The previous services store a `Set` as an array; the contract rejects it. See
  `libs/storage-core/src/vault-storage/OPEN_QUESTIONS.md`, 2.3.
- **Cross-context notifications** are not part of the contract (`OPEN_QUESTIONS.md`, 2.7).
