import pathlib,json,hashlib,sys,os,datetime,re
O=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D3_20261222T103942Z-codex");B=O/"B04"
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
m=json.loads((O/"SHA256_MANIFEST.json").read_text(encoding="utf-8"))
assert all((O/x["path"]).stat().st_size==x["bytes"] and sha(O/x["path"])==x["sha256"] for x in m["files"])
assigned=json.loads((O/"ASSIGNMENTS.json").read_text(encoding="utf-8"))["batches"]["B04"]
lookup={x["originalIndex"]:x for x in assigned};cp=B/"CHECKPOINT.json"
d=json.loads(cp.read_text(encoding="utf-8")) if cp.exists() else {"batchId":"B04","assignmentSha256":m["files"][0]["sha256"],"reviewer":"Codex","entries":[]}
assert d["batchId"]=="B04" and d["assignmentSha256"]==m["files"][0]["sha256"]
seen={x["originalIndex"] for x in d["entries"]};assert len(seen)==len(d["entries"])
i=int(sys.argv[1]);classification=sys.argv[2];qrPresence=sys.argv[3];qrStatus=sys.argv[4];observation=sys.argv[5]
assert i in lookup and i not in seen
assert classification in ("CLEAR","DISCLOSED_OWNER_DECISION","BLOCKED","UNRESOLVED")
assert qrPresence in ("NO_VISIBLE_QR","ICON_ONLY_NO_DATA_CODE","PLACEHOLDER_NOT_SCANNABLE","SCANNABLE_QR","UNCERTAIN")
assert qrStatus in ("NO_QR_TO_DECODE","NO_SCANNABLE_QR","DECODED_SYNTHETIC","DECODED_SENSITIVE","UNRESOLVED")
x=lookup[i];p=B/"images"/f"png-{i:03d}-{x['blobId']}.png";assert p.is_file() and sha(p)==x["sha256"]
tiles=sorted((B/"tiles").glob(f"png-{i:03d}-tile-*.png"))
assert bool(tiles)==(x["dimensions"][1]>1300)
regions=[{"path":str(t),"sha256":sha(t)} for t in tiles] if tiles else [{"path":str(p),"sha256":x["sha256"],"region":"entire image"}]
entry={"originalIndex":i,"blobId":x["blobId"],"sha256":x["sha256"],"dimensions":x["dimensions"],"paths":x["paths"],"reviewMode":"OVERLAPPING_TILES" if tiles else "NATIVE_FULL_FRAME","regionsCovered":regions,"readability":"ALL_REGIONS_LEGIBLE","qrPresence":qrPresence,"qrStatus":qrStatus,"redactedObservations":observation,"classification":classification,"reviewer":"Codex","evidenceRefs":[str(p)]+[str(t) for t in tiles],"recordedAtUtc":datetime.datetime.now(datetime.timezone.utc).isoformat()}
d["entries"].append(entry)
temp=cp.with_suffix(".json.tmp");temp.write_text(json.dumps(d,indent=2,ensure_ascii=False)+"\n",encoding="utf-8");os.replace(temp,cp)
print("checkpointed",i,len(d["entries"]))



