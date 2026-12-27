import pathlib,json,hashlib,subprocess,datetime,collections,struct,os,stat
R=pathlib.Path(r"F:\DineFlow")
P=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex")
Q=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D2_20261222T101800Z-codex")
O=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D3_20261222T103942Z-codex")
def sha_file(p):
 h=hashlib.sha256()
 with p.open("rb") as f:
  for b in iter(lambda:f.read(1048576),b""): h.update(b)
 return h.hexdigest()
def sha_bytes(b):return hashlib.sha256(b).hexdigest()
def git(*a):
 e=dict(os.environ);e["GIT_OPTIONAL_LOCKS"]="0"
 p=subprocess.run(["git",*a],cwd=R,env=e,stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True)
 return p.stdout
def validate_index(root,expected):
 d=json.loads((root/"EVIDENCE_INDEX.json").read_text(encoding="utf-8"))
 assert d["artifactCount"]==expected and len(d["artifacts"])==expected
 for x in d["artifacts"]:
  f=root/x["path"]; assert f.is_file() and f.stat().st_size==x["bytes"] and sha_file(f)==x["sha256"],x["path"]
 return sha_file(root/"EVIDENCE_INDEX.json")
idx1=validate_index(P,80);idx2=validate_index(Q,88)
ledpath=Q/"PNG_PRIVACY_LEDGER.json"; invpath=P/"PER_BLOB_PRIVACY_INVENTORY.jsonl"
ledger=json.loads(ledpath.read_text(encoding="utf-8"))["entries"]
inv=[json.loads(line) for line in invpath.read_text(encoding="utf-8").splitlines() if line.strip()]
png=[x for x in inv if x["category"]=="png"]
assert len(ledger)==len(png)==381
assert sorted(x["index"] for x in ledger)==list(range(381))
assert len({x["blobId"] for x in ledger})==381 and len({x["oid"] for x in png})==381
im={x["oid"]:x for x in png}
atlas=json.loads((P/"EMBEDDED_HTML_ASSETS.json").read_text(encoding="utf-8"))
assert len(atlas)==61 and len({x["sha256"] for x in atlas})==61
am={x["sha256"]:x for x in atlas}
assert all(x["mime"]=="image/png" and x["matchesReachableBlob"] for x in atlas)
counts=collections.Counter(x["coverage"] for x in ledger)
assert counts=={"CURRENT_NATIVE_REVIEWED":52,"PRIOR_FULL_RES_VERIFIED":7,"PENDING_NATIVE":321,"NEEDS_TILING":1},counts
for x in ledger:
 i=im[x["blobId"]]
 assert x["sha256"]==i["sha256"] and x["dimensions"]==i["dimensions"] and set(x["paths"])==set(i["allReachablePaths"]),x["index"]
 b=git("cat-file","blob",x["blobId"])
 assert sha_bytes(b)==x["sha256"] and len(b)==i["bytes"] and b[:8]==b"\x89PNG\r\n\x1a\n" and list(struct.unpack(">II",b[16:24]))==x["dimensions"],x["index"]
 assert x["atlasEmbeddedDuplicate"]==(x["sha256"] in am),x["index"]
 if x["atlasEmbeddedDuplicate"]:
  a=am[x["sha256"]];assert a["bytes"]==len(b) and a["dimensions"]==x["dimensions"] and a["matchingPath"] in x["paths"]
 if x["coverage"] in ("CURRENT_NATIVE_REVIEWED","PRIOR_FULL_RES_VERIFIED"):
  f=pathlib.Path(x["evidenceRef"])
  assert f.is_file() and sha_file(f)==x["sha256"],x["index"]
  assert f.is_relative_to(P) or f.is_relative_to(Q)
 else: assert not x["evidenceRef"],x["index"]
previous=json.loads((P/"UNTRACKED_HASH_INVENTORY.json").read_text(encoding="utf-8"))
untracked=[s.decode() for s in git("ls-files","--others","--exclude-standard","-z").split(b"\0") if s]
assert len(untracked)==len(previous)==1118
pm={x["path"]:x for x in previous}
assert set(untracked)==set(pm)
for rel in untracked:
 f=R/rel;assert f.stat().st_size==pm[rel]["bytes"] and sha_file(f)==pm[rel]["sha256"],rel
tags=json.loads((P/"TAG_REF_LEDGER.json").read_text(encoding="utf-8"))
assert len(tags)==10
for t in tags:
 n=t["tag"];assert git("rev-parse","refs/tags/"+n).decode().strip()==t["object"]
 assert git("rev-parse","refs/tags/"+n+"^{}").decode().strip()==t["peeledCommit"]
