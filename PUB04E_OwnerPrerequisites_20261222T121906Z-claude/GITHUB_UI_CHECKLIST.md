# GitHub UI checklist (E12), for the owner

Repository: `Trupesh29/DineFlow29` (from the local `origin` remote configuration only).

**Verification status legend**
- **OWNER-REPORTED:** the owner says it's done.
- **INDEPENDENTLY OBSERVED:** a reviewer saw it.
- **INACCESSIBLE:** not checked.

In PUB-04E **no GitHub access was made**, so every item below is **INACCESSIBLE: not independently observed**. Don't purchase any feature or change settings because of this checklist without your own decision. Menu names may differ slightly in the current GitHub UI.

| # | Where (repository unless noted) | What to set | Status |
|---|---|---|---|
| 1 | Settings → General (top of page) | Confirm the repository name and owner, and its **current visibility**. Don't change it until E01 is decided. | INACCESSIBLE |
| 2 | Settings → Actions → General → Actions permissions | **Disable actions** (E13) | INACCESSIBLE |
| 3 | Settings → Actions → General → Workflow permissions | **Read repository contents** (read-only), with "Allow GitHub Actions to create and approve pull requests" **unchecked** | INACCESSIBLE |
| 4 | Settings → Actions → General → Fork pull request workflows | **Require approval for all external contributors** | INACCESSIBLE |
| 5 | Settings → Actions → General → Artifact and log retention | Set a short retention (for example 1–7 days) | INACCESSIBLE |
| 6 | Settings → Rules → Rulesets (or Branches → branch protection) for `main` | **Restrict deletions** and **Block force pushes** on | INACCESSIBLE |
| 7 | Settings → Code security → Secret scanning | On, if offered (availability on private free repositories may be limited) | INACCESSIBLE |
| 8 | Settings → Code security → Push protection | On, if offered | INACCESSIBLE |
| 9 | Settings → Code security → Dependabot alerts | On | INACCESSIBLE |
| 10 | Settings → Collaborators | Only the intended people; least privilege | INACCESSIBLE |
| 11 | Account Settings → Billing and plans → Budgets / spending limits | **$0** for Actions, Packages and Codespaces; no paid add-ons | INACCESSIBLE |
| 12 | Settings → Pages | Not enabled | INACCESSIBLE |

## Once done
Record each item as OWNER-REPORTED with the date. Any later push still requires:
- freshly read exact remote refs (`main` was last observed locally as `4847e4e1901eb54d047f73e8db36dd0b60525823`, and that is not current);
- your explicit authorization of that push.
