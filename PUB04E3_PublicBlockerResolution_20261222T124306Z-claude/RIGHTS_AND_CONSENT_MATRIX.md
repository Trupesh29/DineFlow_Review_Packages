# Rights and consent matrix (PUB-04E.3)

No rights are invented and no consent is inferred. "Possession" and "restaurant use" are not permission.

## A. Ramanam dish photographs: THIRD_PARTY_PERMISSION_REQUIRED
**Origin:** all 20 JPGs in `apps/guest/public/images/ramanam/` were cut from the restaurant's menu PDF, pages 3, 5, 9, 13, 17, 21 and 25 (`image-manifest.json`; commit `9d4f7c5`, 2026-12-13). The per-asset table is in PUB04E `IMAGE_RIGHTS_MATRIX.md`; it was re-verified, with byte sizes matching the manifest. No licence, permission, photographer or attribution record exists.

**Every reachable copy, HEAD+tags:**

| Copy type | Count | Paths / evidence | Coverage |
|---|---|---|---|
| Original JPG files | 20 blobs, 1 path each | `apps/guest/public/images/ramanam/*.jpg`. These are the only JPG blobs in the entire object store. | Complete |
| Embedded in PDFs | 0 | The two receipt sample PDFs (`docs/milestones/M2E_CORRECTION/screenshots/*receipt-sample.pdf`) contain no image objects | Complete |
| Embedded in the visual atlas | 0 | `docs/design/visual-atlas.html` embeds 61 PNG data-URIs, all byte-identical to the design-handoff boards. No dish JPG is embedded and there are no image-path references. | Complete |
| Thumbnails inside screenshots (confirmed) | **18 PNGs** | See the list below | Confirmed visually, or by prior annotation |
| Thumbnails inside screenshots (possible) | 56 lower-score guest PNGs | Below the colour-variety floor, not individually inspected. The 6 highest-scoring of them were inspected and showed no photo (index 120 shows an empty image placeholder). | **Incomplete, disclosed** |
| Menu PDF itself (`Ramanam_Menu.pdf`) | 1 blob | **Not** in HEAD or any tag or branch, but reachable from 4 local `refs/codex/turn-diffs/checkpoints/*` refs (tree snapshots) | Must never be pushed (explicit refspecs only) |

**Confirmed thumbnail screenshots (18).** Only the guest app renders dish photos (`GuestTablePage.tsx`, `DishDetailSheet.tsx`), and the photos were added at `9d4f7c5`.

| Index | Path | How confirmed |
|---|---|---|
| 1, 2 | docs/datasets/ramanam/screenshots/guest-category-dosa-1440.png (2 versions) | visual |
| 3 | docs/datasets/ramanam/screenshots/guest-menu-1440.png | visual |
| 5 | docs/datasets/ramanam/screenshots/guest-menu-390.png | visual |
| 116, 117 | docs/milestones/M2C/screenshots/ramanam-fresh-lime-soda-390.png (2 versions) | visual |
| 118 | docs/milestones/M2C/screenshots/ramanam-guest-cart-390.png | visual |
| 119 | docs/milestones/M2C/screenshots/ramanam-guest-menu-1440.png | visual |
| 125 | docs/milestones/M2C/screenshots/ramanam-masala-dosa-390.png | visual |
| 127 | docs/milestones/M2C/screenshots/ramanam-price-conflict-390.png | visual |
| 279 | docs/milestones/M2F_RT01_TARGETED_CLOSURE/screenshots/m2f-a10-revoked-390.png | PUB04D3 B05 annotation |
| 300 | docs/milestones/M2G/evidence/screenshots/resp-guest-390.png | B05 |
| 311 | docs/milestones/M2G_FINAL_CONSOLIDATED_ACCEPTANCE/20261217T191153Z-codex/screenshots/resp-guest-390.png | B05 |
| 324 | docs/milestones/M2H/evidence/screenshots/resp-guest-390.png | B05 |
| 355 | docs/milestones/R03_INTEGRATED_REVIEW/evidence/committed-runs/M2_BROWSER-20261214T164431Z-e39610eb/screenshots/m2b-guest-menu-active-390.png | B06 |
| 356 | …/m2b-guest-menu-inactive-390.png (same run) | B06 |
| 359 | …/m2c-guest-cart-390.png (same run) | B06 |
| 360 | …/m2c-guest-customization-390.png (same run) | B06 |

**Method and limits:**
- Unique-colour counts were computed for all 381 reviewed PNGs. The lowest annotated thumbnail image scored 5,364 colours.
- 22 images scored at or above that: 18 are thumbnails, 2 are design-handoff concept boards with illustrative art (indexes 69 and 71), and 2 contain no photo on inspection (index 364, waiter POS, and index 95, owner menu).
- The Codex batches B01–B04 and the 59 earlier images had no thumbnail annotations, which is why the heuristic was used.

