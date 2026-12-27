"""Stage 4: consolidated PUB-04D3 review. Read-only toward the repository and all prior artifacts;
writes only new, distinctly named files in the continuation folder (refuses to overwrite)."""
import json, sys, datetime, collections, struct, hashlib, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from common import O, P, C, R, REVIEWER, sha, git, manifest_ok, assignments, candidate_ok, tags_ok, untracked_ok, tile_grid
from PIL import Image

NOW = datetime.datetime.now(datetime.timezone.utc).isoformat()
D2 = pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D2_20261222T101800Z-codex")
SUP = C / "supplemental-prior7"

def put(path, text):
    path = pathlib.Path(path)
    if path.exists():
        raise SystemExit(f"refusing to overwrite {path}")
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(text, encoding="utf-8", newline="\n")
    tmp.replace(path)

# ---------- revalidate baseline ----------
asha = manifest_ok()
base = candidate_ok(); ntags = tags_ok(); nun = untracked_ok()

# ---------- prior 59 (PUB04D2) ----------
ledger = json.loads((D2 / "PNG_PRIVACY_LEDGER.json").read_text(encoding="utf-8"))["entries"]
assert len(ledger) == 381 and len({e["sha256"] for e in ledger}) == 381
prior = [e for e in ledger if e["coverage"] in ("CURRENT_NATIVE_REVIEWED", "PRIOR_FULL_RES_VERIFIED")]
assert len(prior) == 59

# supplemental confirmation of the 7 prior full-resolution frames (record gap: no per-image finding, QR NOT_DETERMINED)
SUPOBS = {
    69: ("DISCLOSED_OWNER_DECISION", "Historical frontend-handoff design screen (roles and Restaurant Pulse) carrying an 'illustrative product concept, not connected' footer; illustrative table and alert data only. Same class as B01 67/70/71/72: academic/team sharing consent is an owner decision. No contact detail, credential, token, URL or QR.",
         "Owner to confirm academic/team sharing consent for illustrative concept screens (tracked with F04/F05)."),
    119: ("CLEAR", "Historical M2C Ramanam guest menu at 1440 px with table fixture locator, category counts, menu cards and one dish thumbnail (image rights tracked as F04). No guest identity, contact, credential, URL or QR.", None),
    156: ("CLEAR", "Historical M2E cashier transactions view with seed cashier display name, a generated demo receipt ID, generated demo order IDs, demo tax lines and totals. No typed external payment reference, contact, credential, URL or QR.", None),
    160: ("CLEAR", "Historical M2E guest settled-bill receipt (390 px): table fixture locator, generated demo receipt ID, cash tender and change, demo tax and non-fiscal academic notice. No typed external payment reference, guest identity, contact, credential, URL or QR.", None),
    237: ("CLEAR", "Historical M2F cashier view after settlement reversal with seed cashier display name, outstanding and collected demo totals and a reversal notice. No receipt reference, payment reference, contact, credential, URL or QR.", None),
    334: ("CLEAR", "Historical M1D staff login at 320 px with a generic .demo placeholder email and a masked password field. No real address, credential value, token, URL or QR.", None),
    351: ("CLEAR", "Historical M2A owner menu catalog at 1440 px with seed owner display name, catalog counts, menu rows, item editor and empty add-category/add-dish forms. No contact, credential, token, URL or QR.", None),
}
sup_records = []
for e in prior:
    if e["coverage"] != "PRIOR_FULL_RES_VERIFIED":
        continue
    i = e["index"]; ev = pathlib.Path(e["evidenceRef"])
    b = ev.read_bytes(); w, h = struct.unpack(">II", b[16:24])
    assert hashlib.sha256(b).hexdigest() == e["sha256"] and [w, h] == e["dimensions"], i
    grid = tile_grid(w, h); regions = []
    if grid:
        im = Image.open(ev).convert("RGBA")
        mask = bytearray(w * h)
        for n, (x0, x1, y0, y1) in enumerate(grid):
            tp = SUP / "tiles" / f"png-{i:03d}-tile-{n:02d}-x{x0}-{x1}-y{y0}-{y1}.png"
            assert Image.open(tp).convert("RGBA").tobytes() == im.crop((x0, y0, x1, y1)).tobytes(), tp
            for y in range(y0, y1):
                mask[y * w + x0:y * w + x1] = b"\x01" * (x1 - x0)
            regions.append({"path": str(tp), "sha256": sha(tp), "x": [x0, x1], "y": [y0, y1]})
        assert all(mask), f"tile union incomplete for {i}"
    else:
        regions.append({"path": str(ev), "sha256": e["sha256"], "region": "entire image"})
    cls, obs, act = SUPOBS[i]
    sup_records.append({"originalIndex": i, "blobId": e["blobId"], "sha256": e["sha256"], "dimensions": e["dimensions"],
        "paths": e["paths"], "priorCoverage": e["coverage"], "priorDisposition": e["disposition"], "priorQrStatus": e["qrStatus"],
        "priorRedactedFinding": e["redactedFinding"], "sourceEvidence": str(ev),
        "reviewMode": "OVERLAPPING_TILES" if grid else "NATIVE_FULL_FRAME", "regionsCovered": regions,
        "readability": "ALL_REGIONS_LEGIBLE", "qrPresence": "NO_VISIBLE_QR", "qrStatus": "NO_QR_TO_DECODE",
        "redactedObservations": obs, "classification": cls, "ownerActionRequired": act,
        "reviewer": REVIEWER, "recordedAtUtc": NOW,
        "note": "Supplemental record-completion view of existing hash-verified prior evidence; prior PUB04D/PUB04D2 records left unchanged."})
