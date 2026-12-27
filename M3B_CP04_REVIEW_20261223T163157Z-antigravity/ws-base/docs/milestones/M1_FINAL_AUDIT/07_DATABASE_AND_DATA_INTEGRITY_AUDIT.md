# Database and data integrity audit

Prisma schema defines restaurants, users, roles, permissions, join tables, stations, staff sessions, and audit logs with key unique constraints and indexes. Both expected migration directories exist. `compose.yaml` declares separate development and test services on localhost ports 5434 and 5435 with distinct volumes; the M1A port 5433 could not be verified live. No migration SQL was edited.

The schema permits a kitchen assignment connecting a user from one restaurant to a station in another because `KitchenStaffAssignment` has independent foreign keys (`schema.prisma`, model around lines 98–110). The current kitchen endpoint filters station by restaurant and uses assigned station IDs, so this does not show a present cross-restaurant read. It is a data-integrity risk for future administration (F-03). Add transactional same-restaurant validation when assignment creation is introduced, and consider a database constraint/design at that milestone.

Empty-database migration and seed idempotency were not independently run due to Docker denial. Existing auth integration tests call `runDemoSeed` against the configured test URL, so future runs must verify its target identity before any fixture cleanup.
