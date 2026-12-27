# Implementation Plan: Coco command-line access

**Branch**: To be created | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

## Summary

Add a Linux CLI to this repository, share the TypeScript domain services and audit repositories, and support the existing Google Drive shop. Extract or extend shared business operations where current UI-only code prevents reuse. Warn in the app save flow that another session's changes can be overwritten.

## Technical Context

**Language**: TypeScript, targeting a supported Node.js runtime.  
**Dependencies**: Existing domain/repository code; a maintained Google credential library and a CLI argument parser, subject to repository dependency and audit checks.  
**Storage**: Google Drive metadata and Google Sheets workbook.  
**Testing**: Vitest unit and integration tests, mocked Google boundaries and critical browser coverage; Make targets and existing GitHub Actions.  
**Target**: Linux CLI; existing static browser app.  
**Constraints**: No hosted backend required for CLI. No claim of multi-writer protection. No production data in automated tests. Never store or print credentials in output.  
**Scale**: One coordinated shop, all existing business-entity operations and explicit lifecycle side effects.

## Constitution Check

- Use TDD in vertical slices; test boundaries and error paths.
- Keep business rules in shared services and transport/authentication outside domain rules.
- Update canonical behaviour specifications, draft ADR for material changes, changelog and app version.
- Verify full quality gate and the CLI suite in CI. The current machine needs a restart before its new WSL feature can run Docker.
- Do not claim atomic saves or safe concurrent editing unless actually implemented and verified.

## Project Structure

- `src/Service/`, `src/Repository/` and `src/Entity/`: shared rules, audit and data model.
- `src/Cli/`: proposed command handling, dependency wiring and terminal-specific presentation.
- `src/Repository/GSheet/`: reusable Google access boundaries after removing browser-only assumptions where necessary.
- `tests/Unit/`, `tests/Integration/` and `tests/e2e/`: meaningful domain, CLI/transport and UI regression coverage.
- `specs/001-coco-cli/`: requirements, research, operation model, command contracts, quickstart and tasks.

## Design Gates

1. Inventory all current app operations and UI-only writes, validation and cascading effects. List operations without a suitable shared service and implement missing operations through shared services.
2. Verify an unattended service-account or workload identity credential flow against Drive and Sheets, with explicit least-privilege setup and audit actor derivation. The actual target server credential mechanism is unknown; provide a documented service-account path and avoid assuming cloud identity federation exists.
3. Validate metadata, version and workbook structure before mutations. Load a fresh snapshot for each invocation. Plan explicit partial-save diagnostics and recovery, given current clear-then-write behaviour.
4. Provide stable JSON output, exit codes, explicit side-effect options and errors for unsupported operations. Exercise commands through mock-backed integration tests before real deployment.
5. Add an app save warning, with localisation and tests, without claiming conflicts are detected.
6. Investigate the zero-price report by reproducing the user-visible workflow before changing behaviour. The current service and entity tests already accept zero prices.

## Open Design Issues

- Full CLI command contract and per-entity coverage require detailed mapping before tasks can be finalised.
- Multi-sheet writes are not atomic; current Google Sheets adapter clears before replacement. A recovery and backup strategy must be designed and tested; do not imply that a stale-snapshot check makes concurrent writes safe.
- Credential permissions and Drive file visibility need an integration test with a dedicated test shop; no production changes during testing.
- Persistent browser login is an investigation, not an automatic transfer of a server credential into the static app.
