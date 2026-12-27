# Cross-artifact analysis

## Implementation status

The requested local CLI surface is implemented for Google Drive shops. It exposes list/get for supported persisted records; clients, jobs, pieces, piece material lines, inventory, lots, transactions, notes and tags have semantic CRUD/lifecycle operations as described in `data-model.md`. Purchases are recorded through the purchase operation so the linked expense, inventory changes and lots remain together. Tag links are created/removed through tag operations or their own create/delete commands. Audit is read-only.

CLI writes call shared services and use the authenticated service-account email as the audit actor. Validation preserves app rules for job payment, material consumption, purchases, note mentions, tag de-duplication, lifecycle cascades and zero piece prices. Partial updates preserve omitted values; explicit clear options distinguish an empty string from omission. Real historical ISO dates are accepted; impossible calendar dates are rejected.

## Remaining integration risk

1. No disposable Google shop acceptance run is recorded. Service-account permissions, live batch semantics, spreadsheet quotas and recovery inspection after an ambiguous response still need verification before production installation.
2. There is no stale-snapshot protection. The app warning and CLI docs require coordinated writes; they cannot prevent a concurrent last-save-wins overwrite.
3. Full CLI process integration with a live Google auth client is not exercised locally. The command parser, domain dispatcher, service-account actor, transports, snapshot reads and persistence outcomes have isolated tests.

These are environment/acceptance gaps, not missing entity command implementations. Do not claim production acceptance until a disposable-shop test covers the remote API behaviours.

## App parity and source review

- The save review warns about overwriting another session.
- Piece zero prices are valid in the shared service and the UI has a regression test for entering zero. Job totals remain derived from piece prices.
- Browser authentication remains the static app's user OAuth flow. Service-account keys stay on the bot host.
- The CLI reads all schema sheets per invocation and writes the full snapshot of changed sheets with audit rows in one Sheets batch. It does not write only changed rows.

The updated `quickstart.md`, `contracts/cli.md`, `data-model.md` and canonical feature spec agree on the supported command surface and last-save-wins behaviour.
