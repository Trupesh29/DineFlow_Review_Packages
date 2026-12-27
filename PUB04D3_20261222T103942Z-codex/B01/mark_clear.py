import pathlib,json,hashlib,sys,os,datetime
O=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D3_20261222T103942Z-codex");B=O/"B01"
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
m=json.loads((O/"SHA256_MANIFEST.json").read_text(encoding="utf-8"))
assert all((O/x["path"]).stat().st_size==x["bytes"] and sha(O/x["path"])==x["sha256"] for x in m["files"])
assign=json.loads((O/"ASSIGNMENTS.json").read_text(encoding="utf-8"))["batches"]["B01"]
lookup={x["originalIndex"]:x for x in assign}
cp=B/"CHECKPOINT.json"
d=json.loads(cp.read_text(encoding="utf-8")) if cp.exists() else {"batchId":"B01","assignmentSha256":m["files"][0]["sha256"],"reviewer":"Codex","entries":[]}
assert d["batchId"]=="B01" and d["assignmentSha256"]==m["files"][0]["sha256"]
seen={x["originalIndex"] for x in d["entries"]};assert len(seen)==len(d["entries"])
for arg in sys.argv[1:]:
 i=int(arg);assert i in lookup and i not in seen,i
 x=lookup[i];p=B/"images"/f"png-{i:03d}-{x['blobId']}.png";assert p.is_file() and sha(p)==x["sha256"]
 tiles=sorted((B/"tiles").glob(f"png-{i:03d}-tile-*.png"))
 if x["dimensions"][1]>1300:assert tiles
 else:assert not tiles
 entry={"originalIndex":i,"blobId":x["blobId"],"sha256":x["sha256"],"dimensions":x["dimensions"],"paths":x["paths"],"reviewMode":"OVERLAPPING_TILES" if tiles else "NATIVE_FULL_FRAME","regionsCovered":[{"path":str(t),"sha256":sha(t)} for t in tiles] if tiles else [{"path":str(p),"sha256":x["sha256"],"region":"entire image"}],"readability":"ALL_REGIONS_LEGIBLE","qrPresence":"NO_VISIBLE_QR","qrStatus":"NO_QR_TO_DECODE","redactedObservations":"Illustrative restaurant design or test UI; no visible personal contact detail, credential, token, private URL, financial account identifier, unrelated desktop or QR code in reviewed regions.","classification":"CLEAR","reviewer":"Codex","evidenceRefs":[str(p)]+[str(t) for t in tiles],"recordedAtUtc":datetime.datetime.now(datetime.timezone.utc).isoformat()}
 if i in (67,70,71,72): entry["classification"]="DISCLOSED_OWNER_DECISION";entry["redactedObservations"]="Illustrative academic product concept, explicitly labeled as such. Academic/team sharing consent remains an owner decision; no visible personal contact detail, credential, token, private URL, financial account identifier or QR code."
 if i==80: entry["redactedObservations"]="Historical M1C cashier UI shows one full staff display name. The same name is explicitly present in the committed Ramanam demo seed and M1C E2E fixture; no contact detail, credential, token, private URL, financial account identifier or QR is visible."
 if i==81: entry["redactedObservations"]="Historical M1C kitchen UI shows one full staff display name, matching the committed Ramanam demo seed. No visible contact detail, credential, token, private URL, financial account identifier or QR."
 if i in (82,83,84,89,90): entry["redactedObservations"]="Historical illustrative login uses a .demo example address and masked password dots; no actual credential or personal contact detail is visible."
 if i in (85,86,95,96,99,104,105): entry["redactedObservations"]="Historical M1C role workspace shows one full staff display name; the same name appears in committed Ramanam demo seed data. No contact detail, credential, token, private URL, financial account identifier or QR is visible."
 if i in (91,92,93,94): entry["redactedObservations"]="M1A test interface explicitly labels generated records as test examples with a numeric timestamp-style suffix; no personal contact detail, credential, token, private URL, financial account identifier or QR is visible."
 if i==97:
  q=B/"tiles"/"png-097-qr-destination-region.png";assert q.is_file();entry["evidenceRefs"].append(str(q));entry["regionsCovered"].append({"path":str(q),"sha256":sha(q),"region":"enlarged QR destination panel"});entry["classification"]="DISCLOSED_OWNER_DECISION";entry["qrPresence"]="ICON_ONLY_NO_DATA_CODE";entry["qrStatus"]="NO_SCANNABLE_QR";entry["redactedObservations"]="Historical M2A test capture shows a loopback guest-table destination with a test table identifier. The adjacent glyph is a small QR icon, not an encoded data matrix. No live external URL, token or personal contact detail is visible. Owner acceptance of committed evidence exposure remains pending."
 if i in (98,100,101): entry["classification"]="DISCLOSED_OWNER_DECISION";entry["qrPresence"]="ICON_ONLY_NO_DATA_CODE";entry["qrStatus"]="NO_SCANNABLE_QR";entry["redactedObservations"]="Historical M2A mobile test capture shows a loopback guest-table destination with a test table identifier. The nearby small QR glyph is an icon, not an encoded data matrix. No live external URL, token or personal contact detail is visible. Owner acceptance of committed evidence exposure remains pending."
 d["entries"].append(entry);seen.add(i)
 temp=cp.with_suffix(".json.tmp");temp.write_text(json.dumps(d,indent=2,ensure_ascii=False)+"\n",encoding="utf-8");os.replace(temp,cp)
 print("checkpointed",i,len(d["entries"]))

















