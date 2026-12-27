# Tasks: Coco command-line access (draft)

Tasks below record current delivery status. Checked items have implementation and test evidence; unchecked items remain in scope. Each behaviour slice uses red → green → refactor.

## Foundation

- [ ] T001 Finish the code-backed per-entity CRUD, validation and trigger inventory in `data-model.md`.
- [ ] T002 Finalise the full CRUD contract. Current quickstart documents only implemented commands; contract table remains aspirational.
- [x] T003 Implement service-account credentials, Drive/Sheets access, schema validation and conservative save outcome reporting with unit tests.
- [x] T004 Complete examples for implemented commands and update Spec Kit analysis with unresolved scope blockers.
- [ ] T005 Establish working Docker/Make setup and baseline `make quality-gate`; document environmental failures honestly.

## US1: Unattended authenticated shop access

- [ ] T006 Complete end-to-end entry-point and structured error test coverage; initial executable is installed through the package bin.
- [x] T007 Implement secure service-account token retrieval and derive the audit actor from the account email.
- [x] T008 Test and implement shop metadata, version and workbook structure validation without touching production data.
- [x] T009 Test and implement isolated snapshot save with explicit `not_saved`/`outcome_unknown` reporting; real API recovery validation remains open.
- [ ] T010 Implement full client and job read/create/update operations through shared services (client create and job status only today).

## US2: Entity behaviour and lifecycle

- [x] T011 Test and implement job-status transitions with optional income creation through the shared service.
- [ ] T012 Complete material-line CRUD; piece status operations and stock options are implemented.
- [ ] T013 Extract UI-only material-line edits into shared services and update app callers with parity tests.
- [ ] T014 Test and implement lifecycle operations including client/job/piece and inventory/lot cascades and non-cascading restoration.
- [ ] T015 Test and implement purchase, inventory, lot and transaction operations without bypassing cross-entity rules.
- [ ] T016 Test and implement tag, link and note operations, preserving mentions and duplicate-link behaviour.
- [ ] T017 Add boundary validation for referenced entities and supported dates after determining existing contracts and expected behaviour.
- [ ] T018 Add mocked Google integration tests for credential expiry, permissions, timeouts, retries and save failures.

## US3: Shared improvements and delivery

- [ ] T019 Reproduce the zero-price report and, if confirmed, add a failing regression test and fix shared behaviour.
- [x] T020 Add a tested, localised warning to the app save flow about other sessions' changes being overwritten.
- [ ] T021 Assess persistent browser credentials against the static app's security and hosting constraints; implement only a supported approach.
- [ ] T022 Update canonical behaviour specs, draft ADR, version, changelog, CLI installation guide and rule inventory.
- [ ] T023 Add CLI checks to CI and run the complete local quality gate and branch checks.
- [ ] T024 Refresh the HTML summary after final checks, then create the requested draft PR and link its branch checks.
