# M2 accepted technical debt

These P2 items are retained from the [independent runtime and ownership review](INDEPENDENT_FINAL_ACCEPTANCE/20261222T084041Z-codex/CONTAINER_RUNTIME_AND_OWNERSHIP_REVIEW.md). They did not produce a failing condition in official run `20261222T080551Z-0543da88`. Their presence is part of the accepted freeze boundary; resolving them requires a separately authorized future change and verification.

| ID | Remaining improvement | Acceptance boundary |
| --- | --- | --- |
| M2-TD-01 | Narrow the shared platform network reachability and trusted private `/16` proxy range to the required peers where practical. | The owned API is not host-published, but bridge attachment and current proxy trust admit other attached peers; application authorization controls remain necessary. |
| M2-TD-02 | Reduce existing disposable-test PostgreSQL role privileges to the minimum required for setup and verification. | Owned DB markers and exact URL guards were checked; the current role privileges are a wider defense boundary than ideal. |
| M2-TD-03 | Reject a preexisting Docker volume name before creating a randomized run volume. | The run-name scheme and cleanup worked in the official run; `docker volume create` alone does not prove a name was unused. |
| M2-TD-04 | Bind the runtime image and source packaging to immutable digest/provenance records. | Current evidence identifies Node image by tag and local inventory and records `runtimeSourceSha`; it does not retain an image digest or archive tar. |

Historical F-H01 host-gateway 504 root cause remains unproven. The M2G container topology avoids that hop for its own verification, while other host-path tests passed. This is an evidence limitation, not a claim of platform-wide repair. `G05-REQ-11` is an approved M4 product deferral; `M2-UX-02` is a nonmandatory manual phone/LAN check, tracked in the [freeze decision](M2H_FOUNDATION_FREEZE.md).
