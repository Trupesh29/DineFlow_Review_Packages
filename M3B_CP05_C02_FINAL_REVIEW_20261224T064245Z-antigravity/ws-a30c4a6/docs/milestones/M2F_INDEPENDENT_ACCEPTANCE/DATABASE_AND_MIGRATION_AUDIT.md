# Database and migration

The M2F migration adds enum types, columns, tables, indexes and constraints. No historical migration changed between the M2E and M2F checkpoints. Fresh deployment of all nine migrations passed repeatedly.

The older M2B upgrade runner passed its checks. It does not establish populated M2E to M2F preservation. A dedicated populated upgrade remains NOT VERIFIED.

Probe 20261216T061637Z-f4604219 created two real Ramanam POS visits and inserted one adjustment with the first bill ID and the second bill's item ID. PostgreSQL accepted the row. The two foreign keys each check restaurant membership independently. The API scopes the item by bill ID, limiting the demonstrated issue to direct database integrity. Add a composite relationship that binds the item to its bill in a new migration.

The adjustment amount check and unique item key are present. Payment correction has a composite payment and bill foreign key. Broader direct SQL checks of all requested constraints remain partial.
