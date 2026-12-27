# Pre-M3 GitHub publication audit checklist

**Status: prepared, not executed.** The M2H and consolidated M2 freeze is local. Publication, a remote connection, a pull request and M3 need separate authorization.

- [ ] Recheck `m2h-verified` and `m2-verified` annotated tag objects and peeled targets against accepted application commit `a781987bf0d9f4871066c6e7a63ba2244891cc6d` and tree `073a7a579953442a29c322191efa550532a17cc6`; keep the later documentation-only commit distinct.
- [ ] Review `git status`, the exact documentation freeze commit diff, branch ancestry and all earlier verified tag identities. Confirm no source, migration, lockfile, production configuration or verification code changed after acceptance.
- [ ] Audit untracked `docs/evidence/`, milestone evidence directories, local PDF and any generated files individually for secrets, personal data, credentials, large binaries and publication value. Select specific files deliberately; do not stage evidence directories indiscriminately or rewrite historical failures.
- [ ] Confirm which accepted evidence files will be published, their SHA-256 integrity and whether links in the freeze record resolve after publication. Preserve the 64/64 independent index and the official parent manifest; disclose any evidence intentionally kept local.
- [ ] Review GitHub remote identity, access, branch protection, size limits and CI/workflow behavior before any push. Decide separately which branch and tags to publish and obtain explicit owner authorization.
- [ ] Plan and record the physical phone/LAN rehearsal for `M2-UX-02` before presentation; keep it `MANUAL_PENDING` until observed. Keep `G05-REQ-11` in M4 and the [P2 debt register](M2_TECHNICAL_DEBT_REGISTER.md) open.
- [ ] After any later publication, compare remote branch and tag identities with the approved local objects and record the outcome. No deployment or M3 work follows automatically from publication.
