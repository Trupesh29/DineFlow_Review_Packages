# Findings and decisions

| ID | Level | Finding | Disposition |
|---|---|---|---|
| C08-F-01 | P4 | Prisma proposes renaming one M2F foreign key (name longer than 63 characters) | Existed before; not changed; for a later milestone |
| C08-D-01 | - | The check is called from `prisma.config.ts` | An operator script alone could be forgotten. The SQL stayed exactly as approved |
| C08-D-02 | - | Tests that name the shared test server were redirected to this run's own server (`tools/isolate.cjs`) | The order forbids writing to that server. The repository's own guards stayed in force |

Failures of this run, all in the test tools, none in the product: `evidence/failed/`.
