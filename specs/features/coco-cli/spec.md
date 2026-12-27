### Requirement: Supported CLI mutations use shared domain rules

The command-line interface MUST execute supported mutations through shared domain services and MUST persist their audit records with the corresponding workbook changes.

#### Scenario: Completing a job with optional income

- **WHEN** an operator sets a job to paid
- **THEN** the CLI creates an income transaction only when the explicit income option is supplied

#### Scenario: Changing piece status with optional stock effects

- **WHEN** an operator changes a piece status
- **THEN** stock is decremented or restored only when the corresponding explicit option is supplied

#### Scenario: Attributing an unattended change

- **WHEN** the service account performs a supported mutation
- **THEN** the audit record names the authenticated service-account email

#### Scenario: An interrupted save has an uncertain result

- **WHEN** the spreadsheet write fails without a definitive response
- **THEN** the CLI reports an unknown outcome and does not retry the mutation automatically

### Requirement: The app warns about concurrent sessions

The app MUST warn users that saving from one session can overwrite changes made in another session.

#### Scenario: Reviewing changes before saving

- **WHEN** a user opens the save review
- **THEN** the app warns that saving can overwrite another session's changes and asks users to coordinate edits.
