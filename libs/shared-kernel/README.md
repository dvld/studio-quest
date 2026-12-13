# @studioquest/shared-kernel

Common vocabulary and ports for every module. It has no business rules and imports nothing from the other libraries. It is deliberately small (ADR-0016).

**Contains:** `Result`, `Brand` and the branded ids (`UserId`, `ProjectId`, `TaskId`, `OperationId`, `TemplateVersionId`), the time types (`UtcTimestamp`, `MonotonicMs`, `DurationMs`), the engineer levels, the typed backend error codes, the ports `Clock`, `IdGenerator`, `Logger` and `DataPortability`, in-memory fakes of the ports (`FakeClock`, `SequentialIdGenerator`, `MemoryLogger`), and `parseUnknown`, the schema-based boundary parser.

**Rules:** ENG-TS-012, ENG-TS-013, ENG-TS-017, ENG-TS-019, ENG-ARC-007, BR-PRF-001, BR-TMR-004.

**Dependency:** `valibot` (ADR-0030).

Tests: `npm test`. Coverage must stay at or above 90%.
