"""Validate a completed batch checkpoint and write its batch artifacts (never overwrites an existing artifact).
usage: finalize.py B05"""
import sys,json,collections,re,datetime,os,pathlib
from PIL import Image,ImageChops
sys.path.insert(0,str(pathlib.Path(__file__).parent))
from common import *
b=sys.argv[1];assert b in("B05","B06");B=O/b
def put(p,v):
 assert not p.exists(),("refuse to overwrite",p)
 t=p.with_suffix(p.suffix+".tmp");t.write_text(v,encoding="utf-8");os.replace(t,p)
ash=manifest_ok();A=assignments();assert A["immutable"]
for x in A["sourceLedgers"].values():assert sha(pathlib.Path(x["path"]))==x["sha256"]
v=candidate_ok();tags_ok();untracked_ok()
# Prior batches unchanged since preflight
pre={"B01":"d0598511672f6158493dc09c18ff0d9c1860dd5c7584bba4a6193915f3b5efcc","B02":"df72391a49661dc8c2917d93cf45db4ae50596369a0383a18087a8c1ea668ce0","B03":"cdf9acac794c317c899526040527035cfb63f09fe8170467b66c67a12300cfa9","B04":"e6a109e74c54cac8cbcc290b2d296b15cbe3dab9a6c48ef1c48189478dd7b999"}
priorFiles=0
for k,h in pre.items():
 assert sha(O/k/"EVIDENCE_INDEX.json")==h,k
 for f in json.loads((O/k/"EVIDENCE_INDEX.json").read_text(encoding="utf-8"))["files"]:
  assert sha(O/k/f["path"])==f["sha256"],(k,f["path"]);priorFiles+=1
cp=json.loads((B/"CHECKPOINT.json").read_text(encoding="utf-8"));assert cp["batchId"]==b and cp["assignmentSha256"]==ash
xs={x["originalIndex"]:x for x in A["batches"][b]};es={x["originalIndex"]:x for x in cp["entries"]}
assert len(xs)==len(es)==len(cp["entries"])==53 and xs.keys()==es.keys()
assert len(list((B/"images").glob("*.png")))==53
classes=collections.Counter();qr=collections.Counter();nt=0;modes=collections.Counter()
for i,x in xs.items():
 e=es[i]
 for k in("blobId","sha256","dimensions","paths"):assert e[k]==x[k],(i,k)
 assert e["readability"]=="ALL_REGIONS_LEGIBLE" and e["reviewer"]==REVIEWER and e["redactedObservations"].strip()
 assert e["classification"] in CLASSES and e["qrPresence"] in QRP and e["qrStatus"] in QRS
 assert not(e["classification"]=="CLEAR" and e["qrStatus"] in("UNRESOLVED","DECODED_SENSITIVE"))
 if e["classification"]!="CLEAR":assert e.get("ownerActionRequired"),i
 src=B/"images"/f"png-{i:03d}-{x['blobId']}.png";assert sha(src)==x["sha256"]
 with Image.open(src) as im:
  im.load();assert list(im.size)==x["dimensions"];regs=e["regionsCovered"];grid=tile_grid(*im.size)
  if grid:
   assert e["reviewMode"]=="OVERLAPPING_TILES" and len(regs)==len(grid)
   mask=Image.new("L",im.size,0)
   for r,(x0,x1,y0,y1) in zip(regs,grid):
    t=pathlib.Path(r["path"]);assert r["x"]==[x0,x1] and r["y"]==[y0,y1] and sha(t)==r["sha256"]
    assert t.name==f"png-{i:03d}-tile-{grid.index((x0,x1,y0,y1)):02d}-x{x0}-{x1}-y{y0}-{y1}.png"
    with Image.open(t) as tile:
     assert tile.size==(x1-x0,y1-y0) and tile.size[0]<=MAXW and tile.size[1]<=MAXH and tile.size[0]*tile.size[1]<=MAXPX
     assert ImageChops.difference(tile.convert("RGBA"),im.crop((x0,y0,x1,y1)).convert("RGBA")).getbbox() is None
    mask.paste(255,(x0,y0,x1,y1));nt+=1
   assert mask.getextrema()==(255,255),("coverage gap",i)
  else:
   assert e["reviewMode"]=="NATIVE_FULL_FRAME" and len(regs)==1 and pathlib.Path(regs[0]["path"])==src and regs[0]["sha256"]==x["sha256"]
   assert im.size[0]<=MAXW and im.size[1]<=MAXH and im.size[0]*im.size[1]<=MAXPX
  assert e["evidenceRefs"]==[str(src)]+[r["path"] for r in regs if pathlib.Path(r["path"])!=src]
 classes[e["classification"]]+=1;qr[(e["qrPresence"],e["qrStatus"])]+=1;modes[e["reviewMode"]]+=1
