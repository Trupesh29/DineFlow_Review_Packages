# Immutable PUB-04D3 assignment summary

Candidate 9ce0f7cb9c58f40bed19a528541814d0b3d4ce38, tree 8023bcff56342fc6e915d89029cc731645b17080. Prior 80/80 and 88/88 artifacts rehashed. 381 Git PNG blobs and their inventory data verified by full object ID and SHA-256. 59 prior readable evidence files individually hashed. 61 atlas PNG matches deduplicated by SHA-256.

Pending 322: 321 native, one tiled. Batches are disjoint and cover exactly all pending blob IDs.

| Batch | Count | Original index span | Tiled index |
| --- | ---: | --- | --- |
| B01 | 54 | 52–106 | none |
| B02 | 54 | 107–163 | none |
| B03 | 54 | 164–217 | none |
| B04 | 54 | 218–272 | none |
| B05 | 53 | 273–325 | none |
| B06 | 53 | 326–380 | 359 |

Assignments are fixed by ASSIGNMENTS.json and its SHA-256 manifest. Extracted-only files receive no completion credit. B01–B06 output directories are separate; each worker must verify the manifest and baseline before inspection.
