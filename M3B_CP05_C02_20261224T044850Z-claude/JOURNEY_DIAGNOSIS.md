# The two journey failures of the independent review

**Both were setup faults. No product defect, no change in the repository.**

| | First failure | Second failure |
|---|---|---|
| Message | `Cannot find module 'pngjs'` | 90 s limit, waiting for "QR code for Table T5" |
| Cause | `tools/decode.mjs` looks for `pngjs` and `jsqr` in a `node_modules` folder beside itself. The packaged copy has none. | The runner used (`m3b-e2e.mjs`, `SPEC=visit-journey`) starts the API without `GUEST_PUBLIC_BASE_URL`. |
| Proof in the review | stack in `e2e-journey.log` | the page snapshot itself says: "No guest address is configured, so there is no QR code to show. Set GUEST_PUBLIC_BASE_URL on the server and restart it." "Print all QR codes (0)" is disabled. |
| Reproduced here | `journey/repro-no-pngjs` | `journey/repro-no-address` |

Showing no code without an address is intended behaviour and has its own test (`@missing` in `qr-management.spec.ts`). The M3B gate sets the address itself, which is why the journey passed there. My earlier handoff did not mention either requirement; that was my omission.

**`tools/journey.mjs`** sets the address, checks API, guest and operations pages, T5, and the decoder before it starts, runs the unchanged spec once and reads the browser trace. It fails if no trace was read. Trace files are saved as redacted text, because the originals contain session cookies.

The 401 answers in the trace are expected: sign-in checks before anyone is signed in, and the first party's phone after its visit has ended.
