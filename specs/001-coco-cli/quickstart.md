# Coco CLI quickstart

## Install on the bot host

Use Linux with Node.js 22 or newer and pnpm 9. Install production dependencies from this repository:

```sh
git clone https://github.com/jocaruser/illo3d.git
cd illo3d
pnpm install --prod
pnpm link --global
```

Create a dedicated Google service account, enable the Drive and Sheets APIs, and share the shop folder and spreadsheet with its email as an editor. Store the service-account JSON in a root-readable file outside the repository. The CLI obtains a fresh access token from the local service-account key on each process invocation; the audit actor is the account email.

```sh
export GOOGLE_APPLICATION_CREDENTIALS=/etc/illo3d/coco-service-account.json
export ILLO3D_SHOP_FOLDER_ID='<shop folder id>'
illo3d --help
illo3d --version
illo3d auth status
illo3d shop inspect
```

## Commands

All output is JSON. Lists include active entities by default; append `--all` to include archived and deleted rows. `get ID` can read any row. String update fields omitted from the command stay unchanged; use `--clear-field` to clear one explicitly. Numeric values are validated, and `0` is distinct from an omitted value.

```sh
# Clients
illo3d clients list [--all]
illo3d clients get CLIENT_ID
illo3d clients create --name 'Example client' [--email 'client@example.com'] [--phone '555-0100']
illo3d clients update CLIENT_ID [--name NAME] [--email EMAIL] [--clear-phone]
illo3d clients archive CLIENT_ID
illo3d clients delete CLIENT_ID
illo3d clients restore CLIENT_ID

# Jobs and pieces
illo3d jobs create --client-id CLIENT_ID --description DESCRIPTION [--due-date YYYY-MM-DD]
illo3d jobs update JOB_ID [--client-id CLIENT_ID] [--description TEXT] [--due-date YYYY-MM-DD|--clear-due-date]
illo3d jobs status JOB_ID paid [--create-income]
illo3d jobs archive JOB_ID
illo3d jobs delete JOB_ID
illo3d jobs restore JOB_ID
illo3d pieces create --job-id JOB_ID --name NAME [--price AMOUNT] [--units INTEGER]
illo3d pieces update PIECE_ID [--job-id JOB_ID] [--name NAME] [--price AMOUNT|--clear-price] [--units INTEGER|--clear-units]
illo3d pieces status PIECE_ID done --decrement-inventory
illo3d pieces archive PIECE_ID
illo3d pieces delete PIECE_ID
illo3d pieces restore PIECE_ID

# Material lines and inventory
illo3d piece-items list [--all]
illo3d piece-items create --piece-id PIECE_ID --inventory-id INVENTORY_ID --quantity NUMBER
illo3d piece-items update LINE_ID [--inventory-id INVENTORY_ID] [--quantity NUMBER]
illo3d piece-items archive|delete|restore LINE_ID
illo3d inventory list [--all]
illo3d inventory create --name NAME --type filament [--qty-current NUMBER] [--colour '#RRGGBB']
illo3d inventory update INVENTORY_ID [--name NAME] [--type filament] [--qty-current NUMBER] [--warn-yellow INTEGER] [--warn-orange INTEGER] [--warn-red INTEGER] [--colour '#RRGGBB']
illo3d inventory archive INVENTORY_ID
illo3d inventory delete INVENTORY_ID
illo3d inventory restore INVENTORY_ID

# Purchases, lots, and transactions
illo3d purchases create --category CATEGORY --amount POSITIVE_AMOUNT [--date YYYY-MM-DD] [--notes TEXT]
illo3d purchases create --category filament|consumable|equipment --add-to-inventory --line-existing 'INVENTORY_ID,QUANTITY,AMOUNT' [--line-new 'NAME,TYPE,QUANTITY,AMOUNT']
illo3d lots list [--all]
illo3d lots update LOT_ID [--quantity NUMBER] [--amount NUMBER]
illo3d lots archive LOT_ID
illo3d lots delete LOT_ID
illo3d lots restore LOT_ID
illo3d transactions list [--all]
illo3d transactions get TRANSACTION_ID
illo3d transactions create --type income --amount 12 --category other --concept TEXT [--date YYYY-MM-DD] [--client-id CLIENT_ID] [--notes TEXT]
illo3d transactions update TRANSACTION_ID [--date YYYY-MM-DD] [--amount SIGNED_AMOUNT] [--category CATEGORY] [--concept TEXT] [--client-id CLIENT_ID] [--notes TEXT]
illo3d transactions archive TRANSACTION_ID
illo3d transactions delete TRANSACTION_ID
illo3d transactions restore TRANSACTION_ID

# Notes, tags, and audit history
illo3d tags list [--all]
illo3d tags get TAG_ID
illo3d notes create --entity-type client --entity-id CLIENT_ID --body TEXT --severity info
illo3d notes update NOTE_ID [--body TEXT] [--severity SEVERITY]
illo3d notes list [--all]
illo3d notes get NOTE_ID
illo3d notes archive NOTE_ID
illo3d notes delete NOTE_ID
illo3d notes restore NOTE_ID
illo3d tags create --name NAME
illo3d tags update TAG_ID --name NAME
illo3d tags add --entity-type client|job --entity-id ENTITY_ID --name NAME
illo3d tags remove --entity-type client|job --entity-id ENTITY_ID --tag-id TAG_ID
illo3d tags archive TAG_ID
illo3d tags delete TAG_ID
illo3d tags restore TAG_ID
illo3d tag-links list [--all]
illo3d tag-links create --tag-id TAG_ID --entity-type client|job --entity-id ENTITY_ID
illo3d tag-links delete TAG_LINK_ID
illo3d audit list [--all]
illo3d audit get AUDIT_ID
```

Job status changes into `paid` create a linked income transaction only with `--create-income`. Piece status changes deduct or restore stock only when the matching option is supplied. Purchase inventory lines create or update inventory, add a lot, and create the linked expense in the same in-memory operation.

Dates must be real `YYYY-MM-DD` dates. Historical transaction and due dates are allowed. A lot edit changes the lot only; it does not adjust stock or the linked expense. A transaction linked to a job or active lots cannot be archived or deleted. Tags with active links cannot be archived or deleted. Job/client/inventory and piece lifecycle operations use their existing cascades; restore affects only the selected row. Use `--clear-due-date` or `--clear-price` as individual update options; do not combine them with their value option.

## Persistence and coordination

Each invocation reads metadata and the `A:ZZ` values for every schema sheet, validates the shop, and makes changes in a private in-memory snapshot. When a mutation finishes, the CLI clears and writes the full snapshot of each changed sheet, together with audit entries, in one Sheets batch. It does not write only changed rows. A successful command has persisted before it exits; there is no deferred bundle or later commit action.

The app and CLI both use last-save-wins workbook snapshots. Coordinate edits and avoid running mutations concurrently. A definitive API rejection is reported as `not_saved`; an interrupted or ambiguous request returns `outcome_unknown` and is not retried automatically. Inspect the shop and audit history before retrying.
