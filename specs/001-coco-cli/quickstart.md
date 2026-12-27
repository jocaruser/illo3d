# Coco CLI quickstart

Use a disposable Google Drive test shop and a dedicated bot principal. Do not use production shop data for automated tests.

The initial CLI surface is intentionally limited to the supported domain operations below. It does not yet provide full entity CRUD.

## Install on the bot host

Install Node.js 22 or newer and pnpm 9, then clone this repository and install production dependencies:

```sh
git clone https://github.com/jocaruser/illo3d.git
cd illo3d
pnpm install --prod
pnpm link --global
```

Create a dedicated Google service account, enable Drive and Sheets API access, share the shop folder and its spreadsheet with the service-account email as an editor, and store its JSON key in a root-readable file. Do not copy the key into the browser app or commit it.

```sh
export GOOGLE_APPLICATION_CREDENTIALS=/etc/illo3d/coco-service-account.json
export ILLO3D_SHOP_FOLDER_ID='<shared shop folder id>'
illo3d clients create --name 'Example client' --email 'client@example.com'
illo3d jobs status JOB_ID paid --create-income
illo3d pieces status PIECE_ID done --decrement-inventory
illo3d pieces status PIECE_ID pending --restore-inventory
```

The CLI reloads and validates the shop on each invocation, derives the audit actor from the service-account email and writes changed tabs plus audit rows in one Sheets batch. `--create-income`, `--decrement-inventory` and `--restore-inventory` are explicit side effects. An ambiguous remote save returns an unknown outcome and is not retried automatically.

This release does not provide commands for all entities, list/read commands, client/job update, archive/delete, or material-line CRUD. It also has no live disposable-Shop acceptance results yet. Coordinate app and CLI writes; concurrent sessions can overwrite one another.

Exact commands and expected output are pending the final CLI contract and must be completed before implementation is accepted.
