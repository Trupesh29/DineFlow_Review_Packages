import pathlib,json,hashlib,subprocess,collections,re,datetime,os
from PIL import Image,ImageChops
R=pathlib.Path(r"F:\DineFlow"); O=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D3_20261222T103942Z-codex"); B=O/"B01"; P=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D_20261222T095300Z-codex")
def sha(p):
 h=hashlib.sha256()
 with p.open("rb") as f:
  for c in iter(lambda:f.read(1048576),b""):h.update(c)
 return h.hexdigest()
def git(*a):return subprocess.check_output(["git",*a],cwd=R).decode().strip()
def put(p,v):
 t=p.with_suffix(p.suffix+".tmp");t.write_text(v,encoding="utf-8");os.replace(t,p)
m=json.loads((O/"SHA256_MANIFEST.json").read_text());assert all((O/x["path"]).stat().st_size==x["bytes"] and sha(O/x["path"])==x["sha256"] for x in m["files"])
a=json.loads((O/"ASSIGNMENTS.json").read_text());v=a["baseline"];assert a["immutable"] and len(a["batches"]["B01"])==54
for x in a["sourceLedgers"].values():assert sha(pathlib.Path(x["path"]))==x["sha256"]
for cmd,expect in [(("branch","--show-current"),v["branch"]),(("rev-parse","HEAD"),v["head"]),(("rev-parse","HEAD^{tree}"),v["tree"]),(("rev-parse","HEAD^"),v["acceptedParent"]),(("rev-parse","HEAD^^{tree}"),v["acceptedParentTree"]),(("remote","get-url","origin"),v["origin"]),(("rev-parse","refs/remotes/origin/main"),v["remoteMain"])]:assert git(*cmd)==expect,cmd
assert not git("status","--porcelain=v1","-uno")
tags=json.loads((P/"TAG_REF_LEDGER.json").read_text());assert len(tags)==v["tagCount"]==10
for x in tags:
 n="refs/tags/"+x["tag"];assert git("rev-parse",n)==x["object"] and git("rev-parse",n+"^{}")==x["peeledCommit"] and git("cat-file","-t",x["object"])=="tag"
inv=json.loads((P/"UNTRACKED_HASH_INVENTORY.json").read_text());raw=subprocess.check_output(["git","ls-files","--others","--exclude-standard","-z"],cwd=R);paths={p.decode() for p in raw.split(b"\0") if p};assert paths=={x["path"] for x in inv} and len(paths)==v["untrackedCount"]==1118
for x in inv:
 p=R/x["path"];assert p.stat().st_size==x["bytes"] and sha(p)==x["sha256"],x["path"]
cp=json.loads((B/"CHECKPOINT.json").read_text());assert cp["batchId"]=="B01" and cp["assignmentSha256"]==m["files"][0]["sha256"]
xs={x["originalIndex"]:x for x in a["batches"]["B01"]};es={x["originalIndex"]:x for x in cp["entries"]};assert len(xs)==len(es)==len(cp["entries"])==54 and xs.keys()==es.keys()
assert len(list((B/"images").glob("*.png")))==54
classes=collections.Counter();qr=collections.Counter();nt=0
for i,x in xs.items():
 e=es[i]
 for k in ("blobId","sha256","dimensions","paths"):assert e[k]==x[k],(i,k)
 assert e["readability"]=="ALL_REGIONS_LEGIBLE" and e["reviewer"]=="Codex" and e["redactedObservations"]
 assert e["classification"] in ("CLEAR","DISCLOSED_OWNER_DECISION","BLOCKED","UNRESOLVED")
 assert e["qrPresence"] in ("NO_VISIBLE_QR","ICON_ONLY_NO_DATA_CODE","PLACEHOLDER_NOT_SCANNABLE","SCANNABLE_QR","UNCERTAIN")
 assert e["qrStatus"] in ("NO_QR_TO_DECODE","NO_SCANNABLE_QR","DECODED_SYNTHETIC","DECODED_SENSITIVE","UNRESOLVED")
 assert e["classification"]!="CLEAR" or e["qrStatus"]!="UNRESOLVED"
 src=B/"images"/f"png-{i:03d}-{x['blobId']}.png";assert sha(src)==x["sha256"]
 with Image.open(src) as im:
  assert list(im.size)==x["dimensions"];regs=e["regionsCovered"]
  if im.height>1300:
   assert e["reviewMode"]=="OVERLAPPING_TILES";ts=sorted((B/"tiles").glob(f"png-{i:03d}-tile-*.png"));assert len(ts)==len(regs)
   ints=[]
   for r,t in zip(regs,ts):
    mm=re.search(r"-y(\d+)-(\d+)\.png$",t.name);assert mm
    y0,y1=map(int,mm.groups());assert pathlib.Path(r["path"])==t and sha(t)==r["sha256"]
    with Image.open(t) as tile:assert tile.size==(im.width,y1-y0) and ImageChops.difference(tile,im.crop((0,y0,im.width,y1))).getbbox() is None
    ints.append((y0,y1));nt+=1
   assert ints[0][0]==0 and ints[-1][1]==im.height and all(b0<a1 for (_,a1),(b0,_) in zip(ints,ints[1:]))
  else:
   assert e["reviewMode"]=="NATIVE_FULL_FRAME" and pathlib.Path(regs[0]["path"])==src and regs[0]["sha256"]==x["sha256"]
   assert len(regs)==1 or (i==97 and len(regs)==2 and pathlib.Path(regs[1]["path"]).is_file() and sha(pathlib.Path(regs[1]["path"]))==regs[1]["sha256"] and regs[1]["region"]=="enlarged QR destination panel")
  assert e["evidenceRefs"]==[str(src)]+[r["path"] for r in regs if pathlib.Path(r["path"])!=src]
 classes[e["classification"]]+=1;qr[(e["qrPresence"],e["qrStatus"])]+=1
