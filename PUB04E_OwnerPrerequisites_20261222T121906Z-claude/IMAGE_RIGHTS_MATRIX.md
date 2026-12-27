# Image rights matrix (E06)

Sources:
- **Origin of every image:** `apps/api/prisma/seed-data/ramanam/image-manifest.json` (`sourceFilename: Ramanam_Menu.pdf`, `verifiedMappedCount: 20`).
- **Extraction record:** `docs/datasets/ramanam/RAMANAM_FINAL_ACCEPTANCE.md` §9 (extracted from pages 3, 5, 9, 13, 17, 21 and 25).
- **When they were added:** commit `9d4f7c5` ("finalize MRP pricing, tagline, dish photos …", 2026-12-13).
- **The source menu:** `Ramanam_Menu.pdf` is untracked and stays local.

Searches of `docs/datasets`, `apps/api/prisma/seed-data` and `README.md` found **no** licence, permission, photographer, attribution or acquisition record. None of the files contains EXIF, XMP, copyright or editing-software markers in its first 64 KB. The project's own design guidance (`docs/design/experience-design/.../13G/13G.md`, line 702) says demonstration images must be properly licensed or generated.

**Every row has the same status:**
- Source: the restaurant's menu PDF.
- Rights holder: unknown (Ramanam, or the photographer or designer of the menu).
- Licence: none recorded. Attribution: none recorded.
- **Status: THIRD_PARTY_PERMISSION_REQUIRED.** Not cleared.

| File (`apps/guest/public/images/ramanam/`) | Menu caption | Page / position | Bytes (verified = manifest) | SHA-256 prefix |
|---|---|---|---|---|
| masala-dosa.jpg | MASALA DOSA | p.3 full | 43021 | 20091a3a0a69f757 |
| masala-vegetable-idli.jpg | MASALA VEG. IDLI | p.5 tl | 39375 | 20f601596d963b4f |
| thayir-boondi.jpg | DAHI BOONDI | p.5 tr | 36423 | 9eca751d29fa14ee |
| thayir-sadam.jpg | CURD RICE | p.5 bl | 34573 | 658834785fb74956 |
| onion-thool-pakoras.jpg | ONION THOOL PAKORA | p.5 br | 46620 | 53da1618b27facf5 |
| medu-vada.jpg | MEDU VADA | p.9 tl | 41908 | b4ba33a2ac014e77 |
| mysore-dosa.jpg | MYSORE DOSA | p.9 tr | 41166 | 834453f86f8a45fc |
| plain-dosa.jpg | PLAIN DOSA | p.9 bl | 34709 | 9dcaeeed3d77db28 |
| thatte-idli.jpg | THATTE IDLI | p.9 br | 33755 | 3c8d22fed8f76ec3 |
| rava-plain-dosa.jpg | CRISPY RAVA DOSA | p.13 tl | 55652 | 8fd62a88205eff3b |
| giant-delight-dosa.jpg | GIANT DELIGHT DOSA | p.13 tr | 43906 | 0287a9ade8853a0e |
| jinny-roll-dosa.jpg | JINNY ROLL | p.13 bl | 43941 | 407bf425507a4e9a |
| little-idli.jpg | LITTLE IDLI | p.13 br | 34477 | 69ed6c4a8e08cfed |
| coconut-twister.jpg | COCONUT TWISTER | p.17 tr | 27508 | 79a6d04124a3029d |
| sweet-lassi.jpg | SWEET LASSI | p.17 bl | 27668 | 7d8fb33230f2946c |
| vegetable-pulao.jpg | VEGETABLE PULAO | p.17 br | 49908 | 326b723168d51754 |
| kesari-halwa.jpg | KESARI HALWA | p.21 tl | 42013 | ee935817e39ac856 |
| sizzling-brownie.jpg | SIZZLING BROWNIE | p.21 tr | 33592 | 1bf6e47f50955c23 |
| vegetable-upma.jpg | VEGETABLE UPMA | p.21 br | 37713 | 971a35f60e22e3d7 |
| south-indian-filter-coffee.jpg | SOUTH INDIAN FILTER COFFEE | p.25 full | 29065 | 674ce1474aabfd3b |

## Embedded thumbnails in committed screenshots
- **Status:** THIRD_PARTY_PERMISSION_REQUIRED, the same rights question as the files above.
- **What's known:** PUB-04D3 classified dish thumbnails as CLEAR for privacy only, and tracked their rights separately under F04.
- **What's not known:** the exact list and count of screenshots showing dish thumbnails was **not enumerated**. Enumerating it would mean repeating the image inspection.
- **If permission is refused:** every guest and waiter menu screenshot from after commit `9d4f7c5` should be treated as affected.

## Related but separate
- **Concept-screen placeholder art** (E05: `docs/design/frontend-handoff/screens/F01–F06`). The handoff README states it is original illustrative placeholder art, not food photography. That makes it a team-consent question (E05), not a third-party rights question.

## Recorded discrepancy
`docs/datasets/ramanam/DATA_MODEL_MAPPING.md` line 22 says no per-dish images are attached (`imageUrl: null`). That contradicts the 20 assets above. Reported only; nothing was edited.

## Recommendation
Obtain written permission from the rights holder (draft in `CONSENT_AND_OWNER_CHECKLIST.md`). Until then, do not publish or share the repository with these files. The alternative is a separately approved strategy that ships without them, such as clearly labelled generated or placeholder images in a fresh export. Nothing was deleted, rewritten or uploaded.