**Who decides:** the photograph rights holder (Ramanam, or its photographer or menu designer). Unknown until Ramanam answers.

## B. Academic concept screens and design work: team consent required
- **Flagged (5):** `docs/design/frontend-handoff/screens/F01-hero.png`, `F03-roles-pulse.png`, `F04-engineering-lab-footer.png`, `F05-landing-full.png`, `F06-hero-mobile.png`.
- **Copies:** the same boards (and F02) are also embedded in `docs/design/visual-atlas.html` (all 61 boards, byte-identical) and backed by `frontend-handoff/reference/*.html`.
- **Provenance:** the handoff README says these are reconstructions of the design conversation (Phase 13A–13H), rendered by generator scripts, with "original illustrative placeholder art". Committed in `6146f44` (2026-12-13) by the repository owner's account.
- **Authorship record:** none beyond the commit. Team contribution is unknown.
- **University sharing requirements:** **none recorded** in the repository. Ask the course coordinator or the module handbook.

## C. Contributor identities (git metadata)
- **Reachable from HEAD+tags:** 3 distinct author/committer emails (2 are GitHub `noreply` style), 4 distinct names, 1 distinct tag-signer email across 10 tags, and 181 commits. Values are withheld.
- **Affected people:** every person whose name or email appears. Who they are is known to the owner. The owner must confirm with each of them; this packet cannot attest it.
- **In strategy A** these are published permanently. **In strategy B** the new history can use an author identity the owner chooses. The teammates' *work* is still published, so their consent and an attribution choice are still needed.

## D. Milestone evidence exposure
| Scope | Count | Note |
|---|---|---|
| Files tracked under `docs/milestones` (HEAD) | 1,356 | The "evidence files" figure used earlier; it includes reports, logs, JSON and screenshots |
| …of which under a path containing `/evidence/` | 713 | Raw run evidence: logs, JSON, manifests, screenshots |
| Untracked local files | 1,118 | Stay local; not part of any push |

**Privacy coverage status:**

| Item | Status |
|---|---|
| PNGs | 381/381 reviewed |
| Credential contexts | 36/36 classified |
| JPGs | 20 |
| PDFs | 2 |
| Atlas | checked (this run) |
| Text (this run) | 1,928 reachable text blobs pattern-scanned, counts only, for emails, private IPs, profile paths, absolute paths and phone-like numbers |

**Still not done:** a human line-by-line read of the 1,926+ text blobs for free-text personal remarks (names in prose, opinions about people). The scan is pattern-based, so residual risk is low but not zero. Seed staff display names are Ramanam demo fixtures (classified CLEAR earlier).

## E. Restaurant name and data
Using Ramanam's name, menu text and prices as the dataset (seed JSON, docs) is also restaurant-owned content. Including that in the permission request is recommended. It isn't a photo-rights item, but it is part of the same relationship.

---

## Draft request to Ramanam (UNSENT)
> Subject: Permission request: DineFlow student project (public code repository)
>
> Hello,
>
> We're three students who built DineFlow, an academic restaurant-ordering project. We used Ramanam — Authentic South Indian as its demonstration restaurant, including your menu items and prices, and 20 dish photographs taken from your printed menu.
>
> We would like to publish the project in a **public** GitHub repository that anyone can view. Could you tell us:
> 1. whether we may include the 20 dish photographs publicly (and who owns them, if not Ramanam);
> 2. whether we may publish your restaurant name, menu text and prices as demonstration data;
> 3. how you would like to be credited, and any conditions.
>
> If you prefer, we will publish without the photographs, using generic placeholder images. Thank you.

## Draft request to each teammate (UNSENT)
> Subject: Consent needed: making DineFlow public on GitHub
>
> Hi [name],
>
> We plan to make DineFlow **public** on GitHub. Before we do, please reply yes or no to each point:
> 1. Publishing the code and documentation you contributed.
> 2. Publishing the design concept screens (frontend-handoff F01–F06 and the visual atlas).
> 3. Your commit name and email appearing in the public history. If no, we can publish a fresh history without the original commits.
> 4. Publishing the committed milestone evidence (screenshots, test logs, reports).
> 5. How you'd like to be credited (name in README, GitHub handle, or not named).
> 6. Do you know of any university or module rule about publishing coursework (or should we ask the module leader)?
>
> Thanks.

## Draft request to the module leader (UNSENT, optional)
> Are students permitted to publish their group project (source code, design documents and test evidence) in a public GitHub repository? Are there conditions, such as timing relative to assessment, attribution, or the use of real-business data?
