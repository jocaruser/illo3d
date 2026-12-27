# Entity behaviour and CLI operation map

This is the current code-backed rule inventory. CLI writes go through the shared services. The CLI rejects inactive or missing foreign-key references before mutation. Historical dates are valid when they are real ISO calendar dates.

| Entity | Current rules and side effects | CLI surface |
| --- | --- | --- |
| Clients | Name is required; optional contact fields can be cleared. Archive/delete cascade to notes, tag links and jobs. Restore is individual. | List/get/create/partial update/archive/delete/restore. Omitted update fields remain unchanged. |
| Jobs | Client and description are required. Due date is optional and must be a real ISO date when supplied. Paid/cancelled require complete pricing on counting pieces. Transitioning into paid can create linked income. | List/get/create/update/status/archive/delete/restore. Income creation requires `--create-income`. |
| Pieces | Name and job are required. Price is optional, finite and nonnegative; zero is valid. Units are optional positive integers. Entering done/failed requires active material lines and valid units. Optional inventory decrement checks stock; returning to pending can optionally restore it. | List/get/create/update/status/archive/delete/restore. Status inventory effects require explicit options. |
| Piece material lines | Piece, inventory and positive quantity are required. Duplicate active inventory lines on a piece are rejected. Line edits do not change stock. Delete is soft; archive/delete cascade with a piece or job. | List/get/create/update/archive/delete/restore. |
| Inventory | Name and supported type are required. Current quantity is finite and nonnegative, rounded to two decimals. Alert thresholds are nonnegative integers. Colour is blank or `#RRGGBB`. | List/get/create/update/archive/delete/restore. Inventory purchases also increase quantity and create lots. |
| Purchases | Creates a negative expense. Overhead amount is positive input. Inventory lines require positive quantity and amount; each line creates/updates inventory and creates a linked lot. | `purchases create`; updates to generated expense and lot are separate transactions/lot operations. |
| Lots | Quantity is positive; amount is nonnegative. Editing a lot does not update stock or its linked expense. Archive/delete/restore do not change stock. | List/get/update/archive/delete/restore. Creation occurs only through a purchase so transaction and inventory links are established together. |
| Transactions | Income amount is nonnegative; expense amount is strictly negative. Expense category must be supported. Date is a real ISO date; historical dates are allowed. Job and lot links are preserved by updates. Linked job income and expenses with active lots cannot be archived/deleted. | List/get/create/update/archive/delete/restore. Purchase inputs remain positive and the purchase service applies expense sign. |
| Tags | Names are title-cased and unique case-insensitively. A tag with active links cannot be archived/deleted. Restore is individual. | List/get/create/update/archive/delete/restore; `tags add/remove` manages entity links by name/tag ID. |
| Tag links | Links target active clients or jobs and active tags. Duplicate active links are idempotent. Removal is a hard delete, matching the existing repository. | List/get/create/delete. `tags add/remove` is the ergonomic alternative. |
| Notes | Client/job body is nonblank, severity is supported, and mentions are recomputed from body on create/update. Delete is soft; archive/delete/restore are individually scoped. | List/get/create/update/archive/delete/restore. |
| Audit entries | Appended by repositories/services with authenticated actor and snapshots. No mutation is exposed. | List/get only. |

## Save behaviour

Every command validates the shop and loads `A:ZZ` values for all schema sheets into one invocation-local snapshot. A mutation writes the complete resulting snapshot for each changed tab and audit changes in one Sheets batch. It does not write only changed rows. A definitive API rejection is `not_saved`; an ambiguous write is `outcome_unknown`, with no automatic retry. App and CLI writes are last-save-wins and must be coordinated.

## App parity and open integration risk

The app and CLI share CRUD and lifecycle services, including piece zero-price validation and partial-update semantics. A save warning reminds users to coordinate sessions but cannot detect stale snapshots. No production shop was used for acceptance testing; Google API permissions, quotas, large sheet behaviour and ambiguous write recovery still require a disposable shop test.
