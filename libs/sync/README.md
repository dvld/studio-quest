# @studioquest/sync

The outbox, operation lifecycle, sync status, conflict detection and coordination, behind ports. Amplify DataStore is not used.

**Contains (interface skeleton):** `OPERATION_STATES`, `SYNC_STATUSES`, `OperationEnvelope`, `OutboxStore`, `SyncTransport`, `ConnectivityMonitor`, `Coordinator`, `ConflictPolicy`.

**Rules:** BR-SYN-001 to BR-SYN-010, BR-CNF-001 to BR-CNF-010. Design: `docs/architecture/offline-and-sync.md`.

May import only `shared-kernel`; it knows nothing about the other modules. This is a skeleton from roadmap phase 04. The in-memory implementations of its ports arrive with the offline spike.
