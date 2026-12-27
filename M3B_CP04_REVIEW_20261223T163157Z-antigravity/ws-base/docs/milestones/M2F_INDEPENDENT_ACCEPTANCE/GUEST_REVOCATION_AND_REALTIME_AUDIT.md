# Guest revocation and realtime

Closure source revokes active guest credentials and linked bootstraps and invokes realtime revocation. The M2F integration test checks a bootstrap request is rejected after closure. Its staff socket connection is a smoke check and does not assert event delivery.

M2D and M2E browser regressions passed their established connected workflows. M1 passed its realtime browser check. These results do not establish all new M2F event routing and exclusion requirements.

NOT VERIFIED in dedicated M2F probes are connected guest disconnect, rejected reconnect and receipt access, removal of cached private UI data, next-family isolation, role-specific event redaction and REST convergence. Preserve the existing outbox and ownership guards when adding coverage.
