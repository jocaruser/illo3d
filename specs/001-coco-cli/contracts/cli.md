# CLI contract

All commands emit JSON. Successful commands exit zero. Invalid input and known remote failures exit nonzero without returning credentials or raw sensitive request bodies. `--help` and `--version` do not require credentials.

## Connection and reads

- `GOOGLE_APPLICATION_CREDENTIALS` identifies a local service-account key. `ILLO3D_SHOP_FOLDER_ID` selects the shop folder.
- `auth status` authenticates and returns the account email used for audit attribution. It does not need a shop folder.
- `shop inspect` validates shop metadata and all schema sheets and returns the folder/workbook identifiers and sheet names without writing.
- `RESOURCE list` returns active rows by default; `--all` includes archived and deleted rows. `RESOURCE get ID` returns one row, including inactive rows.
- Audit entries are read-only.

## Supported mutations

| Resource | Create/update | Lifecycle and related commands |
| --- | --- | --- |
| clients | create and partial update of name/contact fields | archive/delete cascade through existing client lifecycle; restore is individual |
| jobs | create/update client, description and due date; status changes | paid status may create linked income with `--create-income`; archive/delete cascade; restore is individual |
| pieces | create/update job, name, optional price and units | status transitions may explicitly consume/restore stock; archive/delete cascade to material lines; restore is individual |
| piece-items | create/update piece, inventory and positive quantity | archive/delete are soft; restore is individual |
| inventory | create/update name, type, quantity, thresholds and colour | archive/delete cascade to active lots; restore is individual |
| purchases | record overhead expense or inventory purchase lines | no generic purchase update; edit generated lots/transactions separately |
| lots | update quantity and amount | archive/delete/restore leave stock and expense unchanged; lot creation happens through a purchase |
| transactions | create supported income/expense; update date, type, amount, category, concept, client and notes | standalone transactions can archive/delete/restore; job-linked income and transactions with active lots cannot archive/delete |
| notes | create/update body and severity; mentions are recalculated | archive/delete/restore are individually scoped |
| tags | create/update name; add/remove a client/job link | active links block tag archive/delete; restore is individual |
| tag-links | create an active link to an existing tag/client/job | delete is a hard unlink; use `tags add/remove` for name-based operations |

Unsupported fields, actions, duplicate options, invalid numbers, missing records and invalid references fail before mutation. Omitted update values remain unchanged. `--clear-field` explicitly clears supported strings and optional price/units. Zero is a valid piece price, income amount, inventory quantity, and lot amount where domain rules permit it.

## Domain rules

- A paid or cancelled job needs complete pricing on counting pieces. Paying creates one linked income transaction only when requested.
- Done/failed pieces require material lines and valid units. Inventory deduction checks stock; only the explicit pending restoration option restores it.
- Purchases use positive cost inputs and generate negative expenses. Inventory purchases also update/create inventory and linked lots.
- Dates must be real ISO calendar dates. Historical dates are allowed; no blanket past-date ban exists.
- A transaction's existing job/lot links are preserved during edits. Lot and expense edits do not implicitly adjust each other's totals or stock.
- Client/job/inventory cascades, piece material-line cascades, note mentions, tag de-duplication and audit parent context use shared app services.

## Persistence and failures

Every command validates the shop and loads `A:ZZ` values for all schema sheets into a fresh in-memory snapshot. A mutation writes the complete resulting snapshot for each changed sheet and the audit changes in one Sheets `batchUpdate` request. It does not send only changed rows. A definitive API rejection is `not_saved`; an ambiguous request is `outcome_unknown`. The CLI does not retry ambiguous writes automatically.

Each mutation persists before successful exit; no save bundle or later commit action exists. App and CLI writes are last-save-wins. Coordinate edits; neither the app warning nor this CLI contract claims conflict prevention.
