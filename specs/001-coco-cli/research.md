# Research: Coco command-line access

## Authentication

- Candidate: a dedicated Google service account, granted access to the existing shop, with renewable short-lived access credentials. Its service-account email is a candidate audit actor; deployment must verify effective access to both the shop metadata and workbook.
- Google documents workload identity federation and attached credentials as alternatives to service-account keys, and warns that keys require careful management: https://docs.cloud.google.com/iam/docs/service-account-overview
- A long-lived browser token is a different security and architecture decision from unattended server credentials. Google's web authorisation guidance says its offline authorisation-code model uses a backend for token storage: https://developers.google.com/identity/oauth2/web/guides/choose-authorization-model. The current static app uses memory-only access tokens; a reusable login must not assume a server exists.
- Still to verify: which credential mechanism is available on Coco's server and exactly which Drive resources must be shared with the bot.

## Existing data behaviour

- `JobService.updateJobStatus` checks pricing before paid/cancelled and optionally creates a linked income transaction when entering paid.
- `PieceService.updatePieceStatus` validates material lines and units, and optionally adjusts inventory with an insufficient-stock check.
- `LifecycleService` cascades archive/delete across client, job, piece, material line, note, tag link and inventory-lot relationships. Restore does not cascade.
- `PurchaseService` can create an expense together with inventory updates and linked lots.
- `PieceService` accepts zero prices; `tests/Unit/Service/PieceService.test.ts` tests zero on update. The reported failure still needs reproduction.
- `JobService` validates client and description but does not validate due dates. More code review is needed before making claims about UI-level restrictions.
- `WorkbookService` writes sheets concurrently. `GSheetWorkbookRepository.replaceSheetMatrix` clears each sheet before writing it. A failure can therefore leave a partial update or an empty sheet; the CLI must not imply a failed save was atomic.
- The current saving ADR specifies last-save-wins. A warning informs the user but cannot enforce coordinated editing or prevent races.

## Planning status

This research is preliminary. The complete operation inventory, supported authentication configuration, safe failure/recovery approach and executable acceptance tests remain to be established before implementation.

## Candidate save improvement

Google documents that all subrequests in a single `spreadsheets.batchUpdate` are applied atomically: https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/batchUpdate. Investigate replacing the CLI's multi-request clear/write sequence with one validated batch for the entire mutation, including audit entries. This does not provide stale-write detection or prevent another editor from overwriting changes. Network failures after submission can still leave the client unsure of the outcome, so retry and recovery semantics need explicit tests. Verify payload and sheet-size constraints before committing to this design.

## Authentication decision

Use a dedicated Google service account supplied by `GOOGLE_APPLICATION_CREDENTIALS`; derive the audit actor from the account email in the credential and obtain fresh access tokens using a maintained Google authentication library. The operator creates the account, enables the Drive and Sheets APIs and shares the existing shop folder and its contained metadata and spreadsheet as required; the CLI does not create credentials or alter production sharing. Verify shop access and schema before a mutation. Test the integration against a local API double and a disposable shop; real production credentials are not required in CI. A key file is a sensitive long-lived credential even though the access token is short-lived, and the guide must cover restricted storage, rotation and revocation.

Google documents that an `UpdateCellsRequest` clears the fields selected by its field mask where supplied rows do not cover the requested range: https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/request. The proposed builder uses the `userEnteredValue` mask to preserve formatting, grows sheets as needed, and limits replacements to the existing A–ZZ boundary. Real API verification and handling oversized requests remain required before production use.