branch=git("branch","--show-current").decode().strip();head=git("rev-parse","HEAD").decode().strip();tree=git("rev-parse","HEAD^{tree}").decode().strip();parent=git("rev-parse","HEAD^").decode().strip();ptree=git("show","-s","--format=%T","HEAD^").decode().strip();origin=git("remote","get-url","origin").decode().strip()
assert (branch,head,tree,parent,ptree,origin)==("feat/m2f-exceptions-closure","9ce0f7cb9c58f40bed19a528541814d0b3d4ce38","8023bcff56342fc6e915d89029cc731645b17080","a781987bf0d9f4871066c6e7a63ba2244891cc6d","073a7a579953442a29c322191efa550532a17cc6","https://github.com/Trupesh29/DineFlow29.git")
assert not git("status","--porcelain=v1","-uno","-z")
pending=sorted((x for x in ledger if x["coverage"] in ("PENDING_NATIVE","NEEDS_TILING")),key=lambda x:(x["index"],x["blobId"]))
assert len(pending)==322
sizes=[54,54,54,54,53,53];assert sum(sizes)==len(pending)
batches={};at=0
for j,size in enumerate(sizes,1):
 key=f"B{j:02d}";part=pending[at:at+size];at+=size
 batches[key]=[{"originalIndex":x["index"],"blobId":x["blobId"],"sha256":x["sha256"],"paths":x["paths"],"dimensions":x["dimensions"],"requiredInspectionMode":"OVERLAPPING_TILES" if x["index"]==359 else "NATIVE_FULL_FRAME_AND_TILES_IF_UNREADABLE","atlasEmbeddedDuplicate":x["atlasEmbeddedDuplicate"]} for x in part]
assert len({x["blobId"] for v in batches.values() for x in v})==322
assert {x["blobId"] for v in batches.values() for x in v}=={x["blobId"] for x in pending}
baseline={"branch":branch,"head":head,"tree":tree,"acceptedParent":parent,"acceptedParentTree":ptree,"origin":origin,"remoteMain":"4847e4e1901eb54d047f73e8db36dd0b60525823","tagCount":10,"trackedStagedClean":True,"untrackedCount":1118}
data={"schemaVersion":1,"createdAtUtc":datetime.datetime.now(datetime.timezone.utc).isoformat(),"immutable":True,"baseline":baseline,"sourceLedgers":{"PUB04D_EVIDENCE_INDEX":{"path":str(P/"EVIDENCE_INDEX.json"),"sha256":idx1},"PUB04D2_EVIDENCE_INDEX":{"path":str(Q/"EVIDENCE_INDEX.json"),"sha256":idx2},"PER_BLOB_PRIVACY_INVENTORY":{"path":str(invpath),"sha256":sha_file(invpath)},"PNG_PRIVACY_LEDGER":{"path":str(ledpath),"sha256":sha_file(ledpath)}},"sourceCoverage":{"uniquePngBlobs":381,"readableCompleted":59,"nativePending":321,"tiledPending":1,"atlasEmbeddedDuplicates":61},"assignmentOrder":"original numeric index ascending, full blob ID tie break","batchSizes":sizes,"batches":batches}
assert O.is_dir() and not (O/"ASSIGNMENTS.json").exists()
p=O/"ASSIGNMENTS.json";p.write_text(json.dumps(data,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
lines=["# Immutable PUB-04D3 assignment summary","",f"Candidate {head}, tree {tree}. Prior 80/80 and 88/88 artifacts rehashed. 381 Git PNG blobs and their inventory data verified by full object ID and SHA-256. 59 prior readable evidence files individually hashed. 61 atlas PNG matches deduplicated by SHA-256.","","Pending 322: 321 native, one tiled. Batches are disjoint and cover exactly all pending blob IDs.","","| Batch | Count | Original index span | Tiled index |","| --- | ---: | --- | --- |"]
for k,v in batches.items():lines.append(f"| {k} | {len(v)} | {v[0]['originalIndex']}–{v[-1]['originalIndex']} | "+("359" if any(x["originalIndex"]==359 for x in v) else "none")+" |")
lines+=["","Assignments are fixed by ASSIGNMENTS.json and its SHA-256 manifest. Extracted-only files receive no completion credit. B01–B06 output directories are separate; each worker must verify the manifest and baseline before inspection."]
summary=O/"ASSIGNMENT_SUMMARY.md";summary.write_text("\n".join(lines)+"\n",encoding="utf-8")
manifest={"schemaVersion":1,"files":[{"path":"ASSIGNMENTS.json","bytes":p.stat().st_size,"sha256":sha_file(p)},{"path":"ASSIGNMENT_SUMMARY.md","bytes":summary.stat().st_size,"sha256":sha_file(summary)}],"sourceIndexSha256":{"PUB04D":idx1,"PUB04D2":idx2}}
m=O/"SHA256_MANIFEST.json";m.write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf-8")
os.chmod(p,stat.S_IREAD)
for k in batches:(O/k).mkdir(exist_ok=False)
print(json.dumps({"package":str(O),"priorIndexes":[80,88],"uniquePng":381,"completed":59,"pending":322,"batches":{k:len(v) for k,v in batches.items()},"assignmentSha256":sha_file(p),"manifestSha256":sha_file(m)},indent=2))

