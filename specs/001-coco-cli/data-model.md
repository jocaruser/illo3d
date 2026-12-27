# Existing entity rules and proposed CLI coverage

This inventory reflects the inspected source at the start of planning. It is not yet a claim that the CLI implements these operations.

| Entity or operation | Existing behaviour and constraints | CLI/shared-service work |
| --- | --- | --- |
| Clients | Create/update requires a nonblank name. Archive/delete cascades to notes, tag links and jobs. Restore does not cascade. | Expose read/create/update/lifecycle through shared services; test omitted optional fields carefully because current update replaces them with empty strings. |
| Jobs | Create/update requires client ID and description. Paid/cancelled require all counting pieces priced. Entering paid may create a linked income transaction. | Expose operations and explicit transaction choice. Validate references and dates at shared boundaries where required; current service does not check client existence or due-date validity. |
| Pieces | Price may be zero, must be finite and nonnegative. Units, when set, must be positive integers. Entering done/failed requires material lines and valid units; optional stock deduction checks shortages. Returning to pending can optionally restore stock. | Expose explicit status options and preserve side effects. Add reference validation where appropriate. |
| Piece material lines | Creation requires an inventory ID and positive quantity and rejects duplicate active inventory lines. Delete is soft. Quantity and inventory edits currently live in the UI and save directly through repositories. | Extract reusable update operations and tests before exposing them through CLI. Existing create does not verify referenced piece or inventory existence. |
| Inventory | Current quantity is finite and nonnegative and rounded to two decimals. Thresholds are nonnegative integers. Colour is blank or a six-digit hex value. Archive/delete cascades to active lots; restore is individual. | Expose supported changes through services and assess missing create/update/lifecycle operations. |
| Purchases and lots | A purchase creates an expense; inventory purchases also update/create inventory and create linked lots. Quantity and purchase line amount must be positive. Lot edit accepts positive quantity and nonnegative amount. | Preserve combined operation. Investigate how lot edits should relate to stock and transaction totals; current `updateLot` changes only the lot. |
| Transactions | Job payment optionally creates income. Purchases create negative expenses. Expense amount edits require a negative finite value. | Inventory actual operations and avoid promising unsupported independent CRUD until shared rules are specified. Current amount edit does not alter linked lots. |
| Tags and links | Adding a tag reuses a case-insensitive match or creates a title-cased tag; duplicate active links are avoided. Removing a tag from an entity physically removes the link. | Expose link/unlink and reads; define additional lifecycle behaviour before enabling arbitrary changes. |
| Notes | Nonblank body and valid severity required; mentions are recalculated on create/update. Delete is soft. | Use shared note service and preserve mention extraction. |
| Audit | Repository mutations append actor and snapshots; cascading operations can include parent context. | Inject bot identity derived from authenticated credentials; validate attribution and avoid an arbitrary actor flag. |
| Saving | App hydrates an in-memory workbook; save writes all sheets. Concurrent sessions follow last-save-wins. Each Google sheet is cleared before replacement. | Warn and document coordination; design failure handling and recovery explicitly. |

## Recommendations to investigate

1. Validate referenced records at service boundaries rather than relying solely on browser controls, including client IDs, piece IDs and inventory IDs.
2. Extract material-line editing from UI into the shared piece service with parity tests for both interfaces.
3. Clarify whether editing a lot or expense should update related stock or totals before introducing any new cascade.
4. Check date syntax at boundaries while preserving legitimate historical dates; no blanket past-date ban has been established.
5. Improve save failure reporting and recovery; a warning alone does not detect or prevent concurrent overwrites.
