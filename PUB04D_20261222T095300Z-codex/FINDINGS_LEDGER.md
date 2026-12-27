# Findings ledger

| ID | Severity | Evidence | Required action | Owner or technical |
| --- | --- | --- | --- | --- |
| PUB04D-F01 | Review-blocking coverage | 381 PNGs contact-triaged; 11 readable full-resolution, one downsampled, 369 other contact-only; 370 lack fine-text/QR review. | Complete legible per-image inspection and QR payload checks where present. | Technical reviewer |
| PUB04D-F02 | Review-blocking uncertainty | Zero high-confidence credential signatures; 28 generic candidate blobs, 36 occurrences, 19 values unclassified. | Manual redacted context review; stop on any real secret. | Technical reviewer |
| PUB04D-F03 | Publication documentation | 73 links checked, none missing locally; seven untracked targets would break on GitHub, including one additional M2H README link. | Decide specific evidence publication or separately authorized link correction, then revalidate. | Owner decision plus technical correction |
| PUB04D-F04 | Public rights and consent | Twenty food JPGs visibly contain no people or credentials; no rights evidence; no root LICENSE. | Establish redistribution/team/university consent and licensing posture. | Owner |
| PUB04D-F05 | Public metadata and evidence | Author identity and absolute Windows paths are reachable; 1,356 committed evidence files would be public. | Explicitly accept exposure or authorize separate publication strategy. | Owner |
| PUB04D-F06 | Settings unverified | Public API returned 401 for Actions permissions, main protection and vulnerability alerts. | Verify owner-reported settings in GitHub UI. | Owner |
| PUB04D-F07 | Deferred CI compatibility | Candidate CI targets main push and PR; integration runner expects a named Docker test container absent from workflow service setup. | Resolve before later main/PR use; no change now. | Future technical work |
| PUB04D-F08 | Historical evidence | Controlled-risk index remains 54/56, two historical schema byte gaps. | Preserve disclosure; do not relabel as complete. | Evidence owner |
