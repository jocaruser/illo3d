# Tasks: Coco command-line access (draft)

Tasks below record current delivery status. Checked items have implementation and test evidence; unchecked items remain in scope. Each behaviour slice uses red → green → refactor.

## Foundation

- [x] T001 Finish the code-backed per-entity CRUD, validation and trigger inventory in `data-model.md`.
- [x] T002 Finalise the CLI contract and quickstart with the implemented operations, side effects, restrictions and persistence semantics.
- [x] T003 Implement service-account credentials, Drive/Sheets access, schema validation and conservative save outcome reporting with unit tests.
- [x] T004 Complete examples for implemented commands and update Spec Kit analysis with unresolved scope blockers.
- [x] T005 Establish working Docker/Make setup and confirm the local baseline `make quality-gate` passes.

## US1: Unattended authenticated shop access

- [ ] T006 Add full entry-point integration coverage for authenticated Drive reads/writes; help/version and pre-auth parse failures are tested, and the executable is installed through the package bin.
- [x] T007 Implement secure service-account token retrieval and derive the audit actor from the account email.
- [x] T008 Test and implement shop metadata, version and workbook structure validation without touching production data.
- [x] T009 Test and implement isolated snapshot save with explicit `not_saved`/`outcome_unknown` reporting; real API recovery validation remains open.
- [x] T010 Implement client and job list/get/create/update operations through shared services.

## US2: Entity behaviour and lifecycle

- [x] T011 Test and implement job-status transitions with optional income creation through the shared service.
- [x] T012 Complete material-line create/read/update/archive/delete/restore; preserve duplicate-line validation.
- [x] T013 Extract material-line updates into `PieceService` so app and CLI share validation.
- [x] T014 Test and implement client/job/piece/inventory/lot lifecycle cascades and individual restoration.
- [x] T015 Implement purchase recording and inventory/lot/transaction operations while preserving linked finance and stock behaviour.
- [x] T016 Implement tag, link and note operations, preserving mentions and duplicate-link behaviour.
- [x] T017 Validate CLI references and supported ISO dates; real historical dates remain allowed.
- [ ] T018 Add mocked Google integration tests for credential expiry, permissions, timeouts, retries and save failures.

## US3: Shared improvements and delivery

- [x] T019 Verify the shared piece service accepts zero and add a UI regression test for entering zero; the former job-level price field is not used.
- [x] T020 Add a tested, localised warning to the app save flow about other sessions' changes being overwritten.
- [x] T021 Assess browser credentials against static-app security constraints; retain user OAuth in the browser and keep service-account credentials on the bot host.
- [x] T022 Update canonical behaviour specs, version, changelog and CLI installation guide.
- [x] T023 Confirm the complete local quality gate: build, lint, React Doctor 100/100, 221 unit files / 1,862 tests, and 147 E2E tests. Branch CI is tracked on the draft PR.
- [ ] T024 Refresh the HTML summary after final checks and update the existing draft PR; branch checks remain visible on the PR.