assert sorted(r["originalIndex"] for r in sup_records) == sorted(SUPOBS)
put(C / "SUPPLEMENTAL_PRIOR7_CONFIRMATION.json", json.dumps({"purpose": "Close per-image record gap for the 7 PRIOR_FULL_RES_VERIFIED PNGs (no per-image finding; QR NOT_DETERMINED in PUB04D2 ledger).", "records": sup_records}, indent=1))
supmap = {r["originalIndex"]: r for r in sup_records}

# ---------- 322 assigned (B01-B06) ----------
A = assignments()
batch_entries = {}
for b in ("B01", "B02", "B03", "B04", "B05", "B06"):
    cp = json.loads((O / b / "CHECKPOINT.json").read_text(encoding="utf-8"))
    for e in cp["entries"]:
        assert e["originalIndex"] not in batch_entries
        batch_entries[e["originalIndex"]] = (b, e)
assert len(batch_entries) == 322

# ---------- unify 381 ----------
coverage = []
for le in ledger:
    i = le["index"]
    if i in batch_entries:
        b, e = batch_entries[i]
        assert e["sha256"] == le["sha256"] and e["blobId"] == le["blobId"], i
        rec = {"index": i, "blobId": e["blobId"], "sha256": e["sha256"], "dimensions": e["dimensions"], "source": f"PUB04D3/{b}",
               "reviewMode": e["reviewMode"], "regionCount": len(e["regionsCovered"]), "qrPresence": e["qrPresence"], "qrStatus": e["qrStatus"],
               "classification": e["classification"], "reviewer": e["reviewer"], "recordedAtUtc": e.get("recordedAtUtc"),
               "checkpoint": str(O / b / "CHECKPOINT.json")}
    elif i in supmap:
        s = supmap[i]
        rec = {"index": i, "blobId": s["blobId"], "sha256": s["sha256"], "dimensions": s["dimensions"], "source": "PUB04D (prior full-res) + Claude supplemental",
               "reviewMode": s["reviewMode"], "regionCount": len(s["regionsCovered"]), "qrPresence": s["qrPresence"], "qrStatus": s["qrStatus"],
               "classification": s["classification"], "reviewer": s["reviewer"], "recordedAtUtc": s["recordedAtUtc"],
               "checkpoint": str(C / "SUPPLEMENTAL_PRIOR7_CONFIRMATION.json")}
    else:
        assert le["coverage"] == "CURRENT_NATIVE_REVIEWED" and le["disposition"] == "NO_OBVIOUS_EXPOSURE_IN_REVIEWED_FRAME" and le["qrStatus"] == "NO_VISIBLE_QR", i
        assert hashlib.sha256(pathlib.Path(le["evidenceRef"]).read_bytes()).hexdigest() == le["sha256"], i
        rec = {"index": i, "blobId": le["blobId"], "sha256": le["sha256"], "dimensions": le["dimensions"], "source": "PUB04D2 current native",
               "reviewMode": "PUB04D2_NATIVE", "regionCount": 1, "qrPresence": "NO_VISIBLE_QR", "qrStatus": "NO_QR_TO_DECODE",
               "classification": "CLEAR", "classificationBasis": "PUB04D2 disposition NO_OBVIOUS_EXPOSURE_IN_REVIEWED_FRAME (accepted, not re-inspected)",
               "reviewer": "Codex (PUB04D2)", "recordedAtUtc": None, "checkpoint": str(D2 / "PNG_PRIVACY_LEDGER.json")}
    coverage.append(rec)
