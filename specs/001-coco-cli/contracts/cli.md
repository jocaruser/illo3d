# CLI contract (draft)

All commands operate on an explicitly configured shop and return JSON for automation. A successful command exits zero. Invalid input, authorisation failures and remote failures exit nonzero and return a structured error without credentials or raw sensitive request bodies.

## Connection

- Configure a shop folder and an authorised bot identity through documented local configuration or environment variables.
- `auth status` checks identity and access without revealing credentials.
- `shop inspect` validates metadata, workbook version and structure without writing.
- Each mutation reads a fresh snapshot and persists its result; document that coordinated editing remains necessary.

## Entity operations

The final command list must cover clients, jobs, pieces, material lines, inventory, lots, transactions, tags, tag links and notes. Command input must distinguish missing values from explicit zero and must reject unsupported fields or operations. Read, create, update and lifecycle commands must use shared business services. Side-effect choices must be explicit, including payment transaction creation and inventory consumption/restoration.

## Audit and failures

- Actor identity is established from the authenticated identity rather than a user-supplied label.
- Cascades retain their parent audit context.
- A mutation that does not reach remote persistence is not reported as saved.
- A partial save is identified as such when known. Do not retry non-idempotent operations blindly; provide recovery guidance.
- Destructive operations must have explicit arguments; noninteractive invocation must not wait for a hidden prompt.

## Verification during implementation

- Verify the concrete subcommands, accepted status transitions and entity-specific CRUD operations against the operation inventory and tests.
- Test installation and versioning on a Linux host.
- Concurrent-writer protection is not provided by the warning; do not present optimistic checks as atomic.

## Proposed command grammar

`illo3d --shop-folder FOLDER_ID COMMAND [OPTIONS]` uses a dedicated service-account credential supplied by `GOOGLE_APPLICATION_CREDENTIALS`; the account must have access to the shop folder and its metadata and spreadsheet. No credential is accepted as a command argument or echoed. `--help` and `--version` work without connecting.

Every entity supports `list` and `get ID`, including immutable audit entries. The write surface is intentionally semantic:

| Resource | Create and update | Removal and related operations |
| --- | --- | --- |
| clients | `create` and `update` accept name, email, phone, notes, preferred contact, lead source and address | `archive`, `delete`, `restore`; archive/delete cascade through existing lifecycle service |
| jobs | `create` and `update` accept client, description and due date; `status` accepts a valid status and an explicit income-transaction choice when entering paid | `archive`, `delete`, `restore` with existing cascades |
| pieces | `create` and `update` accept job, name, optional nonnegative price and positive integer units; `status` requires explicit stock-consumption or restoration choice when relevant | `archive`, `delete`, `restore` preserve child-line lifecycle and any defined stock rules |
| material lines | create and update piece/inventory/positive quantity via shared validation | soft delete; duplicate active material for a piece is rejected |
| inventory | create and update name, type, quantity, thresholds and colour with service validation | archive, delete, restore with existing lot cascades |
| purchases | `create` records an expense, optionally adding inventory lines and linked lots | Later edits to expenses and lots must retain existing documented behaviour; never silently add new financial cascades |
| lots | `update` accepts positive quantity and nonnegative amount | lifecycle changes require explicit shared-service policy and tests |
| transactions | create supported income/expense forms and update supported fields while enforcing amount sign and preserving references | lifecycle changes require explicit shared-service policy and tests |
| tags and links | tag/link commands use case-insensitive existing-tag reuse and explicit entity selection | unlink uses existing hard-delete link behaviour; tag lifecycle operations require shared rules |
| notes | create/update uses entity type, entity ID, body and severity, recalculating mentions | soft delete and restore through audited services |
| audit | read-only | mutation is prohibited |

Unknown fields, invalid numeric values and nonexistent entity references fail before remote persistence. Optional fields omitted on an update preserve their current values; explicit null clears a clearable field. Dates must be real ISO calendar dates, and past transaction dates remain allowed. Operations unsupported by existing services require a shared service and tests before exposing them.

## Save outcome contract

The intended CLI writer submits all changed sheets, including audit entries, in one Google Sheets `spreadsheets.batchUpdate` request when within service limits. Do not retry after an ambiguous transport failure: return a nonzero `outcome_unknown` error instructing the operator to inspect the shop and audit history before retrying. Validation or authorisation failures that are known to precede a write return `not_saved`. A successful API response returns `saved`; none of these states claim protection against another writer. Explicitly test resizing, clearing old rows, string values, server rejection, network timeout and size limits. Verify batch semantics before relying on them.

## Additional lifecycle and relationship decisions

- IDs, creation timestamps, audit records, computed mentions, status flags and foreign-key relationships are managed by operations; generic row writes are not exposed.
- An update may alter a client contact field, job client/description/due date, piece name/price/units, material inventory/quantity, inventory name/type/quantity/thresholds/colour, lot quantity/amount, transaction date/category/concept/notes/amount, tag name, or note body/severity. Update preserves omitted fields, and zero is a value rather than an omitted field.
- A transaction linked to a job or lot retains its links during edits. Changes to lot quantity/amount and expense amount match existing service behaviour: they do not silently change other totals or stock. The operator can perform those separate adjustments explicitly.
- Archive and soft delete clients, jobs and inventory use existing cascades. Piece archive/delete cascade to its material lines without silently changing stock, consistent with job cascading. Restore clears only the selected record's lifecycle flags. Deleting a note or material line is soft; unlinking a tag uses the current hard-delete link operation.
- For a transaction with active linked lots, or a tag with active links, lifecycle deletion is rejected until dependent records have been dealt with explicitly. Lot lifecycle changes leave stock unchanged and are documented. Audit history has no update or delete operation.
- New standalone income uses a nonnegative amount and expense uses a strictly negative amount; purchases continue to use positive cost inputs and generate the negative expense. Unknown categories, impossible dates, absent references and invalid types fail before writing.
- Create and update must not expose internal IDs and timestamps for assignment; list/get allow inspection of existing records. No automatically inferred purchase or stock side effects occur except in the documented purchase and status operations.

