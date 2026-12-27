# D. The cause of an unexpected error is not logged (M3G-N-04)

## Now (SOURCE_CONFIRMED)

- `http-exception.filter.ts` turns everything unknown into a 500 and throws the cause away. Nothing is written.
- `request-id.middleware.ts:26-34` writes one line for each request: request id, method, path, status, time.
- TRD N09 asks for "Structured logs/request IDs … error counts"; `ARCHITECTURE.md:115` for redacted logs with a link between them.

## Proposal

One extra line in the filter, only when the answer is 500 or above:

| Field | Content |
|---|---|
| `event` | `api.unexpected_error` |
| `requestId` | the same as in the request line and in the answer |
| `method`, `route` | the pattern, such as `/billing/bills/:id`, never the real path or query |
| `errorName`, `errorCode` | class; Prisma or PostgreSQL code |
| `reason` | from a fixed list, such as `DB_POOL_TIMEOUT`, `DB_LOCK_TIMEOUT`, `UNKNOWN` |
| `at` | up to five places in our own code: file, function, line |

- **The error text is never written.** Prisma puts values into it, so it could hold notes, names or amounts. Also never: body, headers, cookies, query, user or table.
- Exactly one line for each failed request; no line for expected refusals (4xx). Status, answer and message to the client stay the same.
- A flood of errors gives at most twice today's number of lines. No new package.

## Tests

- Planted pool timeout, lock timeout, Prisma fault and plain fault: right `reason`, same `requestId` as in the answer.
- Planted secrets in body, cookie, query, note and error text: found nowhere in the log.
- 400, 401, 403, 404, 409 and 429: no extra line.
- An error thrown while logging must not change the answer.

Alarms, storage time and dashboards belong to hosting and stay there.
