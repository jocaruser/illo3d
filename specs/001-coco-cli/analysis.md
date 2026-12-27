# Cross-artifact analysis

## Critical findings

The requested feature is not complete and must remain a draft:

1. FR-003 asks for CRUD across the existing business entities. The implementation currently supports only client creation, job status changes and piece status changes. The remaining contract table is aspirational and must not be read as shipped functionality.
2. No live disposable-shop acceptance test verifies Google service-account permissions, batch semantics or persisted audit actors. Do not deploy this CLI against the production shop until that verification and the missing operations are complete.
3. The first CLI release has no protection against stale concurrent snapshots. The app warning and documentation require coordination but cannot prevent overwrites.

These are delivery blockers for the user's full scope, not reasons to conceal or skip automated checks. The current branch is a reviewable foundation only.

## Coverage and remaining risks

- FR-001 and FR-004 have a mocked service-account actor path, but no live acceptance evidence.
- FR-003 is not met; operation-specific validation and behaviour tests remain implementation work, including UI-only material-line writes and missing service methods.
- FR-007 is covered: the warning describes last-save-wins and does not claim conflict prevention.
- FR-008: zero piece prices are already accepted in the service; the reported user-visible failure remains unconfirmed.
- FR-010: persistent browser credentials were evaluated against the current static-app design. No server key should be exposed to the browser; app browser login remains user OAuth.
- FR-006 has an explicit CI CLI test step; branch checks still need results.
- The save batch clears stale cell values, but API semantics, large-sheet limits and unknown outcomes still need a disposable-shop test.

The repository's test and Spec Kit gates still apply: each behaviour needs a failing test before implementation, and all checks must be reported accurately. The HTML report currently records test results only through its timestamp; refresh it before PR creation.
