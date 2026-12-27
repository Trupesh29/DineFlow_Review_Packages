"""Append reviewed entries to a batch checkpoint atomically.
usage: record.py B05 entries.json   (entries.json = list of {i,classification,qrPresence,qrStatus,observation})"""
import sys,json,os,datetime,re,pathlib
sys.path.insert(0,str(pathlib.Path(__file__).parent))
from common import *
b=sys.argv[1];B=O/b;ash=manifest_ok()
lookup={x["originalIndex"]:x for x in assignments()["batches"][b]};cp=B/"CHECKPOINT.json"
d=json.loads(cp.read_text(encoding="utf-8")) if cp.exists() else {"batchId":b,"assignmentSha256":ash,"reviewer":REVIEWER,"entries":[]}
assert d["batchId"]==b and d["assignmentSha256"]==ash
seen={x["originalIndex"] for x in d["entries"]};assert len(seen)==len(d["entries"])
new=json.loads(pathlib.Path(sys.argv[2]).read_text(encoding="utf-8"))
for n in new:
 i=n["i"];assert i in lookup and i not in seen,i
 assert n["classification"] in CLASSES and n["qrPresence"] in QRP and n["qrStatus"] in QRS and n["observation"].strip()
 assert not(n["classification"]=="CLEAR" and n["qrStatus"] in("UNRESOLVED","DECODED_SENSITIVE"))
 x=lookup[i];p=B/"images"/f"png-{i:03d}-{x['blobId']}.png";assert sha(p)==x["sha256"]
 tiles=sorted((B/"tiles").glob(f"png-{i:03d}-tile-*.png"),key=lambda t:int(re.search(r"-tile-(\d+)-",t.name).group(1)))
 assert bool(tiles)==bool(tile_grid(*x["dimensions"]))
 regs=[]
 for t in tiles:
  m=re.search(r"-x(\d+)-(\d+)-y(\d+)-(\d+)\.png$",t.name);x0,x1,y0,y1=map(int,m.groups())
  regs.append({"path":str(t),"sha256":sha(t),"x":[x0,x1],"y":[y0,y1]})
 if not regs:regs=[{"path":str(p),"sha256":x["sha256"],"region":"entire image","x":[0,x["dimensions"][0]],"y":[0,x["dimensions"][1]]}]
 e={"originalIndex":i,"blobId":x["blobId"],"sha256":x["sha256"],"dimensions":x["dimensions"],"paths":x["paths"],
    "reviewMode":"OVERLAPPING_TILES" if tiles else "NATIVE_FULL_FRAME","regionsCovered":regs,
    "readability":n.get("readability","ALL_REGIONS_LEGIBLE"),"qrPresence":n["qrPresence"],"qrStatus":n["qrStatus"],
    "redactedObservations":n["observation"],"classification":n["classification"],"reviewer":REVIEWER,
    "evidenceRefs":[str(p)]+[str(t) for t in tiles],"recordedAtUtc":datetime.datetime.now(datetime.timezone.utc).isoformat()}
 if n.get("ownerAction"):e["ownerActionRequired"]=n["ownerAction"]
 d["entries"].append(e);seen.add(i)
t=cp.with_suffix(".json.tmp");t.write_text(json.dumps(d,indent=2,ensure_ascii=False)+"\n",encoding="utf-8");os.replace(t,cp)
rem=sorted(set(lookup)-seen)
print(json.dumps({"batch":b,"checkpointed":len(d["entries"]),"remaining":rem}))
