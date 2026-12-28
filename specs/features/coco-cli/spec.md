### Requirement: The command-line tool SHALL identify the bot in shop audit history
The CLI SHALL use the configured Google service-account identity as the actor for every audit record and SHALL keep credentials out of arguments and output.

#### Scenario: Bot performs a supported mutation
- **WHEN** a configured service account performs a shop mutation
- **THEN** the resulting audit entry names that service account

#### Scenario: Operator checks bot identity
- **WHEN** an operator runs `auth status`
- **THEN** the CLI returns the authenticated account email without exposing credentials

#### Scenario: Operator inspects a shop
- **WHEN** an operator runs `shop inspect`
- **THEN** the CLI validates metadata and workbook structure without changing shop data

### Requirement: The CLI SHALL expose supported shop records and mutations
The CLI SHALL provide JSON list/get access for supported persisted records and semantic create/update/lifecycle operations for clients, jobs, pieces, piece material lines, inventory, lots, transactions, notes and tags. Purchases SHALL be recorded through the purchase operation so their expense, stock changes and lots remain linked. Tag links SHALL be created and removed through explicit link operations. Audit access SHALL be read-only.

#### Scenario: Operator lists records
- **WHEN** an operator lists a resource
- **THEN** active rows are returned by default and archived/deleted rows are included only with the explicit all option

#### Scenario: Operator patches a record
- **WHEN** an operator updates selected fields
- **THEN** omitted fields retain their current values and explicit clear options clear only supported fields

#### Scenario: Operator submits unsupported input
- **WHEN** a command contains an unknown field, unsupported action, invalid value or missing reference
- **THEN** the CLI rejects it before changing the workbook snapshot

### Requirement: CLI operations SHALL preserve domain triggers
The CLI SHALL call shared services so validation, audit records, cascades and transaction/inventory effects match the app.

#### Scenario: Job enters the paid status
- **WHEN** an operator sets a job to paid
- **THEN** pricing completeness is checked and a linked income transaction is created only when explicitly requested

#### Scenario: Piece enters or leaves a consuming status
- **WHEN** a piece moves to done or failed
- **THEN** material lines and units are required, and stock changes only when the matching explicit option is supplied

#### Scenario: Purchase adds inventory
- **WHEN** an operator records inventory purchase lines
- **THEN** the expense, inventory quantity changes and linked lots are created together

#### Scenario: Operator enters a historical date
- **WHEN** a transaction or due date is a real ISO calendar date in the past
- **THEN** the date is accepted

### Requirement: A CLI mutation SHALL persist before successful exit
The CLI SHALL load a fresh workbook snapshot for each invocation and SHALL persist each changed sheet's complete current snapshot with audit changes before reporting success.

#### Scenario: Mutation succeeds
- **WHEN** the Google Sheets API confirms the save
- **THEN** the command reports saved and exits successfully

#### Scenario: Save result is ambiguous
- **WHEN** a request may have reached Google Sheets but no definitive response is received
- **THEN** the command reports an unknown outcome and does not retry automatically

### Requirement: The app SHALL warn about other editing sessions
The app SHALL warn that a save from one session can overwrite another session's changes.

#### Scenario: User reviews changes before saving
- **WHEN** a user opens the save review
- **THEN** the app asks users to coordinate edits across sessions