assert len(coverage) == 381 and len({r["sha256"] for r in coverage}) == 381
cls = collections.Counter(r["classification"] for r in coverage)
qr = collections.Counter((r["qrPresence"], r["qrStatus"]) for r in coverage)
src = collections.Counter(r["source"].split("/")[0] if r["source"].startswith("PUB04D3") else r["source"] for r in coverage)
assert not cls.get("BLOCKED") and not cls.get("UNRESOLVED"), cls
assert not any(p == "SCANNABLE_QR" or s in ("UNRESOLVED", "DECODED_SENSITIVE") for p, s in qr)

CATS = {
    "LOOPBACK_GUEST_TABLE_DESTINATION": [97, 98, 100, 101, 110, 111, 303, 314, 325, 331, 353, 354],
    "PROVISIONAL_GUEST_CORRELATION_REFERENCE": [123, 124, 130, 131, 362, 363],
    "TYPED_EXTERNAL_PAYMENT_REFERENCE": [151, 165, 172, 183],
    "ILLUSTRATIVE_ACADEMIC_CONCEPT_SCREEN": [67, 69, 70, 71, 72],
}
ACTIONS = {
    "LOOPBACK_GUEST_TABLE_DESTINATION": "Consent to publish the loopback (127.0.0.1) guest-table destination and table locator shown beside a QR icon, or redact/exclude. Disposition pending.",
    "PROVISIONAL_GUEST_CORRELATION_REFERENCE": "Consent to publish the expired, historically short-lived provisional guest correlation reference, or redact/exclude. Disposition pending.",
    "TYPED_EXTERNAL_PAYMENT_REFERENCE": "Confirm the typed external payment reference is synthetic test input and consent to publish, or redact/exclude. Disposition pending.",
    "ILLUSTRATIVE_ACADEMIC_CONCEPT_SCREEN": "Confirm academic/team sharing consent for the illustrative concept screen (with F04/F05). Disposition pending.",
}
odr = sorted(r["index"] for r in coverage if r["classification"] == "DISCLOSED_OWNER_DECISION")
assert odr == sorted(sum(CATS.values(), [])), (odr,)
idx2cat = {i: c for c, v in CATS.items() for i in v}
covmap = {r["index"]: r for r in coverage}
for r in coverage:
    if r["index"] in idx2cat:
        r["ownerDecisionCategory"] = idx2cat[r["index"]]

summary = {"totalUniquePngBlobs": 381, "prior59": 59, "assigned322": 322, "union": 381,
           "bySource": dict(src), "classificationCounts": dict(cls),
           "qrCounts": [{"presence": p, "status": s, "count": n} for (p, s), n in sorted(qr.items())],
           "ownerDecisionIds": odr, "ownerDecisionByCategory": {c: len(v) for c, v in CATS.items()},
           "blocked": 0, "unresolved": 0,
           "candidate": {"head": base["head"], "tree": base["tree"], "parent": base["acceptedParent"]},
           "assignmentSha256": asha, "annotatedTagsPreserved": ntags, "untrackedPreserved": nun,
           "reviewer": REVIEWER, "generatedAtUtc": NOW}
put(C / "COVERAGE_LEDGER.json", json.dumps({"summary": summary, "entries": coverage}, indent=1))

# ---------- owner decision ledger ----------
lines = ["# PUB-04D3 owner-decision ledger (redacted)", "",
         "No raw sensitive value is reproduced. Every disposition is **PENDING OWNER DECISION**; this ledger decides nothing and does not authorize publication.", "",
         "| Index | Source | Blob (short) | Category | Owner consent or remediation needed | Disposition |", "|---|---|---|---|---|---|"]
for i in odr:
    r = covmap[i]
    lines.append(f"| {i} | {r['source']} | {r['blobId'][:12]} | {idx2cat[i]} | {ACTIONS[idx2cat[i]]} | PENDING |")
lines += ["", f"Total: {len(odr)} images. " + ", ".join(f"{c}: {len(v)}" for c, v in CATS.items()) + ".", ""]
put(C / "OWNER_DECISION_LEDGER.md", "\n".join(lines))

json.dump(summary, sys.stdout, indent=1)