assert len(list((B/"tiles").glob("*.png")))==nt+1
now=datetime.datetime.now(datetime.timezone.utc).isoformat();result={"batchId":"B01","status":"COMPLETE_BATCH_REVIEW","assignmentSha256":m["files"][0]["sha256"],"candidateHead":v["head"],"candidateTree":v["tree"],"assigned":54,"inspectedReadable":54,"remaining":0,"classificationCounts":dict(classes),"qrCounts":[{"presence":k[0],"status":k[1],"count":n} for k,n in sorted(qr.items())],"verifiedTiles":nt,"untrackedPreserved":1118,"annotatedTagsPreserved":10,"trackedStagedClean":True,"validatedAtUtc":now}
put(B/"BATCH_MANIFEST.json",json.dumps(result,indent=2)+"\n")
lines=["# PUB-04D3 B01 final batch review","","54/54 assigned PNG blobs inspected at native resolution or in overlapping native-resolution tiles. Assignment, source-ledger hashes, exact image bytes, dimensions, tile coverage, and individual checkpoints validated.","","Classification: "+", ".join(f"{k} {n}" for k,n in sorted(classes.items()))+".","QR: "+", ".join(f"{k[0]}/{k[1]} {n}" for k,n in sorted(qr.items()))+".","","## Owner publication decisions",""]
for e in sorted(es.values(),key=lambda e:e["originalIndex"]):
 if e["classification"]!="CLEAR":lines.append(f"- Index {e['originalIndex']}: {e['redactedObservations']}")
lines+=["","Food-image redistribution rights and other owner publication prerequisites remain unresolved. CLEAR means the visible frame passed privacy inspection; it does not grant rights.","","B03-B06 remain outstanding. Global verdict: INCOMPLETE — NOT PUSHED. No repository, database, Docker or GitHub publication action occurred.",""]
put(B/"FINAL_BATCH_REVIEW.md","\n".join(lines))
put(B/"RESOURCE_PROTECTION.md","# B01 resource protection\n\nBefore evidence writing, B01 directory inheritance was disabled and only the current owner account had FullControl. Candidate HEAD/tree/parent, clean tracked/staged state, ten annotated tag object/peels, origin/main reference, and all 1,118 untracked file paths/lengths/SHA-256 values matched the prior inventory. No pre-existing B01 checkpoint entry was modified during finalization. Final ACL recheck follows.\n")
put(B/"COMMAND_LEDGER.md","# B01 command ledger\n\n- Validated immutable assignment/source hashes and candidate before work.\n- Restricted B01 ACL before extraction and checkpoint writing.\n- Extracted 54 exact Git blobs and SHA-256 verified images.\n- Visually inspected native full frames and 33 overlapping native-resolution tiles plus one supplemental QR-panel region.\n- Wrote one atomic checkpoint per reviewed image, then validated assignment, pixel-equal tile coverage, refs, Git state and protected resources.\n- No Git mutation, push, application/test, database or Docker operation.\n")
files=[{"path":p.name,"bytes":p.stat().st_size,"sha256":sha(p)} for p in sorted(B.iterdir()) if p.is_file() and p.name!="EVIDENCE_INDEX.json"]
put(B/"EVIDENCE_INDEX.json",json.dumps({"batchId":"B01","files":files,"indexedAtUtc":now},indent=2)+"\n")
print(json.dumps(result,indent=2))





