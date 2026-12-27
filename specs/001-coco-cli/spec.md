# Feature Specification: Coco command-line access

**Status**: Draft  
**Created**: 2026-12-27

## User Scenarios & Testing

### User Story 1 - Authenticated shop operations (P1)

Coco installs a CLI on Linux, accesses the production Google Drive shop unattended as a distinct bot, and reads or changes business records. The audit history attributes each mutation to that bot.

**Independent test**: Connect a test shop with a dedicated identity; create and read a client and verify its audit actor. Invalid or revoked credentials fail clearly without disclosing secrets.

### User Story 2 - Preserve business behaviour (P1)

Coco manages business records through the same validations, lifecycle rules and side effects as the application. Users can choose whether paying a job creates an income transaction and whether completing a piece consumes inventory.

**Independent test**: Exercise both choices for job payment and piece completion, plus client lifecycle cascades, then inspect resulting records and audit entries.

### User Story 3 - Shared improvements (P2)

The owner receives a code-backed inventory of rules and recommendations, can use valid zero prices, and sees a warning about overwriting edits from another session before saving in the app.

**Independent test**: Review the inventory, set an eligible price to zero and open the save review.

### Edge Cases

- Credentials expire, are revoked, or lack access; errors must not expose secrets.
- A remote save can fail partway through and must not be reported as a complete success.
- An open app and the CLI can have stale snapshots. The owner coordinates edits; the warning does not prevent overwrites.
- Historical dates and zero prices must be interpreted according to their actual business context.

## Requirements

### Functional Requirements

- **FR-001**: The CLI MUST run unattended on Linux against an authorised Google Drive shop using a distinct bot identity.
- **FR-002**: The CLI MUST provide documented machine-readable results and nonzero exit status on failure.
- **FR-003**: The CLI MUST provide business entity operations with applicable validation, lifecycle cascades, relationships and optional side effects.
- **FR-004**: Mutations MUST be attributed to the bot in the existing audit history, including cascaded changes.
- **FR-005**: Installation, credentials, permissions, credential renewal, shop selection, commands and failure recovery MUST be documented.
- **FR-006**: Automated CLI tests MUST run in continuous integration.
- **FR-007**: The app MUST warn users that saving may overwrite changes made in another session.
- **FR-008**: Existing rules and side effects MUST be inventoried with evidence and recommendations; the reported zero-price issue MUST be investigated and any confirmed defect covered by regression tests.
- **FR-009**: App and CLI SHOULD share domain rules, exposing appropriate improvements in the app.
- **FR-010**: Persistent Drive credentials for the normal app MUST be evaluated; an appropriate safe approach may be implemented if supported by the authentication architecture.

### Key Entities

- **Shop**: Shared workbook and associated metadata.
- **Bot identity**: Distinct authorised actor recorded in audits.
- **Business entities**: Clients, jobs, pieces, material lines, inventory, lots, transactions, tags, links and notes.
- **Audit entry**: Record of a mutation, its actor and any cascade parent.

## Success Criteria

- **SC-001**: An operator can install and configure the CLI on a Linux test host and run a read and mutation without interactive sign-in on subsequent runs.
- **SC-002**: Automated scenarios verify payment and inventory options, lifecycle cascades and bot attribution.
- **SC-003**: Supported mutations have documented validation and effects; unsupported operations fail explicitly.
- **SC-004**: The application displays the overwrite warning and automated tests verify it.
- **SC-005**: CI reports CLI checks alongside existing app checks.

## Assumptions

- The initial target is Linux and Google Drive; a local CSV CLI backend is not required.
- The owner coordinates app and bot edits; concurrent edits are not supported.
- A dedicated bot identity will be granted access to the shop.
- No hosted service is presumed.

## Clarifications

### Session 2026-12-27

- The first CLI release targets the same Google Drive shop used in production; local CSV is not required initially.
- The target server is expected to run Linux.
- The owner will coordinate app and bot edits. The app should warn about possible overwrites, without claiming to prevent conflicts.
- Past dates were an example, not a blanket rule. Review existing restrictions and relationships and recommend improvements.
- The requested deliverable is a draft pull request containing the work, an HTML summary and branch test results.
- Job totals remain derived from piece prices. The legacy job-level price is not the intended price control; valid piece prices include zero.