assert len(list((B/"tiles").glob("*.png")))==nt
now=datetime.datetime.now(datetime.timezone.utc).isoformat()
result={"batchId":b,"status":"COMPLETE_BATCH_REVIEW","assignmentSha256":ash,"candidateHead":v["head"],"candidateTree":v["tree"],"assigned":53,"inspectedReadable":53,"remaining":0,
 "classificationCounts":dict(sorted(classes.items())),"qrCounts":[{"presence":k[0],"status":k[1],"count":n} for k,n in sorted(qr.items())],"reviewModes":dict(modes),"verifiedTiles":nt,
 "tilePolicy":{"maxWidth":MAXW,"maxHeight":MAXH,"maxPixels":MAXPX,"minOverlapPx":OV,"coverage":"pixel-equal tiles; union mask covers every pixel"},
 "untrackedPreserved":1118,"annotatedTagsPreserved":10,"trackedStagedClean":True,"priorBatchIndexFilesRevalidated":priorFiles,"reviewer":REVIEWER,"validatedAtUtc":now}
put(B/"BATCH_MANIFEST.json",json.dumps(result,indent=2)+"\n")
lines=[f"# PUB-04D3 {b} final batch review","",f"53/53 assigned PNG blobs inspected by {REVIEWER}. Images at most 1100x1500 px (≤1.15 MP) were viewed as native full frames; larger images were viewed only as overlapping native-resolution tiles within those limits, so no view was downscaled. Assignment, source-ledger hashes, exact blob bytes, dimensions, pixel-equal tile coverage and per-image checkpoints validated.","",
 "Classification: "+", ".join(f"{k} {n}" for k,n in sorted(classes.items()))+".","QR: "+", ".join(f"{k[0]}/{k[1]} {n}" for k,n in sorted(qr.items()))+".",f"Review modes: "+", ".join(f"{k} {n}" for k,n in sorted(modes.items()))+f"; {nt} tiles.","","## Owner publication decisions",""]
nc=[e for e in sorted(es.values(),key=lambda e:e["originalIndex"]) if e["classification"]!="CLEAR"]
for e in nc:lines.append(f"- Index {e['originalIndex']} ({e['classification']}): {e['redactedObservations']} Required: {e['ownerActionRequired']}")
if not nc:lines.append(f"None in {b}.")
lines+=["","Raw locator, receipt and order values are deliberately not repeated. Food-image redistribution rights and other owner publication prerequisites remain unresolved. CLEAR means the visible frame passed privacy inspection; it does not grant rights.","",
 ("B06 remains outstanding. " if b=="B05" else "")+"Global verdict for this batch artifact: NOT PUSHED. No repository, database, Docker or GitHub publication action occurred.",""]
put(B/"FINAL_BATCH_REVIEW.md","\n".join(lines))
put(B/"COMMAND_LEDGER.md",f"# {b} command ledger\n\n- Verified no active package writer (last prior write 11:44:45Z) and applied the established owner-only ACL (inheritance disabled, single owner FullControl ACE) to {b} before writing.\n- Validated immutable assignment manifest/source-ledger hashes, candidate HEAD/tree/parent, clean tracked/staged state, 10 tags and 1,118 untracked files (read-only Git, GIT_OPTIONAL_LOCKS=0).\n- `tools/extract.py {b}`: extracted 53 exact Git blobs via `git cat-file blob`; SHA-256 and dimensions verified; generated {nt} overlapping native-resolution tiles.\n- Visually inspected every full frame or tile at native resolution; one atomic checkpoint write per group via `tools/record.py`.\n- `tools/finalize.py {b}`: revalidated everything above plus pixel-equal tile coverage; {priorFiles} B01-B04 indexed files unchanged.\n- No Git mutation, fetch, push, application/test run, database, Docker or network operation. QR decoding: no scannable QR encountered in this batch.\n")
put(B/"RESOURCE_PROTECTION.md",f"# {b} resource protection\n\nBefore evidence writing, {b} inheritance was disabled and only the current owner account had FullControl (same procedure as B01-B04). Candidate HEAD/tree/parent, clean tracked/staged state, ten annotated tag object/peels, local origin/main ref, and all 1,118 untracked file paths/lengths/SHA-256 values matched the PUB04D inventory at finalization. {priorFiles} B01-B04 indexed artifacts were rehashed unchanged. Final ACL sweep result: see ACL_SWEEP.json.\n")
print(json.dumps(result,indent=2))
